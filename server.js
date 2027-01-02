'use strict';

require('dotenv').config();
const express = require('express');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const helmet = require('helmet');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const Database = require('better-sqlite3');

const { getPublicScholarships, getScholarshipById, SCHOLARSHIPS } = require('./server/scholarships');
const { evaluateAllScholarships } = require('./server/eligibility');

const app = express();
app.set('trust proxy', 1);

const ROOT = __dirname;
const PUBLIC_DIR = path.join(ROOT, 'public');
const DATA_DIR = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.join(ROOT, 'data');
fs.mkdirSync(DATA_DIR, { recursive: true });

// Secrets: warn in production if using defaults
const IS_PROD = process.env.NODE_ENV === 'production';
const JWT_SECRET = process.env.JWT_SECRET || (IS_PROD ? '' : 'local-dev-secret-change-this-32-characters-minimum');
const REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || (IS_PROD ? '' : 'local-refresh-secret-change-this-32-characters-min');

if (JWT_SECRET.length < 32 || REFRESH_SECRET.length < 32) {
  throw new Error('JWT_SECRET and JWT_REFRESH_SECRET must be set and at least 32 characters long.');
}

// SQLite setup
const db = new Database(path.join(DATA_DIR, 'scholarbridge.db'));
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS profiles (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  state TEXT DEFAULT '',
  district TEXT DEFAULT '',
  level TEXT DEFAULT '',
  course TEXT DEFAULT '',
  category TEXT DEFAULT '',
  income TEXT DEFAULT '',
  age INTEGER,
  marks REAL,
  gender TEXT DEFAULT 'Other',
  disability TEXT DEFAULT 'No',
  language TEXT DEFAULT 'en',
  updated_at TEXT DEFAULT ''
);

CREATE TABLE IF NOT EXISTS saved (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  scheme_id INTEGER NOT NULL,
  PRIMARY KEY (user_id, scheme_id)
);

CREATE TABLE IF NOT EXISTS applications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  scheme_id INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'Interested',
  deadline TEXT DEFAULT '',
  created_at TEXT NOT NULL,
  UNIQUE (user_id, scheme_id)
);
`);

// Safe migration if upgrading from an older ScholarBridge database
function ensureProfileColumns() {
  const cols = new Set(db.prepare('PRAGMA table_info(profiles)').all().map((c) => c.name));
  const additions = [
    ['age', 'INTEGER'],
    ['marks', 'REAL'],
    ['gender', "TEXT DEFAULT 'Other'"],
    ['disability', "TEXT DEFAULT 'No'"],
    ['updated_at', "TEXT DEFAULT ''"]
  ];
  for (const [col, def] of additions) {
    if (!cols.has(col)) {
      db.exec(`ALTER TABLE profiles ADD COLUMN ${col} ${def}`);
    }
  }
}
ensureProfileColumns();

function ensureApplicationColumns() {
  const cols = new Set(db.prepare('PRAGMA table_info(applications)').all().map((c) => c.name));
  if (!cols.has('deadline')) {
    db.exec("ALTER TABLE applications ADD COLUMN deadline TEXT DEFAULT ''");
  }
}
ensureApplicationColumns();

function normalizeDeadline(raw) {
  if (raw === undefined || raw === null) return '';
  const s = String(raw).trim();
  if (!s) return '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const [y, m, d] = s.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
  return s;
}

// Remove legacy document verification table if it exists from v1
try {
  db.exec('DROP TABLE IF EXISTS documents');
} catch {
  // ignore
}

// Middleware
app.disable('x-powered-by');
app.use(helmet({ contentSecurityPolicy: false }));

const allowedOrigin = process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',').map((s) => s.trim()) : true;
app.use(cors({ origin: allowedOrigin, credentials: false }));
app.use(express.json({ limit: '1mb' }));

app.use('/api', rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 400,
  standardHeaders: true,
  legacyHeaders: false
}));

const iso = () => new Date().toISOString();
const uid = () => crypto.randomUUID();
const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email, createdAt: u.created_at });
const VALID_SCHEME_IDS = new Set(SCHOLARSHIPS.map((s) => s.id));
const VALID_APP_STATUSES = new Set([
  'Interested',
  'Preparing',
  'Ready to apply',
  'Applied',
  'Awarded',
  'Not proceeding'
]);

function makeSession(u) {
  return {
    access_token: jwt.sign({ sub: u.id, type: 'access' }, JWT_SECRET, { expiresIn: '2h' }),
    refresh_token: jwt.sign({ sub: u.id, type: 'refresh' }, REFRESH_SECRET, { expiresIn: '7d' }),
    token_type: 'bearer',
    expires_in: 7200,
    user: publicUser(u)
  };
}

function getUserFromHeader(req) {
  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7).trim() : '';
  if (!token) return null;
  const payload = jwt.verify(token, JWT_SECRET);
  if (payload.type !== 'access') return null;
  return db.prepare('SELECT id, name, email, created_at FROM users WHERE id = ?').get(payload.sub) || null;
}

function auth(req, res, next) {
  try {
    const u = getUserFromHeader(req);
    if (!u) return res.status(401).json({ error: 'Please sign in again.' });
    req.user = u;
    return next();
  } catch {
    return res.status(401).json({ error: 'Session expired. Please sign in again.', sessionExpired: true });
  }
}

function optionalAuth(req, _res, next) {
  try {
    req.user = getUserFromHeader(req);
  } catch {
    req.user = null;
  }
  next();
}

function profileFor(userId) {
  const row = db.prepare(`
    SELECT state, district, level, course, category, income, age, marks, gender, disability, language, updated_at
    FROM profiles WHERE user_id = ?
  `).get(userId);
  if (!row) {
    return {
      state: '',
      district: '',
      level: '',
      course: '',
      category: '',
      income: '',
      age: null,
      marks: null,
      gender: 'Other',
      disability: 'No',
      language: 'en',
      updatedAt: ''
    };
  }
  return {
    state: row.state || '',
    district: row.district || '',
    level: row.level || '',
    course: row.course || '',
    category: row.category || '',
    income: row.income !== null && row.income !== undefined ? String(row.income) : '',
    age: row.age !== null && row.age !== undefined ? Number(row.age) : null,
    marks: row.marks !== null && row.marks !== undefined ? Number(row.marks) : null,
    gender: row.gender || 'Other',
    disability: row.disability || 'No',
    language: row.language || 'en',
    updatedAt: row.updated_at || ''
  };
}

function saveProfileData(userId, input) {
  const old = profileFor(userId);
  const cleanStr = (val, fallback, max = 150) =>
    val === undefined || val === null ? String(fallback || '').slice(0, max) : String(val).trim().slice(0, max);

  let age = old.age;
  if (input.age !== undefined) {
    if (input.age === '' || input.age === null) {
      age = null;
    } else {
      const n = Number(input.age);
      if (Number.isInteger(n) && n >= 5 && n <= 80) age = n;
    }
  }

  let marks = old.marks;
  if (input.marks !== undefined) {
    if (input.marks === '' || input.marks === null) {
      marks = null;
    } else {
      const n = Number(String(input.marks).replace(/%/g, '').trim());
      if (Number.isFinite(n) && n >= 0 && n <= 100) marks = Math.round(n * 100) / 100;
    }
  }

  let income = old.income;
  if (input.income !== undefined) {
    const cleaned = String(input.income).replace(/[,₹\s]/g, '').trim();
    if (cleaned === '') {
      income = '';
    } else if (/^\d+(\.\d+)?$/.test(cleaned)) {
      income = String(Math.round(Number(cleaned)));
    } else {
      income = cleaned.slice(0, 40);
    }
  }

  const genderRaw = input.gender !== undefined ? String(input.gender).trim() : old.gender;
  const gender = ['Female', 'Male', 'Other'].includes(genderRaw) ? genderRaw : 'Other';
  const disability = input.disability !== undefined
    ? (String(input.disability).trim() === 'Yes' ? 'Yes' : 'No')
    : old.disability;

  const updated = {
    state: cleanStr(input.state, old.state, 80),
    district: cleanStr(input.district, old.district, 100),
    level: cleanStr(input.level, old.level, 60),
    course: cleanStr(input.course, old.course, 120),
    category: cleanStr(input.category, old.category, 60),
    income,
    age,
    marks,
    gender,
    disability,
    language: cleanStr(input.language, old.language || 'en', 10),
    updated_at: iso()
  };

  db.prepare(`
    INSERT INTO profiles (user_id, state, district, level, course, category, income, age, marks, gender, disability, language, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(user_id) DO UPDATE SET
      state = excluded.state,
      district = excluded.district,
      level = excluded.level,
      course = excluded.course,
      category = excluded.category,
      income = excluded.income,
      age = excluded.age,
      marks = excluded.marks,
      gender = excluded.gender,
      disability = excluded.disability,
      language = excluded.language,
      updated_at = excluded.updated_at
  `).run(
    userId,
    updated.state,
    updated.district,
    updated.level,
    updated.course,
    updated.category,
    updated.income,
    updated.age,
    updated.marks,
    updated.gender,
    updated.disability,
    updated.language,
    updated.updated_at
  );

  if (typeof input.name === 'string') {
    const cleanName = input.name.trim().slice(0, 100);
    if (cleanName.length >= 2) {
      db.prepare('UPDATE users SET name = ? WHERE id = ?').run(cleanName, userId);
    }
  }

  return profileFor(userId);
}

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, scholarships: SCHOLARSHIPS.length, timestamp: iso() });
});

// Public scholarship catalog
app.get('/api/scholarships', (_req, res) => {
  res.json({ scholarships: getPublicScholarships() });
});

app.get('/api/scholarships/:id', (req, res) => {
  const scheme = getScholarshipById(req.params.id);
  if (!scheme) return res.status(404).json({ error: 'Scholarship not found.' });
  return res.json({ scholarship: scheme });
});

// Eligibility checker (auto-saves profile if user is signed in!)
app.post('/api/eligibility/check', optionalAuth, (req, res) => {
  const outcome = evaluateAllScholarships(req.body);
  if (outcome.status === 'error') {
    return res.status(400).json(outcome);
  }

  let profileSaved = false;
  let savedProfile = null;
  if (req.user) {
    try {
      savedProfile = saveProfileData(req.user.id, outcome.profileUsed);
      profileSaved = true;
    } catch (e) {
      console.error('Failed to auto-save profile:', e);
    }
  }

  return res.json({
    ...outcome,
    profileSaved,
    profile: savedProfile
  });
});

// Auth routes
app.post('/api/auth/register', async (req, res) => {
  try {
    const name = String(req.body.name || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');

    if (name.length < 2 || name.length > 100) {
      return res.status(400).json({ error: 'Enter your full name (at least 2 characters).' });
    }
    if (!/^\S+@\S+\.\S+$/.test(email)) {
      return res.status(400).json({ error: 'Enter a valid email address.' });
    }
    if (password.length < 8) {
      return res.status(400).json({ error: 'Password must contain at least 8 characters.' });
    }
    if (db.prepare('SELECT 1 FROM users WHERE email = ?').get(email)) {
      return res.status(409).json({ error: 'An account with this email already exists. Please sign in.' });
    }

    const id = uid();
    const hash = await bcrypt.hash(password, 12);
    db.prepare('INSERT INTO users (id, name, email, password_hash, created_at) VALUES (?, ?, ?, ?, ?)')
      .run(id, name, email, hash, iso());
    db.prepare('INSERT INTO profiles (user_id, updated_at) VALUES (?, ?)').run(id, iso());

    // Optional initial profile details submitted right during signup
    if (req.body.profile && typeof req.body.profile === 'object') {
      saveProfileData(id, req.body.profile);
    }

    const u = db.prepare('SELECT id, name, email, created_at FROM users WHERE id = ?').get(id);
    return res.status(201).json({
      user: publicUser(u),
      profile: profileFor(id),
      session: makeSession(u)
    });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: 'Could not create account. Please try again.' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    const u = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
    if (!u || !(await bcrypt.compare(password, u.password_hash))) {
      return res.status(401).json({ error: 'Incorrect email or password.' });
    }
    return res.json({
      user: publicUser(u),
      profile: profileFor(u.id),
      session: makeSession(u)
    });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: 'Could not sign in right now.' });
  }
});

app.post('/api/auth/refresh', (req, res) => {
  try {
    const p = jwt.verify(String(req.body.refresh_token || ''), REFRESH_SECRET);
    if (p.type !== 'refresh') throw new Error('Invalid token type');
    const u = db.prepare('SELECT id, name, email, created_at FROM users WHERE id = ?').get(p.sub);
    if (!u) throw new Error('User missing');
    return res.json({ session: makeSession(u) });
  } catch {
    return res.status(401).json({ error: 'Session expired. Please sign in again.', sessionExpired: true });
  }
});

app.post('/api/auth/logout', (_req, res) => {
  res.json({ ok: true });
});

// Account & Profile
app.get('/api/me', auth, (req, res) => {
  const saved = db.prepare('SELECT scheme_id FROM saved WHERE user_id = ? ORDER BY scheme_id ASC')
    .all(req.user.id)
    .map((x) => x.scheme_id);
  const applications = db.prepare(
    "SELECT scheme_id AS id, status, COALESCE(deadline, '') AS deadline, created_at AS createdAt FROM applications WHERE user_id = ? ORDER BY CASE WHEN COALESCE(deadline, '') = '' THEN 1 ELSE 0 END, deadline ASC, id DESC"
  ).all(req.user.id);
  res.json({
    user: publicUser(req.user),
    profile: profileFor(req.user.id),
    saved,
    applications
  });
});

app.put('/api/profile', auth, (req, res) => {
  try {
    const body = req.body || {};
    if (body.age !== undefined && body.age !== '' && body.age !== null) {
      const n = Number(body.age);
      if (!Number.isInteger(n) || n < 5 || n > 80) {
        return res.status(400).json({ error: 'Age must be a whole number between 5 and 80.' });
      }
    }
    if (body.marks !== undefined && body.marks !== '' && body.marks !== null) {
      const n = Number(String(body.marks).replace(/%/g, '').trim());
      if (!Number.isFinite(n) || n < 0 || n > 100) {
        return res.status(400).json({ error: 'Marks percentage must be between 0 and 100.' });
      }
    }
    if (body.income !== undefined && body.income !== '' && body.income !== null) {
      const cleaned = String(body.income).replace(/[,₹\s]/g, '').trim();
      if (cleaned !== '' && (!/^\d+(\.\d+)?$/.test(cleaned) || Number(cleaned) < 0)) {
        return res.status(400).json({ error: 'Annual family income must be a non-negative number in ₹.' });
      }
    }
    const profile = saveProfileData(req.user.id, body);
    const u = db.prepare('SELECT id, name, email, created_at FROM users WHERE id = ?').get(req.user.id);
    return res.json({ user: publicUser(u), profile });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: 'Could not save profile.' });
  }
});

// Saved scholarships
app.put('/api/saved', auth, (req, res) => {
  if (!Array.isArray(req.body.ids) || req.body.ids.length > 500) {
    return res.status(400).json({ error: 'Invalid saved scholarship list.' });
  }
  const ids = [...new Set(req.body.ids.map(Number).filter((x) => VALID_SCHEME_IDS.has(x)))];
  const tx = db.transaction(() => {
    db.prepare('DELETE FROM saved WHERE user_id = ?').run(req.user.id);
    const ins = db.prepare('INSERT OR IGNORE INTO saved (user_id, scheme_id) VALUES (?, ?)');
    ids.forEach((id) => ins.run(req.user.id, id));
  });
  tx();
  return res.json({ saved: ids });
});

// Tracked applications
app.post('/api/applications', auth, (req, res) => {
  const id = Number(req.body.id);
  if (!VALID_SCHEME_IDS.has(id)) {
    return res.status(400).json({ error: 'Invalid scholarship ID.' });
  }
  const status = req.body.status && VALID_APP_STATUSES.has(req.body.status) ? req.body.status : 'Interested';
  const deadline = normalizeDeadline(req.body.deadline);
  if (deadline === null) {
    return res.status(400).json({ error: 'Invalid deadline date. Use YYYY-MM-DD format.' });
  }
  db.prepare(`
    INSERT INTO applications (user_id, scheme_id, status, deadline, created_at)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(user_id, scheme_id) DO UPDATE SET
      status = excluded.status,
      deadline = CASE WHEN ? != '' THEN excluded.deadline ELSE applications.deadline END
  `).run(req.user.id, id, status, deadline, iso(), deadline);
  const row = db.prepare(
    "SELECT scheme_id AS id, status, COALESCE(deadline, '') AS deadline FROM applications WHERE user_id = ? AND scheme_id = ?"
  ).get(req.user.id, id);
  return res.json({ ok: true, id: row.id, status: row.status, deadline: row.deadline });
});

app.patch('/api/applications/:id', auth, (req, res) => {
  const schemeId = Number(req.params.id);
  if (!VALID_SCHEME_IDS.has(schemeId)) {
    return res.status(400).json({ error: 'Invalid scholarship ID.' });
  }
  const existing = db.prepare(
    "SELECT status, COALESCE(deadline, '') AS deadline FROM applications WHERE user_id = ? AND scheme_id = ?"
  ).get(req.user.id, schemeId);
  if (!existing) return res.status(404).json({ error: 'Tracked application not found.' });

  let status = existing.status;
  if (req.body.status !== undefined) {
    status = String(req.body.status || '').trim();
    if (!VALID_APP_STATUSES.has(status)) {
      return res.status(400).json({ error: 'Invalid application status.' });
    }
  }

  let deadline = existing.deadline;
  if (req.body.deadline !== undefined) {
    const parsed = normalizeDeadline(req.body.deadline);
    if (parsed === null) {
      return res.status(400).json({ error: 'Invalid deadline date. Use YYYY-MM-DD format.' });
    }
    deadline = parsed;
  }

  db.prepare('UPDATE applications SET status = ?, deadline = ? WHERE user_id = ? AND scheme_id = ?')
    .run(status, deadline, req.user.id, schemeId);
  return res.json({ ok: true, id: schemeId, status, deadline });
});

app.delete('/api/applications/:id', auth, (req, res) => {
  const schemeId = Number(req.params.id);
  const r = db.prepare('DELETE FROM applications WHERE user_id = ? AND scheme_id = ?')
    .run(req.user.id, schemeId);
  if (!r.changes) return res.status(404).json({ error: 'Tracked application not found.' });
  return res.json({ ok: true });
});

// Serve ONLY the public frontend directory (never expose server.js, .env, or data/)
app.use(express.static(PUBLIC_DIR, { index: 'index.html', dotfiles: 'ignore' }));

// Unknown API routes return JSON 404
app.all('/api/*', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

// SPA fallback
app.get('*', (_req, res) => {
  res.sendFile(path.join(PUBLIC_DIR, 'index.html'));
});

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: 'Unexpected server error.' });
});

const port = Number(process.env.PORT) || 3000;
app.listen(port, () => {
  console.log(`ScholarBridge v2 running at http://localhost:${port}`);
});

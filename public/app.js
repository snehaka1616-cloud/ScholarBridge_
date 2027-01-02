'use strict';

// =============================================================================
// ScholarBridge v2 Frontend
// - Loads all 51 scholarships (exact official URLs) from backend API
// - Evaluates eligibility via POST /api/eligibility/check
// - Clearly displays Eligible / Not Eligible / Error + WHY + HOW TO APPLY
// - Auto-saves student profile (age, caste, income, marks, state, level, etc.)
// - No document upload or verification features
// =============================================================================

const STORAGE_KEYS = {
  session: 'sb_session_v2',
  draft: 'sb_eligibility_draft_v2',
  language: 'sb_language_v2',
  checklist: 'sb_checklist_v2'
};

const APP_STATUS_OPTIONS = [
  'Interested',
  'Preparing',
  'Ready to apply',
  'Applied',
  'Awarded',
  'Not proceeding'
];

const TRANSLATIONS = {
  en: { home: 'Home', checker: 'Eligibility', explore: 'Scholarships', profile: 'My Profile', guidance: 'Guidance', hero: 'Find support for your next step.', intro: 'Enter your profile once to see exactly how many scholarships you qualify for, why you are eligible or not eligible, and how to apply on each official portal.', search: 'Search scholarships' },
  kn: { home: 'ಮುಖಪುಟ', checker: 'ಅರ್ಹತೆ', explore: 'ವಿದ್ಯಾರ್ಥಿವೇತನಗಳು', profile: 'ನನ್ನ ಪ್ರೊಫೈಲ್', guidance: 'ಮಾರ್ಗದರ್ಶನ', hero: 'ನಿಮ್ಮ ಮುಂದಿನ ಹೆಜ್ಜೆಗೆ ನೆರವು ಹುಡುಕಿ.', intro: 'ನಿಮ್ಮ ವಿವರಗಳನ್ನು ಒಮ್ಮೆ ನಮೂದಿಸಿ, ಎಷ್ಟು ವಿದ್ಯಾರ್ಥಿವೇತನಗಳಿಗೆ ನೀವು ಅರ್ಹರು, ಏಕೆ ಮತ್ತು ಹೇಗೆ ಅರ್ಜಿ ಸಲ್ಲಿಸಬೇಕು ಎಂಬುದನ್ನು ನೋಡಿ.', search: 'ಹುಡುಕಿ' },
  hi: { home: 'होम', checker: 'पात्रता', explore: 'छात्रवृत्तियाँ', profile: 'मेरी प्रोफ़ाइल', guidance: 'मार्गदर्शन', hero: 'अपनी पढ़ाई के अगले कदम के लिए सहायता पाएँ।', intro: 'अपनी जानकारी एक बार भरें और देखें कि आप कितनी छात्रवृत्तियों के पात्र हैं, क्यों, और आधिकारिक पोर्टल पर आवेदन कैसे करें।', search: 'छात्रवृत्तियाँ खोजें' },
  ta: { home: 'முகப்பு', checker: 'தகுதி', explore: 'உதவித்தொகைகள்', profile: 'என் சுயவிவரம்', guidance: 'வழிகாட்டி', hero: 'உங்கள் அடுத்த படிப்பிற்கான உதவியைத் தேடுங்கள்.', intro: 'உங்கள் விவரங்களை ஒருமுறை பதிவு செய்து, தகுதியான உதவித்தொகைகள், காரணம் மற்றும் விண்ணப்பிக்கும் முறையை அறியுங்கள்.', search: 'தேடுங்கள்' },
  te: { home: 'హోమ్', checker: 'అర్హత', explore: 'స్కాలర్‌షిప్‌లు', profile: 'నా ప్రొఫైల్', guidance: 'మార్గదర్శకం', hero: 'మీ తదుపరి అడుగుకు సహాయం కనుగొనండి.', intro: 'మీ వివరాలను ఒక్కసారి నమోదు చేసి, మీరు అర్హమైన స్కాలర్‌షిప్‌లు, కారణం మరియు దరఖాస్తు విధానాన్ని తెలుసుకోండి.', search: 'వెతకండి' },
  ml: { home: 'ഹോം', checker: 'യോഗ്യത', explore: 'സ്കോളർഷിപ്പുകൾ', profile: 'എന്റെ പ്രൊഫൈൽ', guidance: 'മാർഗ്ഗനിർദ്ദേശം', hero: 'അടുത്ത പഠന ചുവടിനുള്ള സഹായം കണ്ടെത്തൂ.', intro: 'നിങ്ങളുടെ വിവരങ്ങൾ ഒരിക്കൽ നൽകി യോഗ്യമായ സ്കോളർഷിപ്പുകളും അപേക്ഷിക്കുന്ന രീതിയും മനസ്സിലാക്കൂ.', search: 'തിരയുക' },
  mr: { home: 'मुख्यपृष्ठ', checker: 'पात्रता', explore: 'शिष्यवृत्ती', profile: 'माझी प्रोफाईल', guidance: 'मार्गदर्शन', hero: 'पुढील शिक्षणासाठी मदत शोधा.', intro: 'तुमची माहिती एकदा भरा आणि तुम्ही किती शिष्यवृत्तींसाठी पात्र आहात, का, आणि अर्ज कसा करायचा ते पहा.', search: 'शोधा' },
  bn: { home: 'হোম', checker: 'যোগ্যতা', explore: 'বৃত্তি', profile: 'আমার প্রোফাইল', guidance: 'নির্দেশিকা', hero: 'আপনার পরবর্তী পড়াশোনার জন্য সহায়তা খুঁজুন।', intro: 'একবার আপনার তথ্য দিন এবং দেখুন আপনি কয়টি বৃত্তির জন্য যোগ্য, কেন এবং কীভাবে আবেদন করবেন।', search: 'খুঁজুন' },
  gu: { home: 'હોમ', checker: 'પાત્રતા', explore: 'શિષ્યવૃત્તિ', profile: 'મારી પ્રોફાઇલ', guidance: 'માર્ગદર્શન', hero: 'તમારા આગળના અભ્યાસ માટે સહાય શોધો.', intro: 'તમારી વિગતો એકવાર દાખલ કરો અને જાણો કે તમે કેટલી શિષ્યવૃત્તિ માટે પાત્ર છો, શા માટે અને કેવી રીતે અરજી કરવી.', search: 'શોધો' },
  pa: { home: 'ਮੁੱਖ ਪੰਨਾ', checker: 'ਯੋਗਤਾ', explore: 'ਵਜ਼ੀਫ਼ੇ', profile: 'ਮੇਰੀ ਪ੍ਰੋਫਾਈਲ', guidance: 'ਮਾਰਗਦਰਸ਼ਨ', hero: 'ਆਪਣੀ ਅਗਲੀ ਪੜ੍ਹਾਈ ਲਈ ਮਦਦ ਲੱਭੋ।', intro: 'ਆਪਣੀ ਜਾਣਕਾਰੀ ਇੱਕ ਵਾਰ ਦਰਜ ਕਰੋ ਅਤੇ ਵੇਖੋ ਕਿ ਤੁਸੀਂ ਕਿੰਨੇ ਵਜ਼ੀਫ਼ਿਆਂ ਲਈ ਯੋਗ ਹੋ, ਕਿਉਂ ਅਤੇ ਅਰਜ਼ੀ ਕਿਵੇਂ ਦੇਣੀ ਹੈ।', search: 'ਖੋਜੋ' },
  or: { home: 'ମୂଳପୃଷ୍ଠା', checker: 'ଯୋଗ୍ୟତା', explore: 'ବୃତ୍ତି', profile: 'ମୋ ପ୍ରୋଫାଇଲ୍', guidance: 'ମାର୍ଗదర్శନ', hero: 'ଆପଣଙ୍କ ପରବର୍ତ୍ତୀ ପାଠପଢ଼ା ପାଇଁ ସହାୟତା ଖୋଜନ୍ତୁ।', intro: 'ଥରେ ନିଜ ବିବରଣୀ ଦିଅନ୍ତୁ ଏବଂ କେଉଁ ବୃତ୍ତି ପାଇଁ ଆପଣ ଯୋଗ୍ୟ, କାହିଁକି ଓ କିପରି ଆବେଦନ କରିବେ ଜାଣନ୍ତୁ।', search: 'ଖୋଜନ୍ତୁ' },
  ur: { home: 'صفحہ اول', checker: 'اہلیت', explore: 'وظائف', profile: 'میرا پروفائل', guidance: 'رہنمائی', hero: 'اپنی اگلی تعلیم کے لیے مدد تلاش کریں۔', intro: 'اپنی تفصیلات ایک بار درج کریں اور جانیں کہ آپ کتنے وظائف کے اہل ہیں، کیوں اور درخواست کیسے دیں۔', search: 'تلاش کریں' }
};

const state = {
  scholarships: [],
  session: loadJson(STORAGE_KEYS.session),
  user: null,
  profile: null,
  saved: new Set(),
  compare: new Set(),
  applications: [],
  savedOnly: false,
  eligibilityOutcome: null,
  eligibilityMap: new Map(), // id -> evaluation object
  resultTab: 'all', // 'all' | 'eligible' | 'not_eligible'
  resultSearch: '',
  deadlineBannerDismissed: false
};

// -------------------- Utilities --------------------
function loadJson(key) {
  try {
    return JSON.parse(localStorage.getItem(key) || 'null');
  } catch {
    return null;
  }
}

function saveJson(key, value) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore quota errors
  }
}

function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[ch]));
}

function formatINR(val) {
  if (val === '' || val === null || val === undefined || isNaN(Number(val))) return 'Not set';
  return '₹' + Number(val).toLocaleString('en-IN');
}

function triggerPop(el) {
  if (!el || !el.classList) return;
  el.classList.remove('is-popping');
  void el.offsetWidth;
  el.classList.add('is-popping');
}

let toastTimer;
function toast(message, type = 'info') {
  const el = document.getElementById('toast');
  el.textContent = message;
  el.className = 'toast show' + (type === 'error' ? ' toast-error' : type === 'success' ? ' toast-success' : '');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 3100);
}

// -------------------- API Helper --------------------
async function api(url, opts = {}, retried = false) {
  const headers = {
    ...(opts.body ? { 'Content-Type': 'application/json' } : {}),
    ...(opts.headers || {})
  };
  if (state.session?.access_token) {
    headers.Authorization = 'Bearer ' + state.session.access_token;
  }

  let res;
  try {
    res = await fetch(url, { ...opts, headers });
  } catch {
    const err = new Error('Could not connect to the ScholarBridge server. Please make sure the server is running.');
    err.isNetwork = true;
    throw err;
  }

  if (res.status === 401 && state.session?.refresh_token && url !== '/api/auth/refresh' && !retried) {
    try {
      const rr = await fetch('/api/auth/refresh', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh_token: state.session.refresh_token })
      });
      const refreshed = await rr.json().catch(() => ({}));
      if (rr.ok && refreshed.session) {
        state.session = refreshed.session;
        saveJson(STORAGE_KEYS.session, state.session);
        return api(url, opts, true);
      }
    } catch {
      // fall through
    }
    state.session = null;
    saveJson(STORAGE_KEYS.session, null);
  }

  const data = await res.json().catch(() => ({}));
  if (data.session) {
    state.session = data.session;
    saveJson(STORAGE_KEYS.session, state.session);
  }
  if (data.sessionExpired) {
    state.session = null;
    saveJson(STORAGE_KEYS.session, null);
  }
  if (!res.ok) {
    const err = new Error(data.message || data.error || 'Request failed.');
    err.payload = data;
    err.status = res.status;
    throw err;
  }
  return data;
}

// -------------------- Animations & Scroll Observers --------------------
function initScrollEffects() {
  const header = document.getElementById('siteHeader');
  window.addEventListener('scroll', () => {
    header.classList.toggle('scrolled', window.scrollY > 14);
  }, { passive: true });

  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (entry.isIntersecting) {
        entry.target.classList.add('in-view');
        observer.unobserve(entry.target);
      }
    }
  }, { threshold: 0.08 });

  document.querySelectorAll('.reveal').forEach((el) => observer.observe(el));

  // Highlight active nav link while scrolling
  const sections = ['home', 'checker', 'explore', 'profile', 'guidance']
    .map((id) => document.getElementById(id))
    .filter(Boolean);
  const navLinks = [...document.querySelectorAll('.nav-link')];

  const spy = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (e.isIntersecting) {
        const id = e.target.id;
        navLinks.forEach((a) => a.classList.toggle('active', a.getAttribute('href') === '#' + id));
      }
    }
  }, { rootMargin: '-40% 0px -50% 0px' });

  sections.forEach((sec) => spy.observe(sec));

  // Pop feedback on all buttons with .pop-click
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('.pop-click');
    if (btn) triggerPop(btn);
  });
}

function animateCounter(el, target) {
  if (!el) return;
  const duration = 650;
  const start = performance.now();
  const from = 0;
  function frame(now) {
    const progress = Math.min(1, (now - start) / duration);
    const eased = 1 - Math.pow(1 - progress, 3);
    el.textContent = Math.round(from + (target - from) * eased);
    if (progress < 1) requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

// -------------------- Language Switcher --------------------
function applyLanguage(lang) {
  const dict = TRANSLATIONS[lang] || TRANSLATIONS.en;
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ur' ? 'rtl' : 'ltr';
  document.querySelectorAll('[data-i]').forEach((el) => {
    const key = el.dataset.i;
    if (dict[key]) el.textContent = dict[key];
  });
  saveJson(STORAGE_KEYS.language, lang);
}

// -------------------- Load Scholarships --------------------
async function loadScholarships() {
  try {
    const data = await api('/api/scholarships');
    state.scholarships = data.scholarships || [];
    document.getElementById('statTotal').textContent = state.scholarships.length;
    renderTable();
  } catch (err) {
    document.getElementById('recordCount').textContent = 'Could not load scholarships from server.';
    document.getElementById('scholarshipRows').innerHTML =
      `<tr><td colspan="5" class="empty">⚠️ ${esc(err.message)}</td></tr>`;
    toast(err.message, 'error');
  }
}

// -------------------- Form Prefill & Drafts --------------------
function readEligibilityFormData() {
  const form = document.getElementById('eligibilityForm');
  const fd = new FormData(form);
  return {
    state: String(fd.get('state') || '').trim(),
    district: String(fd.get('district') || '').trim(),
    level: String(fd.get('level') || '').trim(),
    category: String(fd.get('category') || '').trim(),
    age: String(fd.get('age') || '').trim(),
    income: String(fd.get('income') || '').trim(),
    marks: String(fd.get('marks') || '').trim(),
    gender: String(fd.get('gender') || 'Other').trim(),
    course: String(fd.get('course') || '').trim(),
    disability: String(fd.get('disability') || 'No').trim()
  };
}

function prefillEligibilityForm(data) {
  if (!data) return;
  const form = document.getElementById('eligibilityForm');
  const keys = ['state', 'district', 'level', 'category', 'age', 'income', 'marks', 'gender', 'course', 'disability'];
  for (const k of keys) {
    const el = form.elements[k];
    if (!el) continue;
    const val = data[k];
    if (val !== undefined && val !== null && val !== '') {
      el.value = String(val);
    }
  }
}

function hasCompleteDraft(p) {
  return p && p.state && p.level && p.category &&
    p.age !== '' && p.age !== null && p.age !== undefined &&
    p.income !== '' && p.income !== null && p.income !== undefined &&
    p.marks !== '' && p.marks !== null && p.marks !== undefined;
}

function clearFormErrors() {
  document.querySelectorAll('#eligibilityForm .field-group').forEach((g) => g.classList.remove('has-error'));
  document.querySelectorAll('#eligibilityForm .field-err').forEach((e) => { e.textContent = ''; });
}

function showFormFieldErrors(errors = {}) {
  clearFormErrors();
  let firstInvalid = null;
  for (const [key, msg] of Object.entries(errors)) {
    const errEl = document.querySelector(`#eligibilityForm .field-err[data-err="${key}"]`);
    if (errEl) {
      errEl.textContent = msg;
      errEl.closest('.field-group')?.classList.add('has-error');
    }
    const field = document.querySelector(`#eligibilityForm [name="${key}"]`);
    if (field && !firstInvalid) firstInvalid = field;
  }
  if (firstInvalid) firstInvalid.focus();
}

// -------------------- Eligibility Checking --------------------
function renderEligibilityErrorBanner(message, errors = {}) {
  const out = document.getElementById('eligibilityResult');
  const errorItems = Object.values(errors);
  out.innerHTML = `
    <div class="result-banner is-error">
      <div class="banner-copy">
        <span class="status-pill pill-error">⚠ Error</span>
        <h3>Unable to check eligibility yet</h3>
        <p>${esc(message)}</p>
        ${errorItems.length ? `<ul class="banner-error-list">${errorItems.map((m) => `<li>${esc(m)}</li>`).join('')}</ul>` : ''}
      </div>
    </div>
  `;
  out.classList.add('show');
  out.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function renderEligibilityResults() {
  const out = document.getElementById('eligibilityResult');
  const outcome = state.eligibilityOutcome;
  if (!outcome) {
    out.classList.remove('show');
    out.innerHTML = '';
    return;
  }

  const { status, message, summary, profileSaved, results } = outcome;
  const isEligible = status === 'eligible';
  const circumference = 2 * Math.PI * 33;
  const dashOffset = circumference - (summary.matchRate / 100) * circumference;

  const q = state.resultSearch.trim().toLowerCase();
  const filtered = results.filter((r) => {
    if (state.resultTab === 'eligible' && !r.eligible) return false;
    if (state.resultTab === 'not_eligible' && r.eligible) return false;
    if (q && !(r.name + ' ' + r.provider + ' ' + r.state + ' ' + r.portalName).toLowerCase().includes(q)) {
      return false;
    }
    return true;
  });

  const savedBanner = state.user
    ? (profileSaved
      ? `<div class="guest-save-bar" style="background:#e7f6f4;border-color:#8ad3cb;color:#0f685f"><span>✓ <strong>Saved to your profile!</strong> Age, caste/category, income, marks, state, and study details are stored in your account.</span><a class="textbtn" href="#profile">View profile →</a></div>`
      : '')
    : `<div class="guest-save-bar"><span>💡 Want to keep your entered details (age, caste, income, marks) saved for next time?</span><button class="btn btn-primary btn-sm pop-click" id="promptSaveAccount" type="button">Create free account &amp; save</button></div>`;

  out.innerHTML = `
    <div class="result-banner ${isEligible ? 'is-eligible' : 'is-not-eligible'}">
      <div class="banner-copy">
        <span class="status-pill ${isEligible ? 'pill-eligible' : 'pill-not-eligible'}">
          ${isEligible ? '✓ Eligible' : '✕ Not Eligible'}
        </span>
        <h3>${isEligible ? `You are eligible for <span id="animEligCount">${summary.eligible}</span> of ${summary.total} scholarships` : `0 of ${summary.total} scholarships matched right now`}</h3>
        <p>${esc(message)}</p>
      </div>
      <div class="banner-stats">
        <div class="ring-wrap" aria-label="${summary.matchRate}% match rate">
          <svg viewBox="0 0 82 82">
            <circle class="ring-bg" cx="41" cy="41" r="33"></circle>
            <circle class="ring-fg" cx="41" cy="41" r="33" stroke-dasharray="${circumference.toFixed(1)}" stroke-dashoffset="${dashOffset.toFixed(1)}" style="stroke:${isEligible ? 'var(--eligible)' : 'var(--danger)'}"></circle>
          </svg>
          <div class="ring-text">${summary.matchRate}%</div>
        </div>
        <div class="stat-pills">
          <div class="stat-box eligible-box">
            <strong>${summary.eligible}</strong>
            <span>Eligible</span>
          </div>
          <div class="stat-box not-box">
            <strong>${summary.notEligible}</strong>
            <span>Not eligible</span>
          </div>
          <div class="stat-box">
            <strong>${summary.total}</strong>
            <span>Checked</span>
          </div>
        </div>
      </div>
    </div>

    ${savedBanner}

    <div class="result-toolbar">
      <div class="tab-row" role="tablist">
        <button class="tab-btn pop-click ${state.resultTab === 'all' ? 'active' : ''}" data-rtab="all" type="button">All (${summary.total})</button>
        <button class="tab-btn pop-click ${state.resultTab === 'eligible' ? 'active' : ''}" data-rtab="eligible" type="button">✓ Eligible (${summary.eligible})</button>
        <button class="tab-btn pop-click ${state.resultTab === 'not_eligible' ? 'active' : ''}" data-rtab="not_eligible" type="button">✕ Not eligible (${summary.notEligible})</button>
      </div>
      <input class="field" id="resultSearchInput" type="text" placeholder="Filter results..." value="${esc(state.resultSearch)}" style="min-width:210px">
    </div>

    <div class="result-cards">
      ${filtered.length ? filtered.map((r) => `
        <article class="rcard ${r.eligible ? 'is-eligible' : 'is-not-eligible'}">
          <div class="rcard-top">
            <div>
              <h4>${esc(r.name)}</h4>
              <div class="rcard-meta">${esc(r.provider)} · ${esc(r.type)} · ${esc(r.state)}</div>
            </div>
            <span class="status-pill ${r.eligible ? 'pill-eligible' : 'pill-not-eligible'}">
              ${r.eligible ? '✓ Eligible' : '✕ Not Eligible'}
            </span>
          </div>

          <div class="why-box ${r.eligible ? 'eligible' : 'not-eligible'}">
            <strong>Why:</strong> ${esc(r.whySummary)}
          </div>

          <div class="check-grid">
            ${r.checks.map((c) => `
              <span class="mini-check ${c.passed ? 'pass' : 'fail'}" title="${esc(c.detail)}">
                ${c.passed ? '✓' : '✕'} ${esc(c.label)}
              </span>
            `).join('')}
          </div>

          <details class="how-details" ${r.eligible ? 'open' : ''}>
            <summary>How to apply on ${esc(r.portalName)}</summary>
            <ol>
              ${r.applySteps.map((step) => `<li>${esc(step)}</li>`).join('')}
            </ol>
            ${r.specialNote ? `<div class="special-note"><strong>Important note:</strong> ${esc(r.specialNote)}</div>` : ''}
          </details>

          <div class="rcard-actions">
            <a class="btn btn-primary btn-sm glow-btn pop-click" href="${esc(r.url)}" target="_blank" rel="noopener noreferrer">Official Apply Link ↗</a>
            <button class="btn btn-outline btn-sm pop-click save-btn ${state.saved.has(r.id) ? 'active-toggle' : ''}" data-id="${r.id}" type="button">
              ${state.saved.has(r.id) ? '★ Saved' : '☆ Save'}
            </button>
            <button class="textbtn track-btn" data-id="${r.id}" type="button">+ Track</button>
            <button class="textbtn details-btn" data-id="${r.id}" type="button">Full details</button>
          </div>
        </article>
      `).join('') : '<div class="panel empty" style="grid-column:1/-1">No scholarships match this tab or search filter.</div>'}
    </div>
  `;

  out.classList.add('show');

  // Wire controls inside results
  const promptBtn = document.getElementById('promptSaveAccount');
  if (promptBtn) promptBtn.onclick = () => openAuthModal('register');

  out.querySelectorAll('[data-rtab]').forEach((btn) => {
    btn.onclick = () => {
      state.resultTab = btn.dataset.rtab;
      renderEligibilityResults();
    };
  });

  const searchInput = document.getElementById('resultSearchInput');
  if (searchInput) {
    searchInput.oninput = () => {
      const pos = searchInput.selectionStart;
      state.resultSearch = searchInput.value;
      renderEligibilityResults();
      const refocused = document.getElementById('resultSearchInput');
      if (refocused) {
        refocused.focus();
        refocused.setSelectionRange(pos, pos);
      }
    };
  }
}

async function runEligibilityCheck(inputData, { scrollToResult = true } = {}) {
  const btn = document.getElementById('checkEligBtn');
  btn.classList.add('loading');
  clearFormErrors();
  saveJson(STORAGE_KEYS.draft, inputData);

  try {
    const data = await api('/api/eligibility/check', {
      method: 'POST',
      body: JSON.stringify(inputData)
    });

    state.eligibilityOutcome = data;
    state.eligibilityMap = new Map(data.results.map((r) => [r.id, r]));
    state.resultTab = data.summary.eligible > 0 ? 'eligible' : 'all';

    if (data.profileSaved && data.profile) {
      state.profile = data.profile;
      updateProfileSyncBadge();
      renderProfileSection();
    }

    document.getElementById('statEligible').textContent = data.summary.eligible;
    renderEligibilityResults();
    renderTable();

    const animEl = document.getElementById('animEligCount');
    if (animEl) animateCounter(animEl, data.summary.eligible);

    if (scrollToResult) {
      document.getElementById('eligibilityResult').scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    toast(
      data.profileSaved
        ? `Checked ${data.summary.total} scholarships · ${data.summary.eligible} eligible · Profile saved!`
        : `Checked ${data.summary.total} scholarships · ${data.summary.eligible} eligible`,
      data.summary.eligible > 0 ? 'success' : 'info'
    );
  } catch (err) {
    if (err.payload?.errors) {
      showFormFieldErrors(err.payload.errors);
      renderEligibilityErrorBanner(err.payload.message || 'Please correct the highlighted fields.', err.payload.errors);
      toast('Please fix the highlighted fields.', 'error');
    } else {
      renderEligibilityErrorBanner(err.message || 'Something went wrong while checking eligibility.');
      toast(err.message || 'Eligibility check failed.', 'error');
    }
  } finally {
    btn.classList.remove('loading');
  }
}

// -------------------- Explorer Table --------------------
function renderTable() {
  const q = document.getElementById('query').value.trim().toLowerCase();
  const type = document.getElementById('typeFilter').value;
  const level = document.getElementById('levelFilter').value;
  const st = document.getElementById('stateFilter').value;
  const eligFilter = document.getElementById('eligFilter').value;

  const rows = state.scholarships.filter((x) => {
    if (state.savedOnly && !state.saved.has(x.id)) return false;
    if (q && !(x.name + ' ' + x.provider + ' ' + x.level + ' ' + x.state + ' ' + (x.courseHint || '')).toLowerCase().includes(q)) return false;
    if (type && x.type !== type) return false;
    if (level && x.level !== level) return false;
    if (st && x.state !== st) return false;
    if (eligFilter) {
      const ev = state.eligibilityMap.get(x.id);
      if (!ev) return false;
      if (eligFilter === 'eligible' && !ev.eligible) return false;
      if (eligFilter === 'not_eligible' && ev.eligible) return false;
    }
    return true;
  });

  document.getElementById('recordCount').textContent =
    `Showing ${rows.length} of ${state.scholarships.length} scholarships · All official apply links preserved.`;
  document.getElementById('compareCount').textContent = state.compare.size;
  document.getElementById('savedCount').textContent = state.saved.size;

  const tbody = document.getElementById('scholarshipRows');
  if (!rows.length) {
    tbody.innerHTML = '<tr><td colspan="5" class="empty">No matching scholarships found. Try clearing one or more filters.</td></tr>';
    return;
  }

  tbody.innerHTML = rows.map((x) => {
    const ev = state.eligibilityMap.get(x.id);
    const badgeHtml = ev
      ? `<span class="status-pill ${ev.eligible ? 'pill-eligible' : 'pill-not-eligible'}">${ev.eligible ? '✓ Eligible' : '✕ Not Eligible'}</span>`
      : '<span class="status-pill pill-neutral">Check eligibility</span>';

    const isSaved = state.saved.has(x.id);
    const isCompared = state.compare.has(x.id);

    return `
      <tr>
        <td>
          <span class="sname">${esc(x.name)}</span><br>
          <span class="tag">${esc(x.type)}</span>
        </td>
        <td>${esc(x.provider)}</td>
        <td>
          <strong>${esc(x.level)}</strong><br>
          <span style="font-size:12.5px;color:var(--muted)">${esc(x.state)}</span>
        </td>
        <td>${badgeHtml}</td>
        <td>
          <div class="actions">
            <button class="textbtn details-btn" data-id="${x.id}" type="button">How to apply</button>
            <button class="textbtn save-btn ${isSaved ? 'is-saved' : ''}" data-id="${x.id}" type="button">${isSaved ? '★ Saved' : '☆ Save'}</button>
            <button class="textbtn cmp-btn ${isCompared ? 'is-compared' : ''}" data-id="${x.id}" type="button">${isCompared ? '✓ Compare' : '+ Compare'}</button>
            <button class="textbtn track-btn" data-id="${x.id}" type="button">Track</button>
            <a class="textbtn official-link pop-click" href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">Official ↗</a>
          </div>
        </td>
      </tr>
    `;
  }).join('');
}

// -------------------- Save / Compare / Track Actions --------------------
async function toggleSave(id) {
  if (!state.user) {
    toast('Sign in to save scholarships permanently to your profile.', 'info');
    openAuthModal('login');
    return;
  }
  if (state.saved.has(id)) state.saved.delete(id);
  else state.saved.add(id);

  try {
    await api('/api/saved', {
      method: 'PUT',
      body: JSON.stringify({ ids: [...state.saved] })
    });
    renderTable();
    if (state.eligibilityOutcome) renderEligibilityResults();
    renderProfileSection();
    toast(state.saved.has(id) ? 'Saved to your profile!' : 'Removed from saved list.', 'success');
  } catch (err) {
    toast(err.message, 'error');
  }
}

function toggleCompare(id) {
  if (state.compare.has(id)) {
    state.compare.delete(id);
  } else if (state.compare.size < 3) {
    state.compare.add(id);
  } else {
    toast('You can compare up to 3 scholarships at a time.', 'error');
    return;
  }
  renderTable();
}

async function trackScheme(id) {
  if (!state.user) {
    toast('Sign in to track your scholarship applications.', 'info');
    openAuthModal('login');
    return;
  }
  try {
    await api('/api/applications', {
      method: 'POST',
      body: JSON.stringify({ id, status: 'Interested' })
    });
    await loadAccount();
    toast('Added to your Application Tracker!', 'success');
  } catch (err) {
    toast(err.message, 'error');
  }
}

function getDeadlineInfo(dateStr) {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return null;
  const [y, m, d] = dateStr.split('-').map(Number);
  const target = new Date(y, m - 1, d);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const daysLeft = Math.round((target - today) / 86400000);

  if (daysLeft < 0) {
    const ago = Math.abs(daysLeft);
    return { daysLeft, level: 'passed', label: `Passed ${ago} day${ago === 1 ? '' : 's'} ago` };
  }
  if (daysLeft === 0) return { daysLeft, level: 'urgent', label: 'Due today!' };
  if (daysLeft === 1) return { daysLeft, level: 'urgent', label: '1 day left!' };
  if (daysLeft <= 3) return { daysLeft, level: 'urgent', label: `${daysLeft} days left` };
  if (daysLeft <= 7) return { daysLeft, level: 'soon', label: `${daysLeft} days left` };
  return { daysLeft, level: 'normal', label: `Due in ${daysLeft} days` };
}

function buildGoogleCalendarUrl(scheme, dateStr) {
  if (!scheme || !dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return '#';
  const [y, m, d] = dateStr.split('-').map(Number);
  const pad = (n) => String(n).padStart(2, '0');
  const start = `${y}${pad(m)}${pad(d)}`;
  const nextDay = new Date(Date.UTC(y, m - 1, d + 1));
  const end = `${nextDay.getUTCFullYear()}${pad(nextDay.getUTCMonth() + 1)}${pad(nextDay.getUTCDate())}`;
  const title = `Scholarship Deadline: ${scheme.name}`;
  const details = `Official portal: ${scheme.url}\nReminder saved from ScholarBridge (confirm latest official time on the portal before submitting).`;
  return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(title)}&dates=${start}/${end}&details=${encodeURIComponent(details)}`;
}

function renderDeadlineBanner() {
  const banner = document.getElementById('deadlineAlertBanner');
  if (!banner) return;
  if (!state.user || state.deadlineBannerDismissed) {
    banner.hidden = true;
    banner.innerHTML = '';
    return;
  }

  const upcoming = state.applications
    .filter((a) => a.deadline && a.status !== 'Awarded' && a.status !== 'Not proceeding')
    .map((a) => ({ app: a, info: getDeadlineInfo(a.deadline), scheme: state.scholarships.find((x) => x.id === a.id) }))
    .filter((x) => x.info && x.info.daysLeft >= 0 && x.info.daysLeft <= 7)
    .sort((a, b) => a.info.daysLeft - b.info.daysLeft);

  if (!upcoming.length) {
    banner.hidden = true;
    banner.innerHTML = '';
    return;
  }

  const first = upcoming[0];
  const name = first.scheme ? first.scheme.name : `Scholarship #${first.app.id}`;
  const moreText = upcoming.length > 1 ? ` (+${upcoming.length - 1} more within 7 days)` : '';

  banner.innerHTML = `
    <div class="deadline-banner-inner">
      <span><strong>⏰ Deadline reminder:</strong> ${esc(name)} — <strong>${esc(first.info.label)}</strong>${esc(moreText)}</span>
      <div class="deadline-banner-actions">
        <a href="#profile">View tracker →</a>
        <button class="deadline-banner-close" id="dismissDeadlineBanner" type="button" aria-label="Dismiss reminder">×</button>
      </div>
    </div>
  `;
  banner.hidden = false;
  document.getElementById('dismissDeadlineBanner').onclick = () => {
    state.deadlineBannerDismissed = true;
    banner.hidden = true;
  };
}

async function updateApplicationStatus(id, status) {
  try {
    await api(`/api/applications/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ status })
    });
    await loadAccount();
    toast(`Status updated to "${status}".`, 'success');
  } catch (err) {
    toast(err.message, 'error');
  }
}

async function updateApplicationDeadline(id, deadline) {
  try {
    await api(`/api/applications/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ deadline })
    });
    state.deadlineBannerDismissed = false;
    await loadAccount();
    toast(deadline ? 'Deadline reminder saved!' : 'Deadline cleared.', 'success');
  } catch (err) {
    toast(err.message, 'error');
  }
}

async function removeApplication(id) {
  try {
    await api(`/api/applications/${encodeURIComponent(id)}`, {
      method: 'DELETE'
    });
    await loadAccount();
    toast('Removed from tracker.', 'info');
  } catch (err) {
    toast(err.message, 'error');
  }
}

// -------------------- Modals --------------------
const modal = document.getElementById('modal');
const modalContent = document.getElementById('modalContent');

function openModal(html) {
  modalContent.innerHTML = html;
  modal.classList.add('open');
  document.body.style.overflow = 'hidden';
}

function closeModal() {
  modal.classList.remove('open');
  document.body.style.overflow = '';
}

function openDetailsModal(id) {
  const s = state.scholarships.find((x) => x.id === Number(id));
  if (!s) return;
  const ev = state.eligibilityMap.get(s.id);

  const c = s.criteria;
  openModal(`
    <span class="tag">${esc(s.type)} · ${esc(s.state)}</span>
    <h2 id="modalTitle" style="margin-top:8px">${esc(s.name)}</h2>
    <p style="color:var(--muted);margin-top:0">Provided by <strong>${esc(s.provider)}</strong> · Portal: ${esc(s.portalName)}</p>

    ${ev ? `
      <div class="why-box ${ev.eligible ? 'eligible' : 'not-eligible'}" style="margin-bottom:16px">
        <span class="status-pill ${ev.eligible ? 'pill-eligible' : 'pill-not-eligible'}" style="margin-bottom:8px">
          ${ev.eligible ? '✓ Eligible' : '✕ Not Eligible'}
        </span><br>
        <strong>Why:</strong> ${esc(ev.whySummary)}
      </div>
    ` : ''}

    <h4 style="margin:14px 0 8px;color:var(--navy)">Key eligibility snapshot</h4>
    <div class="chip-row">
      <span class="info-chip">Level: ${esc(c.levels.join(', '))}</span>
      <span class="info-chip">State: ${esc(c.states.join(', '))}</span>
      <span class="info-chip">Category: ${esc(c.categories.join(', '))}</span>
      <span class="info-chip">Income limit: ${c.maxIncome ? formatINR(c.maxIncome) : 'No cap listed'}</span>
      <span class="info-chip">Min marks: ${c.minMarks ? c.minMarks + '%' : 'None listed'}</span>
      <span class="info-chip">Age: ${c.minAge ?? 0}–${c.maxAge ?? 'any'} yrs</span>
      ${c.gender && c.gender !== 'Any' ? `<span class="info-chip">Gender: ${esc(c.gender)} only</span>` : ''}
      ${c.requiresDisability ? `<span class="info-chip">Benchmark disability required</span>` : ''}
    </div>
    <p style="font-size:13.5px;color:#3d4d5a"><strong>Courses covered:</strong> ${esc(s.courseHint || 'Recognized courses')}<br><strong>Indicative benefit:</strong> ${esc(s.awardHint || 'Confirm on official portal')}</p>

    <h4 style="margin:16px 0 6px;color:var(--navy)">How to apply step by step</h4>
    <ol class="detail-steps">
      ${(s.applySteps || []).map((st) => `<li>${esc(st)}</li>`).join('')}
    </ol>
    ${s.specialNote ? `<div class="special-note"><strong>Important:</strong> ${esc(s.specialNote)}</div>` : ''}

    <div class="form-actions" style="margin-top:20px">
      <a class="btn btn-primary glow-btn pop-click" href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">Open Official Website ↗</a>
      <button class="btn btn-outline pop-click" id="modalSaveBtn" type="button">${state.saved.has(s.id) ? '★ Saved' : '☆ Save'}</button>
      <button class="btn btn-outline pop-click" id="modalTrackBtn" type="button">+ Track application</button>
    </div>
  `);

  document.getElementById('modalSaveBtn').onclick = async () => {
    await toggleSave(s.id);
    if (state.user) openDetailsModal(s.id);
  };
  document.getElementById('modalTrackBtn').onclick = () => trackScheme(s.id);
}

function openCompareModal() {
  if (!state.compare.size) {
    toast('Select 1 to 3 scholarships using "+ Compare" in the table first.', 'info');
    return;
  }
  const items = [...state.compare].map((id) => state.scholarships.find((x) => x.id === id)).filter(Boolean);
  openModal(`
    <h2 id="modalTitle">Compare scholarships</h2>
    <p style="color:var(--muted);margin-top:0">Side-by-side summary of your selected opportunities.</p>
    <div class="tablewrap">
      <table style="min-width:560px">
        <tr>
          <th>Field</th>
          ${items.map((x) => `<th>${esc(x.name)}</th>`).join('')}
        </tr>
        <tr>
          <td><strong>Provider</strong></td>
          ${items.map((x) => `<td>${esc(x.provider)}</td>`).join('')}
        </tr>
        <tr>
          <td><strong>Type / State</strong></td>
          ${items.map((x) => `<td>${esc(x.type)} · ${esc(x.state)}</td>`).join('')}
        </tr>
        <tr>
          <td><strong>Study level</strong></td>
          ${items.map((x) => `<td>${esc(x.criteria.levels.join(', '))}</td>`).join('')}
        </tr>
        <tr>
          <td><strong>Category</strong></td>
          ${items.map((x) => `<td>${esc(x.criteria.categories.join(', '))}</td>`).join('')}
        </tr>
        <tr>
          <td><strong>Income limit</strong></td>
          ${items.map((x) => `<td>${x.criteria.maxIncome ? formatINR(x.criteria.maxIncome) : 'No cap listed'}</td>`).join('')}
        </tr>
        <tr>
          <td><strong>Min marks</strong></td>
          ${items.map((x) => `<td>${x.criteria.minMarks ? x.criteria.minMarks + '%' : 'None'}</td>`).join('')}
        </tr>
        <tr>
          <td><strong>Your status</strong></td>
          ${items.map((x) => {
            const ev = state.eligibilityMap.get(x.id);
            return `<td>${ev ? `<span class="status-pill ${ev.eligible ? 'pill-eligible' : 'pill-not-eligible'}">${ev.eligible ? '✓ Eligible' : '✕ Not Eligible'}</span>` : 'Not checked'}</td>`;
          }).join('')}
        </tr>
        <tr>
          <td><strong>Official link</strong></td>
          ${items.map((x) => `<td><a class="textbtn official-link" href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">Open ↗</a></td>`).join('')}
        </tr>
      </table>
    </div>
    <div class="form-actions">
      <button class="btn btn-outline pop-click" id="clearCompareBtn" type="button">Clear comparison</button>
    </div>
  `);
  document.getElementById('clearCompareBtn').onclick = () => {
    state.compare.clear();
    renderTable();
    closeModal();
  };
}

function openAuthModal(defaultMode = 'login') {
  let mode = defaultMode;
  const draft = readEligibilityFormData();
  const hasDraft = Object.values(draft).some((v) => v && v !== 'Other' && v !== 'No');

  openModal(`
    <h2 id="modalTitle">Student account</h2>
    <p style="color:var(--muted);margin-top:0">Create a free profile once to permanently save your age, caste/category, income, marks, saved scholarships, and tracked applications.</p>

    <div class="auth-tabs">
      <button class="btn ${mode === 'login' ? 'btn-primary' : 'btn-outline'} pop-click" id="loginTab" type="button">Sign in</button>
      <button class="btn ${mode === 'register' ? 'btn-primary' : 'btn-outline'} pop-click" id="registerTab" type="button">Create account</button>
    </div>

    <form id="authForm">
      <div class="formgrid">
        <label class="field-group span2" id="authNameWrap" style="display:${mode === 'register' ? 'flex' : 'none'}">
          <span>Full name *</span>
          <input type="text" name="name" placeholder="Enter your full name" autocomplete="name">
        </label>
        <label class="field-group">
          <span>Email address *</span>
          <input type="email" name="email" placeholder="student@example.com" required autocomplete="email">
        </label>
        <label class="field-group">
          <span>Password (min 8 chars) *</span>
          <input type="password" name="password" minlength="8" placeholder="Enter password" required autocomplete="${mode === 'register' ? 'new-password' : 'current-password'}">
        </label>
      </div>
      ${hasDraft ? `<p style="font-size:12.5px;color:var(--eligible);margin:12px 0 0">✓ Your currently entered eligibility details will automatically be saved to your profile when you sign up.</p>` : ''}
      <p class="auth-msg" id="authMessage"></p>
      <div class="form-actions">
        <button class="btn btn-primary glow-btn pop-click" id="authSubmit" type="submit">${mode === 'register' ? 'Create account & save' : 'Sign in'}</button>
      </div>
    </form>
  `);

  const loginTab = document.getElementById('loginTab');
  const registerTab = document.getElementById('registerTab');
  const nameWrap = document.getElementById('authNameWrap');
  const submitBtn = document.getElementById('authSubmit');
  const form = document.getElementById('authForm');
  const msg = document.getElementById('authMessage');

  function setMode(m) {
    mode = m;
    loginTab.className = `btn ${m === 'login' ? 'btn-primary' : 'btn-outline'} pop-click`;
    registerTab.className = `btn ${m === 'register' ? 'btn-primary' : 'btn-outline'} pop-click`;
    nameWrap.style.display = m === 'register' ? 'flex' : 'none';
    submitBtn.textContent = m === 'register' ? 'Create account & save' : 'Sign in';
    form.elements.password.autocomplete = m === 'register' ? 'new-password' : 'current-password';
    msg.textContent = '';
  }

  loginTab.onclick = () => setMode('login');
  registerTab.onclick = () => setMode('register');

  form.onsubmit = async (e) => {
    e.preventDefault();
    msg.textContent = '';
    const fd = new FormData(form);
    const payload = {
      email: String(fd.get('email') || '').trim(),
      password: String(fd.get('password') || '')
    };
    if (mode === 'register') {
      payload.name = String(fd.get('name') || '').trim();
      const currentDraft = readEligibilityFormData();
      if (Object.values(currentDraft).some((v) => v && v !== 'Other' && v !== 'No')) {
        payload.profile = currentDraft;
      }
    }

    submitBtn.disabled = true;
    try {
      await api('/api/auth/' + (mode === 'register' ? 'register' : 'login'), {
        method: 'POST',
        body: JSON.stringify(payload)
      });
      await loadAccount();
      closeModal();
      toast(mode === 'register' ? 'Account created and profile saved!' : 'Welcome back! Profile loaded.', 'success');

      // Re-run eligibility check cleanly if profile is complete
      const activeProfile = state.profile || {};
      if (hasCompleteDraft(activeProfile)) {
        runEligibilityCheck(activeProfile, { scrollToResult: false });
      }
    } catch (err) {
      msg.textContent = err.message;
    } finally {
      submitBtn.disabled = false;
    }
  };
}

// -------------------- Account & Profile Section --------------------
function updateProfileSyncBadge() {
  const badge = document.getElementById('profileSyncBadge');
  const authBtn = document.getElementById('authButton');
  if (state.user) {
    const first = (state.user.name || 'Student').split(' ')[0];
    authBtn.textContent = `👤 ${first}`;
    badge.textContent = `✓ Synced to ${state.user.email}`;
    badge.classList.add('synced');
  } else {
    authBtn.textContent = 'Sign in';
    badge.textContent = 'Guest mode · sign in to save permanently';
    badge.classList.remove('synced');
  }
}

function renderProfileSection() {
  const container = document.getElementById('profileSectionBody');
  if (!state.user) {
    container.innerHTML = `
      <div class="panel guest-profile-card glow-card">
        <div>
          <h3>Save your student profile once</h3>
          <p class="panel-sub">Create a free ScholarBridge account so you never have to re-enter your details every time you check scholarships.</p>
          <ul class="guest-bullets">
            <li><span class="check-dot">✓</span> Automatically saves your <strong>age, caste/category, annual income, marks, state, district, course &amp; level</strong></li>
            <li><span class="check-dot">✓</span> Keeps your <strong>Saved Scholarships</strong> synced across refreshes</li>
            <li><span class="check-dot">✓</span> Tracks every scholarship you plan to apply for with live status updates</li>
          </ul>
          <div class="form-actions">
            <button class="btn btn-primary glow-btn pop-click" id="profileSignupBtn" type="button">Create free profile</button>
            <button class="btn btn-outline pop-click" id="profileLoginBtn" type="button">Sign in</button>
          </div>
        </div>
        <div class="quick-tips" style="margin:0">
          <h4>Zero sensitive IDs required</h4>
          <p style="margin:0;color:#4f4632;font-size:13.5px">We never ask for Aadhaar numbers, bank details, or document uploads. Only your broad scholarship profile details are saved securely in your account.</p>
        </div>
      </div>
    `;
    document.getElementById('profileSignupBtn').onclick = () => openAuthModal('register');
    document.getElementById('profileLoginBtn').onclick = () => openAuthModal('login');
    return;
  }

  const p = state.profile || {};
  const initials = (state.user.name || 'S').split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
  const savedItems = [...state.saved].map((id) => state.scholarships.find((x) => x.id === id)).filter(Boolean);

  container.innerHTML = `
    <div class="profile-grid">
      <div class="panel panel-elevated">
        <div class="profile-summary-banner">
          <div class="profile-id">
            <div class="profile-avatar">${esc(initials)}</div>
            <div>
              <h3>${esc(state.user.name)}</h3>
              <span>${esc(state.user.email)}</span>
            </div>
          </div>
          <button class="btn btn-ghost-light btn-sm pop-click" id="logoutBtn" type="button">Sign out</button>
        </div>

        <div class="chip-row">
          <span class="info-chip">Age: ${p.age ?? 'Not set'}</span>
          <span class="info-chip">Category: ${esc(p.category || 'Not set')}</span>
          <span class="info-chip">Income: ${p.income !== '' && p.income !== undefined ? formatINR(p.income) : 'Not set'}</span>
          <span class="info-chip">Marks: ${p.marks !== null && p.marks !== undefined ? p.marks + '%' : 'Not set'}</span>
          <span class="info-chip">State: ${esc(p.state || 'Not set')}</span>
          <span class="info-chip">Level: ${esc(p.level || 'Not set')}</span>
        </div>

        <form id="savedProfileForm">
          <div class="formgrid">
            <label class="field-group span2">
              <span>Full name</span>
              <input type="text" name="name" value="${esc(state.user.name)}" required>
            </label>
            <label class="field-group">
              <span>State / Domicile</span>
              <select name="state">
                <option value="">Select state</option>
                ${['Karnataka', 'Maharashtra', 'Tamil Nadu', 'Andhra Pradesh', 'Kerala', 'Telangana', 'Gujarat', 'Rajasthan', 'Uttar Pradesh', 'Madhya Pradesh', 'West Bengal', 'Delhi', 'Punjab', 'Bihar', 'Odisha', 'Assam / North East', 'Other']
                  .map((s) => `<option ${p.state === s ? 'selected' : ''}>${esc(s)}</option>`).join('')}
              </select>
            </label>
            <label class="field-group">
              <span>District</span>
              <input type="text" name="district" value="${esc(p.district || '')}" placeholder="District">
            </label>
            <label class="field-group">
              <span>Study level</span>
              <select name="level">
                <option value="">Select level</option>
                ${['School', 'Undergraduate', 'Postgraduate', 'Research']
                  .map((l) => `<option ${p.level === l ? 'selected' : ''}>${esc(l)}</option>`).join('')}
              </select>
            </label>
            <label class="field-group">
              <span>Category / Caste</span>
              <select name="category">
                <option value="">Select category</option>
                ${['SC', 'ST', 'OBC', 'Minority', 'General / EWS']
                  .map((c) => `<option ${p.category === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}
              </select>
            </label>
            <label class="field-group">
              <span>Age (years)</span>
              <input type="number" name="age" min="5" max="80" step="1" value="${p.age ?? ''}" placeholder="e.g. 19">
            </label>
            <label class="field-group">
              <span>Annual family income (₹)</span>
              <input type="number" name="income" min="0" step="1000" value="${esc(p.income ?? '')}" placeholder="e.g. 180000">
            </label>
            <label class="field-group">
              <span>Marks / percentage (%)</span>
              <input type="number" name="marks" min="0" max="100" step="0.1" value="${p.marks ?? ''}" placeholder="e.g. 82.5">
            </label>
            <label class="field-group">
              <span>Gender</span>
              <select name="gender">
                <option value="Other" ${p.gender === 'Other' ? 'selected' : ''}>Prefer not to say / Other</option>
                <option value="Female" ${p.gender === 'Female' ? 'selected' : ''}>Female</option>
                <option value="Male" ${p.gender === 'Male' ? 'selected' : ''}>Male</option>
              </select>
            </label>
            <label class="field-group">
              <span>Course / stream</span>
              <input type="text" name="course" value="${esc(p.course || '')}" placeholder="e.g. B.E., B.Sc, Arts">
            </label>
            <label class="field-group">
              <span>Benchmark disability (40%+)?</span>
              <select name="disability">
                <option value="No" ${p.disability !== 'Yes' ? 'selected' : ''}>No</option>
                <option value="Yes" ${p.disability === 'Yes' ? 'selected' : ''}>Yes</option>
              </select>
            </label>
          </div>
          <div class="form-actions">
            <button class="btn btn-primary glow-btn pop-click" type="submit">Save Profile Changes</button>
            <button class="btn btn-outline pop-click" id="recheckFromProfileBtn" type="button">Check Eligibility Now →</button>
          </div>
        </form>
      </div>

      <div class="panel">
        <h3>Tracked Applications (${state.applications.length})</h3>
        <p class="panel-sub">Set each official closing date to get countdown alerts and one-click Google Calendar reminders.</p>
        ${state.applications.length ? `
          <ul class="tracker-list">
            ${state.applications.map((a) => {
              const s = state.scholarships.find((x) => x.id === a.id);
              const dInfo = getDeadlineInfo(a.deadline);
              const calUrl = s && a.deadline ? buildGoogleCalendarUrl(s, a.deadline) : '';
              return `
                <li class="tracker-item">
                  <div class="tracker-top">
                    <strong style="color:var(--navy);font-size:14px">${esc(s ? s.name : 'Scholarship #' + a.id)}</strong>
                    ${s ? `<a class="textbtn official-link" href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">Official ↗</a>` : ''}
                  </div>
                  <div class="tracker-controls">
                    <select class="app-status-select" data-id="${a.id}" aria-label="Application status">
                      ${APP_STATUS_OPTIONS.map((opt) => `<option ${a.status === opt ? 'selected' : ''}>${esc(opt)}</option>`).join('')}
                    </select>
                    <button class="btn btn-danger-outline btn-sm pop-click remove-app-btn" data-id="${a.id}" type="button">Remove</button>
                  </div>
                  <div class="deadline-row">
                    <label class="deadline-label">
                      <span>Deadline:</span>
                      <input type="date" class="app-deadline-input" data-id="${a.id}" value="${esc(a.deadline || '')}" aria-label="Scholarship deadline date">
                    </label>
                    ${dInfo ? `<span class="deadline-pill ${dInfo.level}">${esc(dInfo.label)}</span>` : ''}
                    ${calUrl ? `<a class="cal-link pop-click" href="${esc(calUrl)}" target="_blank" rel="noopener noreferrer">📅 Add to Calendar</a>` : ''}
                  </div>
                </li>
              `;
            }).join('')}
          </ul>
        ` : '<div class="empty" style="padding:18px 8px">No applications tracked yet. Click <strong>Track</strong> beside any scholarship to start.</div>'}

        <h3 style="margin-top:26px">Saved Scholarships (${savedItems.length})</h3>
        ${savedItems.length ? `
          <ul class="tracker-list">
            ${savedItems.map((s) => `
              <li class="tracker-item">
                <div class="tracker-top">
                  <div>
                    <strong style="color:var(--navy);font-size:13.5px">${esc(s.name)}</strong><br>
                    <span style="font-size:12px;color:var(--muted)">${esc(s.provider)}</span>
                  </div>
                  <div style="display:flex;gap:6px;flex-wrap:wrap">
                    <a class="textbtn official-link" href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">Apply ↗</a>
                    <button class="textbtn unsave-btn" data-id="${s.id}" type="button">Remove</button>
                  </div>
                </div>
              </li>
            `).join('')}
          </ul>
        ` : '<div class="empty" style="padding:18px 8px">No saved scholarships yet. Click <strong>☆ Save</strong> on any listing.</div>'}
      </div>
    </div>
  `;

  document.getElementById('logoutBtn').onclick = async () => {
    try { await api('/api/auth/logout', { method: 'POST' }); } catch {}
    state.session = null;
    state.user = null;
    state.profile = null;
    state.saved.clear();
    state.applications = [];
    state.savedOnly = false;
    document.getElementById('savedOnlyToggle').classList.remove('active-toggle');
    saveJson(STORAGE_KEYS.session, null);
    updateProfileSyncBadge();
    renderDeadlineBanner();
    renderProfileSection();
    renderTable();
    if (state.eligibilityOutcome) renderEligibilityResults();
    toast('Signed out cleanly.', 'info');
  };

  document.getElementById('savedProfileForm').onsubmit = async (e) => {
    e.preventDefault();
    const payload = Object.fromEntries(new FormData(e.target));
    payload.language = document.getElementById('language').value;
    try {
      const data = await api('/api/profile', {
        method: 'PUT',
        body: JSON.stringify(payload)
      });
      state.user = data.user;
      state.profile = data.profile;
      prefillEligibilityForm(data.profile);
      updateProfileSyncBadge();
      renderProfileSection();
      toast('All profile details saved!', 'success');
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  document.getElementById('recheckFromProfileBtn').onclick = () => {
    prefillEligibilityForm(state.profile);
    document.getElementById('checker').scrollIntoView({ behavior: 'smooth' });
    if (hasCompleteDraft(state.profile)) {
      runEligibilityCheck(state.profile);
    } else {
      toast('Please complete State, Level, Category, Age, Income, and Marks.', 'info');
    }
  };

  container.querySelectorAll('.app-status-select').forEach((sel) => {
    sel.onchange = () => updateApplicationStatus(Number(sel.dataset.id), sel.value);
  });
  container.querySelectorAll('.app-deadline-input').forEach((inp) => {
    inp.onchange = () => updateApplicationDeadline(Number(inp.dataset.id), inp.value);
  });
  container.querySelectorAll('.remove-app-btn').forEach((btn) => {
    btn.onclick = () => removeApplication(Number(btn.dataset.id));
  });
  container.querySelectorAll('.unsave-btn').forEach((btn) => {
    btn.onclick = () => toggleSave(Number(btn.dataset.id));
  });
}

async function loadAccount() {
  if (!state.session?.access_token) {
    state.user = null;
    updateProfileSyncBadge();
    renderProfileSection();
    return null;
  }
  try {
    const data = await api('/api/me');
    state.user = data.user;
    state.profile = data.profile;
    state.saved = new Set(data.saved || []);
    state.applications = data.applications || [];

    if (data.profile?.language && TRANSLATIONS[data.profile.language]) {
      document.getElementById('language').value = data.profile.language;
      applyLanguage(data.profile.language);
    }

    prefillEligibilityForm(data.profile);
    updateProfileSyncBadge();
    renderDeadlineBanner();
    renderProfileSection();
    renderTable();
    return data;
  } catch {
    state.user = null;
    state.session = null;
    saveJson(STORAGE_KEYS.session, null);
    updateProfileSyncBadge();
    renderProfileSection();
    return null;
  }
}

// -------------------- Checklist & Voice Guide --------------------
function initChecklist() {
  const savedChecks = loadJson(STORAGE_KEYS.checklist) || {};
  const checkboxes = [...document.querySelectorAll('#checklist input[type="checkbox"]')];

  function updateProgress() {
    const done = checkboxes.filter((cb) => cb.checked).length;
    const pct = Math.round((done / checkboxes.length) * 100);
    document.getElementById('checklistBar').style.width = pct + '%';
    document.getElementById('checklistCount').textContent = `${done} of ${checkboxes.length} completed`;
  }

  for (const cb of checkboxes) {
    cb.checked = Boolean(savedChecks[cb.dataset.ck]);
    cb.onchange = () => {
      savedChecks[cb.dataset.ck] = cb.checked;
      saveJson(STORAGE_KEYS.checklist, savedChecks);
      updateProgress();
    };
  }
  updateProgress();

  const speakBtn = document.getElementById('speakBtn');
  let speaking = false;
  speakBtn.onclick = () => {
    if (!('speechSynthesis' in window)) {
      toast('Audio reading is not supported in this browser.', 'error');
      return;
    }
    if (speaking) {
      speechSynthesis.cancel();
      speaking = false;
      speakBtn.textContent = '▶ Listen to checklist';
      return;
    }
    const text = 'ScholarBridge application readiness checklist. Step 1: Open the official portal and check the latest eligibility notice. Step 2: Confirm your age, caste or category, income, and marks are accurate. Step 3: Save your target scholarships and their official application links. Step 4: Note the submission deadline and renewal schedule.';
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = document.documentElement.lang === 'en' ? 'en-IN' : document.documentElement.lang;
    utter.onend = () => { speaking = false; speakBtn.textContent = '▶ Listen to checklist'; };
    utter.onerror = () => { speaking = false; speakBtn.textContent = '▶ Listen to checklist'; };
    speechSynthesis.cancel();
    speaking = true;
    speakBtn.textContent = '■ Stop listening';
    speechSynthesis.speak(utter);
  };
}

// -------------------- Wire Events --------------------
function bindEvents() {
  // Mobile nav
  const menuBtn = document.getElementById('menuToggle');
  const nav = document.getElementById('mainNav');
  menuBtn.onclick = () => {
    const open = nav.classList.toggle('open');
    menuBtn.setAttribute('aria-expanded', String(open));
  };
  nav.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => {
    nav.classList.remove('open');
    menuBtn.setAttribute('aria-expanded', 'false');
  }));

  // Language switcher
  document.getElementById('language').onchange = (e) => {
    const lang = e.target.value;
    applyLanguage(lang);
    if (state.user) {
      api('/api/profile', {
        method: 'PUT',
        body: JSON.stringify({ language: lang })
      }).catch(() => {});
    }
  };

  // Auth button in header
  document.getElementById('authButton').onclick = () => {
    if (state.user) {
      document.getElementById('profile').scrollIntoView({ behavior: 'smooth' });
    } else {
      openAuthModal('login');
    }
  };

  // Hero search
  document.getElementById('heroSearch').onsubmit = (e) => {
    e.preventDefault();
    document.getElementById('query').value = document.getElementById('heroQuery').value;
    renderTable();
    document.getElementById('explore').scrollIntoView({ behavior: 'smooth' });
  };

  // Category tiles
  document.querySelectorAll('.category').forEach((tile) => {
    tile.onclick = () => {
      const cat = tile.dataset.cat;
      document.getElementById('typeFilter').value = ['Central', 'State', 'Private'].includes(cat) ? cat : '';
      document.getElementById('levelFilter').value = cat === 'Merit' ? 'Undergraduate' : '';
      document.getElementById('stateFilter').value = '';
      document.getElementById('eligFilter').value = '';
      renderTable();
      document.getElementById('explore').scrollIntoView({ behavior: 'smooth' });
    };
  });

  // Browse all button
  document.getElementById('browseListings').onclick = () => {
    document.getElementById('explore').scrollIntoView({ behavior: 'smooth' });
  };

  // Eligibility form submit & reset
  document.getElementById('eligibilityForm').onsubmit = (e) => {
    e.preventDefault();
    runEligibilityCheck(readEligibilityFormData());
  };
  document.getElementById('clearEligBtn').onclick = () => {
    document.getElementById('eligibilityForm').reset();
    clearFormErrors();
    state.eligibilityOutcome = null;
    state.eligibilityMap.clear();
    document.getElementById('statEligible').textContent = '—';
    saveJson(STORAGE_KEYS.draft, null);
    renderEligibilityResults();
    renderTable();
    toast('Form cleared.', 'info');
  };

  // Explorer filters
  ['query', 'typeFilter', 'levelFilter', 'stateFilter', 'eligFilter'].forEach((id) => {
    document.getElementById(id).addEventListener('input', renderTable);
  });
  document.getElementById('resetFiltersBtn').onclick = () => {
    ['query', 'typeFilter', 'levelFilter', 'stateFilter', 'eligFilter'].forEach((id) => {
      document.getElementById(id).value = '';
    });
    state.savedOnly = false;
    document.getElementById('savedOnlyToggle').classList.remove('active-toggle');
    renderTable();
  };
  document.getElementById('savedOnlyToggle').onclick = (e) => {
    state.savedOnly = !state.savedOnly;
    e.currentTarget.classList.toggle('active-toggle', state.savedOnly);
    renderTable();
  };
  document.getElementById('compareOpen').onclick = openCompareModal;

  // Delegated clicks inside table and eligibility results
  document.getElementById('scholarshipRows').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-id]');
    if (!btn) return;
    const id = Number(btn.dataset.id);
    if (btn.classList.contains('save-btn')) toggleSave(id);
    else if (btn.classList.contains('cmp-btn')) toggleCompare(id);
    else if (btn.classList.contains('track-btn')) trackScheme(id);
    else if (btn.classList.contains('details-btn')) openDetailsModal(id);
  });

  document.getElementById('eligibilityResult').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-id]');
    if (!btn) return;
    const id = Number(btn.dataset.id);
    if (btn.classList.contains('save-btn')) toggleSave(id);
    else if (btn.classList.contains('track-btn')) trackScheme(id);
    else if (btn.classList.contains('details-btn')) openDetailsModal(id);
  });

  // Modal closing
  document.getElementById('closeModal').onclick = closeModal;
  modal.addEventListener('click', (e) => {
    if (e.target === modal) closeModal();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && modal.classList.contains('open')) closeModal();
  });
}

// -------------------- Boot --------------------
async function init() {
  initScrollEffects();
  initChecklist();
  bindEvents();

  const savedLang = loadJson(STORAGE_KEYS.language);
  if (savedLang && TRANSLATIONS[savedLang]) {
    document.getElementById('language').value = savedLang;
    applyLanguage(savedLang);
  }

  await loadScholarships();

  // Restore saved draft for guests or load account for signed-in users
  const acct = await loadAccount();
  if (!acct) {
    const draft = loadJson(STORAGE_KEYS.draft);
    if (draft) prefillEligibilityForm(draft);
  } else if (hasCompleteDraft(acct.profile)) {
    // Automatically show fresh eligibility results for returning students!
    runEligibilityCheck(acct.profile, { scrollToResult: false });
  }
}

init();

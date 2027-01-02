# ScholarBridge v2 — Full-Stack Scholarship Portal

**Live Website:** [https://scholarbridge-mdef.onrender.com](https://scholarbridge-mdef.onrender.com)

ScholarBridge is a complete full-stack web application (Node.js + Express + SQLite + modern animated HTML/CSS/JS frontend) that helps students across India:

- **Discover 51 scholarships** with every official apply link preserved verbatim and opening cleanly in a new tab.
- **Check eligibility automatically** via the backend (`POST /api/eligibility/check`) and see:
  - Clear status: **Eligible**, **Not Eligible**, or **Error**
  - Exact **count** of eligible scholarships (with animated progress ring & filter tabs)
  - **Why** each scholarship matched or did not match (rule-by-rule check badges)
  - **How to apply** step-by-step instructions tailored to each official portal (NSP, Karnataka SSP, MahaDBT, Tamil Nadu Portal, AICTE, UGC, INSPIRE, and private foundations)
- **Create & save a student profile once** — automatically stores **name, age, caste/category, annual family income, marks %, state, district, study level, course, gender, disability status, and preferred language** in SQLite.
- **Save & compare scholarships** (up to 3 side by side) and **track applications** with live status updates.
- **No document upload or verification** — completely removed from both frontend and backend for privacy and simplicity.

## Project Structure

```
scholarbridge-fullstack/
├── server.js               # Express API server & SQLite database
├── server/
│   ├── scholarships.js     # 51 scholarships, exact official URLs, rules & apply guides
│   └── eligibility.js      # Validation & rule evaluation engine
├── public/
│   ├── index.html          # Semantic HTML interface + SEO metadata
│   ├── styles.css          # Refined styling + glow/pop/hover animations
│   ├── app.js              # Interactive frontend logic & API integration
│   ├── robots.txt          # Search engine crawl rules
│   ├── sitemap.xml         # Sitemap for Google Search Console
│   └── google76b75e9e76e2dd41.html # Google Search Console verification file
├── data/                   # SQLite database (auto-created at runtime)
├── Dockerfile              # Container deployment config
├── render.yaml             # One-click Render deployment blueprint
└── package.json
```

## Run Locally

1. Open the `scholarbridge-fullstack` folder in a terminal.
2. Copy `.env.example` to `.env` and set two random 32+ character strings for `JWT_SECRET` and `JWT_REFRESH_SECRET` (already done if `.env` exists).
3. Install dependencies and start the server:

```bash
npm install
npm start
```

4. Open **http://localhost:3000** in your browser. (Do not open `index.html` directly — start the server first.)

## API Endpoints

- `GET /api/health` — Health check
- `GET /api/scholarships` — All 51 scholarships with rules, apply steps & official URLs
- `GET /api/scholarships/:id` — Single scholarship details
- `POST /api/eligibility/check` — Evaluates all 51 schemes & auto-saves student profile when signed in
- `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/refresh`, `POST /api/auth/logout`
- `GET /api/me`, `PUT /api/profile`, `PUT /api/saved`
- `POST /api/applications`, `PATCH /api/applications/:id`, `DELETE /api/applications/:id`

## Deploy Online (Render / Docker)

### Option 1: Render (easiest free/starter deploy)
1. Push this folder to a GitHub repository (`.env` and `data/` are already in `.gitignore`).
2. Go to Render → **New → Blueprint** and select your repo.
3. Render automatically reads `render.yaml`, generates `JWT_SECRET` and `JWT_REFRESH_SECRET`, runs `npm install` and `npm start`, and gives you a live HTTPS URL.
   *(Note: For persistent accounts across free-tier restarts on Render, attach a Render Disk at `/opt/render/project/src/data` or switch to a managed database later.)*

### Option 2: Docker
```bash
docker build -t scholarbridge .
docker run -p 3000:3000 -e JWT_SECRET="<32+ char secret>" -e JWT_REFRESH_SECRET="<different 32+ char secret>" -v "$(pwd)/data:/app/data" scholarbridge
```

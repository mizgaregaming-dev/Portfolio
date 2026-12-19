# Nimish Bagwale: portfolio (v7)

React + Vite + GSAP + Three.js + Lenis.

## Run
    npm i
    npm run dev       # http://localhost:5173
    npm run build     # output in dist/

## Edit content
All copy, projects, certificates, skills and links live in `src/content/site.json`.
Images: `public/img`, certificates: `public/certs`, resume: `public/resumes`.
The intro replays once per browser session (clear sessionStorage to see it again).

## Env (optional, see .env.example)
- `VITE_CONTACT_ENDPOINT`: POST target for the contact form `{name,email,subject,message}` expecting `{status:"success"}`. If unreachable, the form opens the visitor's mail app instead.
- `VITE_API_URL`: phase 2. When set, content is fetched from `/api/content`, with the baked JSON as fallback.

## Backend and editor
See `DEPLOY.md` (FastAPI + Postgres, editor at `/admin`).

## Deploy (Vercel)
Import the repo, framework preset Vite, build `npm run build`, output `dist`.
Never commit real passwords. Keep secrets only in the host's environment variables.

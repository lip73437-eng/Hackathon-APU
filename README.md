# atox-hackathon-app

Starter Next.js (App Router + TypeScript + Tailwind CSS) + `@google/genai` + `zod` + `DEMO_MODE` scaffold for **ATOX × TAMAPUSC Malaysia AI Hackathon 2026**.

## 1. Local Setup (Windows PowerShell)

```powershell
# 1. Install dependencies (if not already installed)
npm.cmd install

# 2. Configure local environment variables
# Edit .env.local and paste your real GEMINI_API_KEY, then set DEMO_MODE=false for live calls
```

Run the development server:

```powershell
npm.cmd run dev
```

Open `http://localhost:3000`.

## 2. Environment Variables (`.env.local`)

| Variable | Default | Description |
| :--- | :--- | :--- |
| `GEMINI_API_KEY` | `your_key_here` | Your personal Gemini API key (keep only in `.env.local`, never commit). |
| `GEMINI_MODEL` | `gemini-4-hydrogen` | Model passed to `client.interactions.create`. Can switch to `gemini-3.5-flash-lite` for lower latency/cost. |
| `DEMO_MODE` | `true` (initial) / `false` (live) | When `true`, `/api/analyze` returns matched local snapshots from `data/demo_snapshots.json`. |

## 3. Architecture

- `src/app/page.tsx`: Single-page demo UI with runtime mode badge (`Live Gemini` / `Demo Snapshot`), 2 sample buttons, and structured result cards.
- `src/app/api/analyze/route.ts`: `GET` status probe + `POST /api/analyze` endpoint.
- `src/lib/gemini.ts`: Server-only `@google/genai` Interactions API wrapper with automatic fallback to `data/demo_snapshots.json`.
- `src/lib/rules.ts`: Zod input/output schemas and deterministic post-processing checks.

## 4. ATOX Submission Disclosure Template

- **AI Models & Tools Used**: Google Gemini API (`@google/genai`), Next.js, TypeScript, Tailwind CSS, Zod.
- **Data Sources & Permissions**: Synthetic/public Malaysian test examples in `data/demo_snapshots.json`; zero real PII stored or exposed.
- **Built During Hackathon vs. Prior Work**:
  - Pre-event starter scaffold: empty Next.js + `@google/genai` + `DEMO_MODE` boilerplate.
  - Built during hackathon (5–6 Dec 2026): track-specific prompts, deterministic business rules, UI workflows, and evaluation evidence.

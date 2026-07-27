# LUNA Socratic Code Healing (Built by Shaurya Singh ) 

LUNA is a **teaching stack** for programming courses: a **browser mission** that reviews student code, runs a **Socratic dialogue** (questions and MCQs instead of handing out fixes first), a **machine-learning layer** that remembers **per-student mistake patterns**, and a **VS Code extension** that surfaces personalized warnings in the editor using the same profile.

---

## Table of contents

- [Problem this solves](#problem-this-solves)
- [Architecture](#architecture)
- [Prerequisites](#prerequisites)
- [Quick start](#quick-start)
- [Configuration](#configuration)
- [Running the stack](#running-the-stack)
- [Using the application](#using-the-application)
- [VS Code extension](#vs-code-extension)
- [API overview](#api-overview)
- [Project layout](#project-layout)
- [Scripts](#scripts)
- [Troubleshooting](#troubleshooting)

---

## Problem this solves

Traditional AI coding tools optimize for **generating or patching code**. LUNA is aimed at **learning**: it identifies bugs and design risks, then **guides the student with questions** so they discover the issue. Completed sessions **feed a per-student model** so repeated patterns show up in **analytics**, **TA escalation**, and **IDE warnings**.

---

## Architecture

Three processes work together:

| Layer | Role | Default port |
|-------|------|----------------|
| **LUNA (Express + Vite + Socket.IO)** | Web UI, mission orchestration, proxies ML routes | **3000** |
| **ML backend (FastAPI + SQLite + scikit-learn)** | Ingest mission data, `/insights`, `/predict` | **8000** |
| **LUNA Predictor (VS Code extension)** | Calls LUNA’s `/api/ml/predict` with the student id | (editor) |

```mermaid
flowchart LR
  Browser[LUNA web app]
  Express[Express server]
  ML[FastAPI ML]
  DB[(SQLite)]
  IDE[VS Code extension]
  Browser --> Express
  Express -->|"ingest / insights / predict proxy"| ML
  ML --> DB
  IDE -->|"predict"| Express
```

**Data flow (high level)**

1. Student enters a **student id** and runs a **mission** (canned demo or live GitHub repo + OpenAI).
2. On **mission complete**, LUNA sends **bugs**, **Q&A history**, and metadata to **`POST /ingest`** on the ML service.
3. The ML service stores **mistakes** and **answers**, retrains a lightweight **TF-IDF** predictor on code snippets, and exposes **aggregated insights**.
4. The extension sends **current file text** + **`luna.userId`** to **`POST /api/ml/predict`**; Express forwards to the ML service.

---

## Prerequisites

- **Node.js** 18+ (for `npm` / `tsx` / Vite)
- **Python** 3.10+ (for the ML backend virtualenv)
- Optional: **OpenAI API key** for live missions (see [Configuration](#configuration))

---

## Quick start

### 1. Clone and install (Node)

```bash
git clone https://github.com/shxuryaaz/luna-socratic-ai.git
cd luna-socratic-ai
npm install
```

### 2. Environment file

```bash
cp .env.example .env
```

Edit `.env` at minimum:

- `OPENAI_API_KEY` — use `demo` for an offline canned mission with no external LLM calls, or a real key for live analysis.
- `ML_BACKEND_URL` — defaults to `http://localhost:8000` if unset.

### 3. ML backend (Python)

```bash
cd ml-backend
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
.venv/bin/uvicorn main:app --reload --port 8000
```

Leave this terminal running. Confirm **`http://127.0.0.1:8000/docs`** loads (FastAPI OpenAPI).

### 4. LUNA web server

From the **repository root** (not `ml-backend`):

```bash
npm run dev
```

Open **`http://localhost:3000`** (or the port set by `PORT` in `.env`).

---

## Configuration

Key variables are documented in [`.env.example`](.env.example). Summary:

| Variable | Purpose |
|----------|---------|
| `PORT` | HTTP port for LUNA (default **3000**) |
| `ML_BACKEND_URL` | Base URL for the FastAPI service (default **http://localhost:8000**) |
| `OPENAI_API_KEY` | Set to **`demo`** for canned flow; use a real key for live Speck/Nova analysis |
| `LUNA_CANNED_MISSION`, `LUNA_LIVE_OPENAI` | Control canned vs live mission behavior (see `.env.example`) |
| `GITHUB_TOKEN` | Optional, for higher GitHub API limits when ingesting repos |
| `VITE_DEEPGRAM_API_KEY` | Optional, for text-to-speech in the UI |

**Security:** Never commit `.env`. Only [`.env.example`](.env.example) is tracked.

---

## Running the stack

You need **two terminals** in development:

1. **Terminal A — ML:** `cd ml-backend && .venv/bin/uvicorn main:app --reload --port 8000`
2. **Terminal B — LUNA:** `npm run dev`

If the ML process is down, dashboards that call `/api/ml/*` will show an error until FastAPI is reachable.

---

## Using the application

### Hash routes (SPA)

The React app uses the URL hash for views:

| Hash | View |
|------|------|
| *(empty)* | Landing / mission flow |
| `#ml` | ML Insights dashboard |
| `#ta` | TA dashboard (escalations from live insights) |
| `#map` | Session map (if enabled in your build) |

### Student id

Enter a **student name** on the landing page. That string is sent to the server as **`student_id`** and stored with ingested data. Set the VS Code extension’s **`luna.userId`** to the **same** value so predictions match the web mission history.

### TA escalation (ML)

The ML service builds **escalation** rows when a student has **repeated mistakes in a category** and there is **evidence from wrong MCQ answers** in that category. The TA dashboard reads **`GET /api/ml/insights`** and maps `escalations` to the UI.

---

## VS Code extension

The packaged extension is **`vscode-extension/dist/luna-predictor.vsix`** (tracked so judges can install without building).

**Install**

1. With LUNA and ML running, open **`http://localhost:3000/#ml`** and use **Download VS Code extension**, or request **`GET /api/download/extension`**.
2. In VS Code or Cursor: **Extensions: Install from VSIX…** and select the `.vsix` file.

**Settings**

| Setting | Default | Description |
|---------|---------|-------------|
| `luna.backendUrl` | `http://localhost:3000` | LUNA Express base URL (no trailing slash) |
| `luna.userId` | `demo` | Must match the web session student id for personalized warnings |

Extended documentation: [`vscode-extension/README.md`](vscode-extension/README.md).

**Build the VSIX locally**

```bash
cd vscode-extension
npm install
npm run compile
npm run package
# outputs luna-predictor-0.x.x.vsix; copy to dist/luna-predictor.vsix if you serve via LUNA
```

---

## API overview

LUNA (Express) exposes routes including:

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/api/ml/insights` | Proxies to FastAPI `GET /insights` — dashboard aggregates |
| `POST` | `/api/ml/predict` | Proxies to FastAPI `POST /predict` — IDE and demos |
| `GET` | `/api/download/extension` | Serves the packaged `.vsix` |

FastAPI (ML) exposes `POST /ingest`, `GET /insights`, `POST /predict`, and `GET /insights/{uid}` — see **`http://localhost:8000/docs`** when the ML server is running.

---

## Project layout

```
.
├── server.ts              # Express + Vite middleware + Socket.IO + ML proxy
├── src/                   # React front end (App, dashboards, mission UI)
├── server/                # Repo zip ingest helpers (e.g. GitHub)
├── ml-backend/            # FastAPI app, SQLite DB, TF-IDF predictor
├── vscode-extension/      # LUNA Predictor VS Code extension
├── public/
└── package.json
```

---

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Run `tsx server.ts` — dev server + API |
| `npm run build` | Vite production build |
| `npm run preview` | Preview production build |
| `npm run lint` | Typecheck (`tsc --noEmit`) |

---

## Troubleshooting

| Issue | What to check |
|-------|----------------|
| ML dashboards show “backend unreachable” | Is **uvicorn** running on **8000**? Is **`ML_BACKEND_URL`** correct in `.env`? |
| Extension status **Offline** | **`luna.backendUrl`** must point at running LUNA; ML must be up for predictions |
| No squiggles in the editor | File must be **Python / JS / TS**; pause typing for debounce; try **`luna.userId`** `demo` |
| Canned vs live mission | **`OPENAI_API_KEY=demo`** forces offline behavior; see `.env.example` for live repo missions |

---

## License

The VS Code extension package includes an MIT license under [`vscode-extension/LICENSE`](vscode-extension/LICENSE). Refer to that file for extension-specific terms.

---

## Acknowledgments

Built as a **Socratic code review tutor** with **per-student mistake tracking**, **TA-style escalation**, and an **in-editor predictor** tied to the same backend.

Repository: [github.com/shxuryaaz/luna-socratic-ai](https://github.com/shxuryaaz/luna-socratic-ai)

# LUNA Predictor

**Personalized, real-time code warnings** powered by the **LUNA** teaching stack (browser mission + ML backend). As you type, LUNA compares your code against *your* historical mistake patterns (null-safety, off-by-one, types, and more) and surfaces contextual warnings in the editor—before you repeat the same slip.

---

## Why LUNA Predictor?

| Capability | What you get |
|------------|----------------|
| **Adaptive** | Warnings reflect *your* profile, not generic lint noise. |
| **Fast** | Debounced analysis (~1.8s after you stop typing). |
| **Integrated** | Works inside VS Code/Cursor—same workflow as the LUNA web mission. |
| **Transparent** | Diagnostics show likelihood and category; open **Problems** for details. |

---

## Features

- **Live diagnostics** — Yellow squiggles on Python, JavaScript, and TypeScript files when patterns match your risk profile.
- **Status bar** — `LUNA: Clean`, `LUNA: N risks`, or `LUNA: Offline` at a glance.
- **LUNA sidebar** — Activity Bar → **LUNA** → connection status, active warning count, backend URL, user id, one-click settings.
- **Server-backed ML** — Calls your LUNA app at `luna.backendUrl` → `/api/ml/predict` (proxied to the ML service). No API keys in the extension.

---

## Requirements

1. **LUNA web server** running (default `http://localhost:3000`) — the same Express app as the mission UI.
2. **ML backend** running on port **8000** (or whatever `ML_BACKEND_URL` points to on the server), so `/api/ml/predict` succeeds.

If the server or ML process is down, the status bar shows **Offline** and no predictions are shown.

---

## Quick start

1. Install this extension (**Install from VSIX…** if you received a `.vsix` file).
2. Start LUNA: `npm run dev` in the project root (port **3000**).
3. Start the ML API: `cd ml-backend && .venv/bin/uvicorn main:app --reload --port 8000`.
4. Open a `.py`, `.js`, or `.ts` file and pause typing briefly — warnings appear when the backend returns matches.

### Install from the LUNA web app (recommended for demos)

1. With LUNA + ML backend running, open **`http://localhost:3000/#ml`** (or use **ML Insights** on the landing page).
2. Click **Download VS Code Extension** — your browser saves `luna-predictor.vsix`.
3. In VS Code / Cursor: **Command Palette** → **Extensions: Install from VSIX…** → choose the file.
4. Reload the window if prompted, then set `luna.backendUrl` to your LUNA URL (default `http://localhost:3000`).

---

## Settings

Open **Settings** → search **LUNA**, or edit `settings.json`:

| Setting | Default | Description |
|---------|---------|-------------|
| `luna.backendUrl` | `http://localhost:3000` | Base URL of the LUNA Express server (no trailing slash). |
| `luna.userId` | `demo` | Student id sent with predict requests—match the name you use in LUNA sessions. Use `demo` for instant demo data without setup. |

---

## Sidebar & commands

- **Activity Bar → LUNA** — Predictor panel: status, warnings, backend, user, **Configure LUNA…**
- **Refresh** (view title) — Reload panel state from settings.
- **Command Palette** — `LUNA: Open Settings`

---

## Troubleshooting

| Symptom | Fix |
|---------|-----|
| Always **Offline** | Confirm LUNA (3000) and ML backend (8000) are running; check `luna.backendUrl`. |
| No squiggles | Ensure file language is Python/JS/TS; wait for debounce; try `demo` user id. |
| Wrong user profile | Set `luna.userId` to the same id you enter when launching a mission in the web app. |

---

## Privacy & data

Predict requests send **file text** and **user id** to *your* LUNA server only. No third-party analytics are included in this extension.

---

## License

Distributed under the **MIT License**. The full text is included in the `LICENSE` file inside this extension package.

---

<p align="center">
  <strong>LUNA Predictor</strong> · Part of the LUNA Socratic code-healing stack
</p>

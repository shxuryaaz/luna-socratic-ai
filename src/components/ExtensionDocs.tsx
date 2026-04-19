import { useState } from 'react';
import { motion } from 'motion/react';
import { Download, CheckCircle, Settings, Zap, Eye, AlertTriangle, ChevronDown, ChevronUp } from 'lucide-react';

const STEPS = [
  {
    n: '01',
    title: 'Download the .vsix file',
    body: 'Click the download button above to get the latest luna-predictor.vsix package.',
  },
  {
    n: '02',
    title: 'Install in VS Code',
    body: 'Open VS Code → press Cmd+Shift+P (Mac) or Ctrl+Shift+P (Windows/Linux) → type "Install from VSIX" → select the downloaded file.',
    code: 'Extensions: Install from VSIX…',
  },
  {
    n: '03',
    title: 'Start the LUNA server',
    body: 'The extension connects to your running LUNA server. Make sure it is live at localhost:3000 (or your custom port).',
    code: 'npm run dev',
  },
  {
    n: '04',
    title: 'Configure your User ID',
    body: 'Open VS Code settings and set luna.userId to match the name you use when starting LUNA missions. This lets the ML backend load your personal mistake history.',
    code: '"luna.userId": "your-name"',
  },
  {
    n: '05',
    title: 'Open a Python, JS, or TS file',
    body: 'The extension activates automatically on supported files. Inline warnings appear within 1–2 seconds of typing. Look for the LUNA icon in the activity bar (left sidebar).',
  },
];

const FEATURES = [
  {
    icon: <Zap size={18} strokeWidth={1.5} />,
    color: '#f59e0b',
    title: 'Personalised ML Warnings',
    desc: 'Analyses your mistake history from past LUNA missions. If you repeatedly make null-handling or off-by-one errors, those patterns are flagged inline in your code before you even run it.',
  },
  {
    icon: <Eye size={18} strokeWidth={1.5} />,
    color: '#6366f1',
    title: 'Inline Diagnostics',
    desc: 'Warnings appear as VS Code diagnostics — yellow underlines with hover explanations — for Python, JavaScript, and TypeScript files. No separate panel needed.',
  },
  {
    icon: <AlertTriangle size={18} strokeWidth={1.5} />,
    color: '#ef4444',
    title: 'Socratic Explanations',
    desc: "Right-click any LUNA warning → \"LUNA: Explain Warning\" to get a Socratic breakdown of why that pattern is risky — not just what's wrong, but how to reason about it.",
  },
  {
    icon: <Settings size={18} strokeWidth={1.5} />,
    color: '#22c55e',
    title: 'Sidebar Status Panel',
    desc: 'The LUNA icon in the activity bar shows connection status, active warning count, backend URL, and your user ID at a glance. One click to reconfigure.',
  },
];

const CATEGORIES = [
  { id: 'null_handling', label: 'Null Handling', color: '#f59e0b', desc: 'Nested key access without guards — e.g. data["user"]["name"] when "user" may be missing.' },
  { id: 'off_by_one', label: 'Off-by-One', color: '#ef4444', desc: 'Index expressions that can exceed valid bounds — e.g. arr[i+1] inside a loop that runs to len(arr).' },
  { id: 'wrong_type', label: 'Wrong Type', color: '#6366f1', desc: 'Operations mixing incompatible types — e.g. adding a number to a string without an explicit cast.' },
  { id: 'logic_error', label: 'Logic Error', color: '#3b82f6', desc: 'Inverted conditions or broken invariants that produce silent wrong results instead of crashes.' },
  { id: 'missing_import', label: 'Missing Import', color: '#8b5cf6', desc: 'Symbols used without a visible import in scope — caught before runtime.' },
];

type FaqItem = { q: string; a: string };
const FAQS: FaqItem[] = [
  { q: 'Do I need an OpenAI key for the extension?', a: 'No. The extension calls your local LUNA server\'s /api/ml/predict endpoint which uses the ML backend (FastAPI). No OpenAI calls are made by the extension itself.' },
  { q: 'What languages are supported?', a: 'Python, JavaScript, and TypeScript. The extension activates automatically when you open files with these extensions.' },
  { q: 'How does it know my personal mistake patterns?', a: 'Every LUNA mission you complete sends your error history to the ML backend. The extension queries /api/ml/predict with your user ID to fetch your top predicted error categories, then flags matching code patterns inline.' },
  { q: 'Will it slow down my editor?', a: 'No. Predictions are debounced — the extension waits until you stop typing for ~800ms before calling the backend. All network calls are async and non-blocking.' },
  { q: 'What if the LUNA server is not running?', a: 'The extension shows "Status: Offline" in the sidebar panel and suppresses all warnings. It will reconnect automatically next time the server is up and you type in a file.' },
  { q: 'Can I point it to a remote LUNA server?', a: 'Yes. Set "luna.backendUrl" in VS Code settings to any URL, e.g. https://your-luna-server.com. No trailing slash.' },
];

export default function ExtensionDocs() {
  const [openFaq, setOpenFaq] = useState<number | null>(null);

  const goHome = () => { window.location.hash = ''; window.location.reload(); };

  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-100">

      {/* Header */}
      <header className="sticky top-0 z-50 flex h-11 items-center justify-between border-b border-neutral-800/80 bg-neutral-950/95 px-6 backdrop-blur">
        <div className="flex items-center gap-3">
          <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.3em] text-white/30">LUNA</span>
          <span className="h-3 w-px bg-white/10" />
          <span className="text-[13px] font-medium text-white/70">Extension Docs</span>
          <span className="rounded border border-neutral-800 px-1.5 py-0.5 font-mono text-[9px] text-neutral-600">v0.2.0</span>
        </div>
        <div className="flex items-center gap-2">
          <a
            href="/api/download/extension"
            download
            className="inline-flex items-center gap-2 rounded border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 font-mono text-[11px] text-emerald-400 transition-colors hover:border-emerald-500/70 hover:bg-emerald-500/20"
          >
            <Download size={12} strokeWidth={1.5} />
            Download .vsix
          </a>
          <button type="button" onClick={goHome}
            className="rounded border border-neutral-800 px-3 py-1.5 font-mono text-[11px] text-neutral-500 transition-colors hover:border-neutral-600 hover:text-neutral-300">
            ← Back
          </button>
        </div>
      </header>

      <div className="mx-auto max-w-4xl px-6 py-16">

        {/* Hero */}
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="mb-16 text-center">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-neutral-800 px-3 py-1">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            <span className="font-mono text-[10px] uppercase tracking-widest text-neutral-500">VS Code Extension</span>
          </div>
          <h1 className="mb-4 text-5xl font-semibold tracking-tighter text-neutral-50">LUNA Predictor</h1>
          <p className="mx-auto mb-8 max-w-xl text-base text-neutral-400">
            ML-backed inline diagnostics that learn from your LUNA mission history — flagging your personal error patterns before you run a single line.
          </p>
          <a
            href="/api/download/extension"
            download
            className="inline-flex items-center gap-3 rounded border border-neutral-200 bg-neutral-100 px-8 py-3.5 text-sm font-medium text-neutral-950 shadow-[0_0_0_1px_rgba(255,255,255,0.08),0_12px_40px_-12px_rgba(0,0,0,0.65)] transition-colors hover:bg-white"
          >
            <Download size={18} strokeWidth={1.5} />
            Download luna-predictor.vsix
          </a>
          <p className="mt-3 font-mono text-[10px] text-neutral-700">Python · JavaScript · TypeScript · VS Code 1.85+</p>
        </motion.div>

        {/* Features */}
        <motion.section initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="mb-16">
          <h2 className="mb-6 font-mono text-[10px] uppercase tracking-widest text-neutral-600">What it does</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {FEATURES.map((f) => (
              <div key={f.title} className="rounded-lg border border-neutral-800 bg-neutral-900/40 p-5 transition-colors hover:border-neutral-700">
                <div className="mb-3 flex items-center gap-3">
                  <div className="rounded p-1.5" style={{ background: `${f.color}18`, color: f.color }}>{f.icon}</div>
                  <span className="text-sm font-medium text-neutral-200">{f.title}</span>
                </div>
                <p className="text-sm leading-relaxed text-neutral-500">{f.desc}</p>
              </div>
            ))}
          </div>
        </motion.section>

        {/* Installation steps */}
        <motion.section initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }} className="mb-16">
          <h2 className="mb-6 font-mono text-[10px] uppercase tracking-widest text-neutral-600">Installation</h2>
          <div className="flex flex-col gap-0">
            {STEPS.map((step, i) => (
              <div key={step.n} className="relative flex gap-5">
                {/* Connector line */}
                <div className="flex flex-col items-center">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-neutral-800 bg-neutral-900">
                    <span className="font-mono text-[10px] text-neutral-500">{step.n}</span>
                  </div>
                  {i < STEPS.length - 1 && <div className="mt-1 w-px flex-1 bg-neutral-800/60" />}
                </div>
                <div className="pb-8 pt-1">
                  <p className="mb-1.5 text-sm font-medium text-neutral-200">{step.title}</p>
                  <p className="mb-2 text-sm leading-relaxed text-neutral-500">{step.body}</p>
                  {step.code && (
                    <code className="rounded border border-neutral-800 bg-neutral-900 px-3 py-1.5 font-mono text-xs text-emerald-400">
                      {step.code}
                    </code>
                  )}
                </div>
              </div>
            ))}
          </div>
          <div className="flex items-start gap-3 rounded-lg border border-emerald-500/20 bg-emerald-500/[0.05] p-4">
            <CheckCircle size={16} className="mt-0.5 shrink-0 text-emerald-500" strokeWidth={1.5} />
            <p className="text-sm text-neutral-400">
              Once installed, open any Python, JS, or TS file and start coding. Warnings appear automatically within 1–2 seconds — no commands needed.
            </p>
          </div>
        </motion.section>

        {/* Configuration */}
        <motion.section initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="mb-16">
          <h2 className="mb-6 font-mono text-[10px] uppercase tracking-widest text-neutral-600">Configuration</h2>
          <div className="overflow-hidden rounded-lg border border-neutral-800">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-neutral-800 bg-neutral-900/60">
                  <th className="px-5 py-3 font-mono text-[10px] uppercase tracking-wider text-neutral-600">Setting</th>
                  <th className="px-5 py-3 font-mono text-[10px] uppercase tracking-wider text-neutral-600">Default</th>
                  <th className="px-5 py-3 font-mono text-[10px] uppercase tracking-wider text-neutral-600">Description</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-b border-neutral-800/60">
                  <td className="px-5 py-3.5 font-mono text-xs text-emerald-400">luna.backendUrl</td>
                  <td className="px-5 py-3.5 font-mono text-xs text-neutral-500">http://localhost:3000</td>
                  <td className="px-5 py-3.5 text-sm text-neutral-400">Base URL of your LUNA server. No trailing slash.</td>
                </tr>
                <tr>
                  <td className="px-5 py-3.5 font-mono text-xs text-emerald-400">luna.userId</td>
                  <td className="px-5 py-3.5 font-mono text-xs text-neutral-500">demo</td>
                  <td className="px-5 py-3.5 text-sm text-neutral-400">Your student ID — must match the name used in LUNA missions to load your personal error history.</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-xs text-neutral-700">Access via Cmd+Shift+P → "Preferences: Open Settings (UI)" → search "luna"</p>
        </motion.section>

        {/* Warning categories */}
        <motion.section initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.22 }} className="mb-16">
          <h2 className="mb-6 font-mono text-[10px] uppercase tracking-widest text-neutral-600">Warning categories</h2>
          <div className="flex flex-col gap-2">
            {CATEGORIES.map((c) => (
              <div key={c.id} className="flex items-start gap-4 rounded-lg border border-neutral-800 bg-neutral-900/30 px-5 py-4">
                <span className="mt-0.5 shrink-0 rounded px-2 py-0.5 font-mono text-[10px] font-medium" style={{ background: `${c.color}18`, color: c.color }}>{c.label}</span>
                <p className="text-sm leading-relaxed text-neutral-500">{c.desc}</p>
              </div>
            ))}
          </div>
        </motion.section>

        {/* FAQ */}
        <motion.section initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }} className="mb-16">
          <h2 className="mb-6 font-mono text-[10px] uppercase tracking-widest text-neutral-600">FAQ</h2>
          <div className="flex flex-col gap-2">
            {FAQS.map((faq, i) => (
              <div key={i} className="rounded-lg border border-neutral-800 bg-neutral-900/30 overflow-hidden">
                <button
                  type="button"
                  onClick={() => setOpenFaq(openFaq === i ? null : i)}
                  className="flex w-full items-center justify-between px-5 py-4 text-left text-sm font-medium text-neutral-200 transition-colors hover:bg-neutral-800/30"
                >
                  {faq.q}
                  {openFaq === i ? <ChevronUp size={14} className="shrink-0 text-neutral-600" /> : <ChevronDown size={14} className="shrink-0 text-neutral-600" />}
                </button>
                {openFaq === i && (
                  <div className="border-t border-neutral-800/60 px-5 py-4">
                    <p className="text-sm leading-relaxed text-neutral-500">{faq.a}</p>
                  </div>
                )}
              </div>
            ))}
          </div>
        </motion.section>

        {/* Bottom CTA */}
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 }} className="flex flex-col items-center gap-4 border-t border-neutral-800 pt-12 text-center">
          <p className="text-sm text-neutral-500">Ready to install?</p>
          <a
            href="/api/download/extension"
            download
            className="inline-flex items-center gap-3 rounded border border-neutral-200 bg-neutral-100 px-8 py-3.5 text-sm font-medium text-neutral-950 transition-colors hover:bg-white"
          >
            <Download size={18} strokeWidth={1.5} />
            Download luna-predictor.vsix
          </a>
          <button type="button" onClick={goHome} className="font-mono text-[11px] text-neutral-700 transition-colors hover:text-neutral-400">
            ← Back to LUNA
          </button>
        </motion.div>

      </div>
    </div>
  );
}

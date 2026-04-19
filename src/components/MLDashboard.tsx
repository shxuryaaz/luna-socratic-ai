import { useEffect, useMemo, useState } from 'react';

const CATEGORIES = [
  'null_handling',
  'off_by_one',
  'logic_error',
  'wrong_type',
  'syntax',
  'missing_import',
] as const;

const CATEGORY_HEADER_COLORS = [
  'text-sky-400',
  'text-violet-400',
  'text-amber-400',
  'text-fuchsia-400',
  'text-emerald-400',
  'text-cyan-400',
];

const PATTERN_BADGE: Record<string, string> = {
  null_handling: 'bg-violet-500/20 text-violet-300 border-violet-500/40',
  off_by_one: 'bg-sky-500/20 text-sky-300 border-sky-500/40',
  logic_error: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
  wrong_type: 'bg-fuchsia-500/20 text-fuchsia-300 border-fuchsia-500/40',
  syntax: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
  missing_import: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40',
};

const PRED_BARS = ['bg-rose-500', 'bg-orange-500', 'bg-amber-400', 'bg-indigo-500', 'bg-pink-500', 'bg-yellow-500'];

const WEEK_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
const WEEK_BARS = [
  'bg-indigo-500',
  'bg-violet-500',
  'bg-sky-500',
  'bg-cyan-500',
  'bg-emerald-500',
  'bg-amber-500',
  'bg-fuchsia-500',
];

interface InsightsPayload {
  total_sessions: number;
  total_mistakes: number;
  students_tracked: number;
  avg_completion: number;
  categories: { name: string; count: number; pct: number; bar: string }[];
  students: {
    user_id: string;
    sessions: number;
    mistakes: number;
    top_category: string;
    flagged: boolean;
  }[];
  student_ids: string[];
  heatmap: number[][];
  weekly_activity: number[];
  predictions: { category: string; likelihood: number; at_risk_count: number }[];
  knowledge_gaps: Record<string, number>;
  escalations: {
    user_id: string;
    category: string;
    count: number;
    evidence: { question: string; wrong_answer: string };
  }[];
}

/** Heat: cool (blue) → warm (amber) → hot (rose) */
function cellHeatStyle(n: number, max: number): { backgroundColor: string; color: string } {
  if (n <= 0) {
    return { backgroundColor: 'rgba(15, 23, 42, 0.75)', color: '#64748b' };
  }
  const t = Math.min(1, n / max);
  const h = 215 - t * 155;
  const s = 65 + t * 25;
  const l = 22 + t * 38;
  return {
    backgroundColor: `hsl(${h}, ${s}%, ${l}%)`,
    color: l > 45 ? '#0f172a' : '#f8fafc',
  };
}

function RadarChart({ axes }: { axes: { label: string; v: number }[] }) {
  const size = 240;
  const cx = size / 2;
  const cy = size / 2 + 8;
  const r = 78;
  const n = axes.length;
  const points = useMemo(
    () =>
      axes.map((axis, i) => {
        const angle = (-Math.PI / 2 + (2 * Math.PI * i) / n) as number;
        const rr = (r * axis.v) / 100;
        return { x: cx + rr * Math.cos(angle), y: cy + rr * Math.sin(angle), label: axis.label, angle };
      }),
    [axes, cx, cy, n, r]
  );

  const gridLevels = [25, 50, 75, 100];
  const poly = points.map((p) => `${p.x},${p.y}`).join(' ');

  return (
    <svg width={size} height={size + 28} className="mx-auto">
      {gridLevels.map((lv) => (
        <polygon
          key={lv}
          fill="none"
          stroke="#6366f1"
          strokeWidth={0.6}
          opacity={0.25 + lv / 400}
          points={axes
            .map((_, i) => {
              const angle = (-Math.PI / 2 + (2 * Math.PI * i) / n) as number;
              const rr = (r * lv) / 100;
              return `${cx + rr * Math.cos(angle)},${cy + rr * Math.sin(angle)}`;
            })
            .join(' ')}
        />
      ))}
      {axes.map((_, i) => {
        const angle = (-Math.PI / 2 + (2 * Math.PI * i) / n) as number;
        const x2 = cx + r * Math.cos(angle);
        const y2 = cy + r * Math.sin(angle);
        return (
          <line key={i} x1={cx} y1={cy} x2={x2} y2={y2} stroke="#94a3b8" strokeWidth={0.5} opacity={0.35} />
        );
      })}
      <polygon
        fill="rgba(99, 102, 241, 0.35)"
        stroke="#a78bfa"
        strokeWidth={1.5}
        points={poly}
      />
      {points.map((p, i) => (
        <circle key={i} cx={p.x} cy={p.y} r={4} fill="#fbbf24" stroke="#1e293b" strokeWidth={1} />
      ))}
      {points.map((_, i) => {
        const lx = cx + (r + 26) * Math.cos((-Math.PI / 2 + (2 * Math.PI * i) / n) as number);
        const ly = cy + (r + 26) * Math.sin((-Math.PI / 2 + (2 * Math.PI * i) / n) as number);
        return (
          <text
            key={`t-${i}`}
            x={lx}
            y={ly}
            textAnchor="middle"
            dominantBaseline="middle"
            fill="#cbd5e1"
            style={{ fontSize: 8 }}
          >
            {axes[i].label}
          </text>
        );
      })}
    </svg>
  );
}

function Gauge({ score }: { score: number }) {
  const r = 88;
  const cx = 120;
  const cy = 120;
  const start = Math.PI;
  const end = 0;
  const t = score / 100;
  const mid = start + (end - start) * t;
  const describeArc = (a0: number, a1: number) => {
    const x0 = cx + r * Math.cos(a0);
    const y0 = cy + r * Math.sin(a0);
    const x1 = cx + r * Math.cos(a1);
    const y1 = cy + r * Math.sin(a1);
    const large = a0 - a1 > Math.PI ? 1 : 0;
    return `M ${x0} ${y0} A ${r} ${r} 0 ${large} 0 ${x1} ${y1}`;
  };

  return (
    <svg width={240} height={140} className="mx-auto">
      <defs>
        <linearGradient id="gaugeGrad" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#34d399" />
          <stop offset="100%" stopColor="#22d3ee" />
        </linearGradient>
      </defs>
      <path d={describeArc(start, end)} fill="none" stroke="#334155" strokeWidth={14} strokeLinecap="round" />
      <path
        d={describeArc(start, mid)}
        fill="none"
        stroke="url(#gaugeGrad)"
        strokeWidth={14}
        strokeLinecap="round"
      />
      <text x={cx} y={cy - 8} textAnchor="middle" fill="#f1f5f9" className="text-3xl font-semibold">
        {score}%
      </text>
      <text x={cx} y={cy + 18} textAnchor="middle" fill="#94a3b8" style={{ fontSize: 10 }}>
        READINESS INDEX
      </text>
    </svg>
  );
}

const HERO_ACCENTS = [
  'border-indigo-500/60 bg-indigo-500/5 shadow-indigo-500/10',
  'border-violet-500/60 bg-violet-500/5 shadow-violet-500/10',
  'border-cyan-500/60 bg-cyan-500/5 shadow-cyan-500/10',
  'border-emerald-500/60 bg-emerald-500/5 shadow-emerald-500/10',
];

export default function MLDashboard() {
  const [data, setData] = useState<InsightsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/ml/insights')
      .then((r) => {
        if (!r.ok) throw new Error('bad response');
        return r.json();
      })
      .then(setData)
      .catch(() => setError('Could not load ML insights — is the backend running?'))
      .finally(() => setLoading(false));
  }, []);

  const maxHeat = useMemo(
    () => Math.max(...(data?.heatmap?.flat() ?? [1]), 1),
    [data]
  );

  const radarAxes = useMemo(
    () => Object.entries(data?.knowledge_gaps ?? {}).map(([label, v]) => ({ label, v })),
    [data]
  );

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-gradient-to-b from-slate-950 to-zinc-950 text-slate-400">
        <div className="text-center">
          <div className="mb-3 animate-pulse font-mono text-sm">Loading ML insights…</div>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="flex h-screen items-center justify-center bg-gradient-to-b from-slate-950 to-zinc-950 text-rose-400">
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-6 text-sm">{error}</div>
      </div>
    );
  }

  const weekMax = Math.max(...data.weekly_activity, 1);

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-950 via-neutral-950 to-zinc-950 p-6 pb-20 text-neutral-100">
      <div className="mb-10 flex flex-wrap items-center justify-between gap-4">
        <a
          href="/"
          className="inline-flex items-center gap-2 text-sm text-cyan-400/90 transition-colors hover:text-cyan-300"
        >
          ← Back to Mission
        </a>
        <a
          href="/api/download/extension"
          download
          className="inline-flex items-center gap-2 rounded-lg border border-indigo-500/50 bg-indigo-500/10 px-4 py-2 text-sm text-indigo-300 transition-colors hover:bg-indigo-500/20"
        >
          ↓ Download VS Code Extension
        </a>
      </div>

      <header className="mb-10">
        <h1 className="bg-gradient-to-r from-cyan-200 via-indigo-200 to-violet-300 bg-clip-text text-2xl font-semibold tracking-tight text-transparent">
          ML Insights
        </h1>
        <p className="mt-1 font-mono text-xs uppercase tracking-wider text-slate-500">
          Learning signals · aggregate view
        </p>
      </header>

      <section className="mb-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: 'Total sessions', value: String(data.total_sessions) },
          { label: 'Students tracked', value: String(data.students_tracked) },
          { label: 'Bugs diagnosed', value: String(data.total_mistakes) },
          { label: 'Avg completion rate', value: `${data.avg_completion}%` },
        ].map((c, i) => (
          <div
            key={c.label}
            className={`rounded-lg border p-5 shadow-lg ${HERO_ACCENTS[i % HERO_ACCENTS.length]}`}
          >
            <p className="text-[10px] font-medium uppercase tracking-wider text-slate-400">{c.label}</p>
            <p className="mt-2 font-mono text-2xl text-white">{c.value}</p>
          </div>
        ))}
      </section>

      <section className="mb-12">
        <h2 className="mb-2 text-sm font-medium text-cyan-200/90">Error heatmap</h2>
        <p className="mb-4 text-[11px] text-slate-500">Darker = fewer events · brighter = more</p>
        <div className="overflow-x-auto rounded-xl border border-slate-700/80 bg-slate-900/40 p-4 shadow-inner">
          <div className="min-w-[640px]">
            <div
              className="mb-2 grid"
              style={{ gridTemplateColumns: `72px repeat(${CATEGORIES.length}, minmax(0,1fr))` }}
            >
              <div />
              {CATEGORIES.map((c, i) => (
                <div
                  key={c}
                  className={`px-1 text-center font-mono text-[9px] ${CATEGORY_HEADER_COLORS[i % CATEGORY_HEADER_COLORS.length]}`}
                >
                  {c}
                </div>
              ))}
            </div>
            {data.heatmap.map((row, ri) => (
              <div
                key={data.student_ids[ri] ?? ri}
                className="grid items-center gap-1 py-1"
                style={{ gridTemplateColumns: `72px repeat(${CATEGORIES.length}, minmax(0,1fr))` }}
              >
                <div className="font-mono text-xs text-slate-400">{data.student_ids[ri]}</div>
                {row.map((cell, ci) => {
                  const st = cellHeatStyle(cell, maxHeat);
                  return (
                    <div
                      key={ci}
                      className="flex h-10 items-center justify-center rounded-md border border-slate-700/50 font-mono text-xs font-medium shadow-sm"
                      style={{ backgroundColor: st.backgroundColor, color: st.color }}
                    >
                      {cell}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </section>

      <div className="mb-12 grid gap-10 lg:grid-cols-2">
        <section>
          <h2 className="mb-4 text-sm font-medium text-violet-200/90">Bug category distribution</h2>
          <div className="space-y-3 rounded-xl border border-slate-700/80 bg-slate-900/40 p-4">
            {data.categories.map((d) => (
              <div key={d.name} className="flex items-center gap-3">
                <span className="w-28 shrink-0 font-mono text-[10px] text-slate-400">{d.name}</span>
                <div className="relative h-7 flex-1 overflow-hidden rounded-md bg-slate-800/80">
                  <div className={`h-full ${d.bar} shadow-sm`} style={{ width: `${d.pct}%` }} />
                  <span className="absolute inset-0 flex items-center justify-end pr-2 text-[10px] font-medium text-white drop-shadow">
                    {d.pct}%
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section>
          <h2 className="mb-4 text-sm font-medium text-emerald-200/90">Codebase readiness</h2>
          <div className="rounded-xl border border-slate-700/80 bg-slate-900/40 p-6">
            <Gauge score={data.avg_completion} />
          </div>
        </section>
      </div>

      <section className="mb-12">
        <h2 className="mb-4 text-sm font-medium text-indigo-200/90">Knowledge gap radar</h2>
        <div className="rounded-xl border border-slate-700/80 bg-slate-900/40 p-6">
          <RadarChart axes={radarAxes} />
        </div>
      </section>

      <section className="mb-12">
        <h2 className="mb-4 text-sm font-medium text-sky-200/90">Per-student mistake tracker</h2>
        <div className="overflow-hidden rounded-xl border border-slate-700/80 bg-slate-900/40">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-700 bg-slate-800/50">
                <th className="p-3 px-4 text-[10px] font-medium uppercase tracking-wider text-slate-400">Student</th>
                <th className="p-3 px-4 text-[10px] font-medium uppercase tracking-wider text-slate-400">
                  Dominant pattern
                </th>
                <th className="p-3 px-4 text-[10px] font-medium uppercase tracking-wider text-slate-400">Sessions</th>
                <th className="p-3 px-4 text-[10px] font-medium uppercase tracking-wider text-slate-400">
                  Occurrences
                </th>
                <th className="p-3 px-4 text-[10px] font-medium uppercase tracking-wider text-slate-400">Status</th>
              </tr>
            </thead>
            <tbody>
              {data.students.map((s) => (
                <tr key={s.user_id} className="border-b border-slate-800/80">
                  <td className="p-3 px-4 text-slate-100">{s.user_id}</td>
                  <td className="p-3 px-4">
                    <span
                      className={`rounded-md border px-2 py-0.5 font-mono text-[10px] ${PATTERN_BADGE[s.top_category] ?? 'bg-slate-700 text-slate-300'}`}
                    >
                      {s.top_category}
                    </span>
                  </td>
                  <td className="p-3 px-4 font-mono text-slate-400">{s.sessions}</td>
                  <td className="p-3 px-4 font-mono text-slate-400">{s.mistakes}</td>
                  <td className="p-3 px-4">
                    {!s.flagged ? (
                      <span className="rounded-md border border-emerald-500/50 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-medium text-emerald-300">
                        OK
                      </span>
                    ) : (
                      <span className="rounded-md border border-rose-500/60 bg-rose-950/50 px-2 py-0.5 text-[10px] font-medium text-rose-300">
                        FLAGGED
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="mb-12">
        <h2 className="mb-4 text-sm font-medium text-slate-300">TA escalation flags</h2>
        <div className="grid gap-4 md:grid-cols-2">
          {data.escalations.map((e) => (
            <div
              key={`${e.user_id}-${e.category}`}
              className="rounded-xl border border-slate-700/80 bg-slate-900/40 p-4"
            >
              <div className="mb-3 flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-slate-600 bg-slate-800 text-xs font-medium text-slate-300">
                  {e.user_id.slice(0, 2).toUpperCase()}
                </div>
                <div>
                  <p className="font-medium text-slate-100">{e.user_id}</p>
                  <p className="font-mono text-[10px] text-slate-500">
                    {e.category} ×{e.count}
                  </p>
                </div>
              </div>
              <p className="mb-1 text-[10px] uppercase tracking-wider text-slate-500">Evidence</p>
              <p className="text-xs text-slate-400">Q: {e.evidence.question}</p>
              <p className="mt-1 text-xs text-slate-500">Wrong: {e.evidence.wrong_answer}</p>
              <button
                type="button"
                className="mt-4 w-full rounded-lg border border-slate-600 bg-slate-800/50 py-2 text-xs text-slate-200 transition-colors hover:border-slate-500 hover:bg-slate-800"
              >
                Mark Reviewed
              </button>
            </div>
          ))}
        </div>
      </section>

      <div className="mb-12 grid gap-10 lg:grid-cols-2">
        <section>
          <h2 className="mb-4 text-sm font-medium text-rose-200/90">Predicted common mistakes</h2>
          <ul className="space-y-4 rounded-xl border border-slate-700/80 bg-slate-900/40 p-4">
            {data.predictions.map((p, i) => (
              <li key={p.category}>
                <div className="mb-1 flex justify-between gap-2 text-xs text-slate-200">
                  <span className="font-mono">{p.category}</span>
                  <span className="shrink-0 font-mono text-slate-400">{p.likelihood}%</span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-slate-800">
                  <div
                    className={`h-full ${PRED_BARS[i % PRED_BARS.length]} shadow-sm`}
                    style={{ width: `${p.likelihood}%` }}
                  />
                </div>
                <p className="mt-1 text-[10px] text-slate-500">{p.at_risk_count} students at risk</p>
              </li>
            ))}
          </ul>
        </section>

        <section>
          <h2 className="mb-4 text-sm font-medium text-indigo-200/90">Weekly activity</h2>
          <div className="flex h-52 items-end gap-2 rounded-xl border border-slate-700/80 bg-slate-900/40 p-4">
            {WEEK_DAYS.map((day, i) => {
              const n = data.weekly_activity[i] ?? 0;
              return (
                <div key={day} className="flex flex-1 flex-col items-center gap-2">
                  <div
                    className={`w-full rounded-t-md ${WEEK_BARS[i]} shadow-md transition-all`}
                    style={{ height: `${(n / weekMax) * 100}%`, minHeight: n ? 10 : 2 }}
                  />
                  <span className="text-[10px] text-slate-500">{day}</span>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      <section className="rounded-xl border border-slate-700/60 bg-slate-900/30 p-4 text-[11px] text-slate-500">
        <p className="mb-1 font-medium text-slate-400">VS Code extension</p>
        <ol className="list-decimal space-y-1 pl-4">
          <li>Download the .vsix using the button above.</li>
          <li>In VS Code: Command Palette → &quot;Extensions: Install from VSIX…&quot; → select the file.</li>
          <li>Set <code className="text-slate-400">luna.userId</code> to your student id (default &quot;demo&quot;).</li>
          <li>Open a Python, JavaScript, or TypeScript file — LUNA surfaces warnings after you pause typing.</li>
        </ol>
      </section>
    </div>
  );
}

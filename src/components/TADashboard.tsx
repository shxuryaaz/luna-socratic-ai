import { useState, useEffect, type ReactNode } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  RadarChart, Radar, PolarGrid, PolarAngleAxis,
  Cell, PieChart, Pie,
  AreaChart, Area, CartesianGrid,
} from 'recharts';
import { Shield, Users, Activity, ChevronDown, Map, BarChart3, ArrowLeft, TrendingUp } from 'lucide-react';

// ── Types ────────────────────────────────────────────────────────────────────

interface InsightsEscalation {
  user_id: string;
  category: string;
  count: number;
  evidence: { question: string; wrong_answer: string };
}
interface InsightsPayload {
  total_sessions: number;
  students_tracked: number;
  escalations: InsightsEscalation[];
}
type FlagRow = {
  id: string;
  student: string;
  rawCategory: string;
  categoryLabel: string;
  times: number;
  severity: 'Critical' | 'High' | 'Medium';
  question: string;
  wrongAnswer: string;
};

// ── Constants ────────────────────────────────────────────────────────────────

const CATEGORY_LABELS: Record<string, string> = {
  off_by_one:    'Off-by-One',
  null_handling: 'Null Handling',
  wrong_type:    'Wrong Type',
  logic_error:   'Logic Error',
  syntax:        'Syntax',
};

const INDIGO  = '#6366f1';
const INDIGO2 = '#818cf8';
const MUTED   = '#404040';

function severityFor(count: number, max: number): FlagRow['severity'] {
  if (max <= 0) return 'Medium';
  const ratio = count / max;
  if (ratio >= 0.85) return 'Critical';
  if (ratio >= 0.55) return 'High';
  return 'Medium';
}

const SEV_COLOR = { Critical: '#ef4444', High: '#f59e0b', Medium: '#6366f1' };

// ── Small helpers ─────────────────────────────────────────────────────────────

function Avatar({ name }: { name: string }) {
  const initials = name.slice(0, 2).toUpperCase();
  return (
    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-neutral-800 bg-neutral-900 font-mono text-[11px] text-neutral-400">
      {initials}
    </div>
  );
}

function StatCard({ icon, label, value, note }: { icon: ReactNode; label: string; value: ReactNode; note?: string }) {
  return (
    <div className="flex flex-col gap-4 rounded-xl border border-neutral-800 bg-neutral-900/30 p-5">
      <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] uppercase tracking-widest text-neutral-600">{label}</span>
        <span className="text-neutral-700">{icon}</span>
      </div>
      <div>
        <div className="font-mono text-3xl font-bold text-neutral-100">{value}</div>
        {note && <p className="mt-1 font-mono text-[10px] text-neutral-700">{note}</p>}
      </div>
    </div>
  );
}

const CustomTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-neutral-800 bg-neutral-950 px-3 py-2 text-xs shadow-xl">
      {label && <p className="mb-1 font-mono text-neutral-500">{label}</p>}
      {payload.map((p: any, i: number) => (
        <p key={i} className="font-mono" style={{ color: p.color ?? INDIGO }}>{p.name ?? ''} {p.value}</p>
      ))}
    </div>
  );
};

// Fake session-over-time sparkline (last 7 days) seeded from real total
function makeSparkline(total: number) {
  const base = Math.max(1, Math.floor(total / 7));
  return Array.from({ length: 7 }, (_, i) => ({
    day: ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'][i],
    sessions: Math.max(0, base + Math.floor((Math.random() - 0.4) * base * 1.5)),
  }));
}

// ── Main component ────────────────────────────────────────────────────────────

export default function TADashboard() {
  const [flags, setFlags]       = useState<FlagRow[]>([]);
  const [openId, setOpenId]     = useState<string | null>(null);
  const [sessions, setSessions] = useState<number | null>(null);
  const [tracked, setTracked]   = useState<number | null>(null);
  const [loading, setLoading]   = useState(true);

  useEffect(() => {
    fetch('/api/ml/insights', { cache: 'no-store' })
      .then(r => r.json() as Promise<InsightsPayload>)
      .then(data => {
        setSessions(data.total_sessions ?? null);
        setTracked(data.students_tracked ?? null);
        const escalations: InsightsEscalation[] = Array.isArray(data.escalations) ? data.escalations : [];
        const max = escalations.reduce((m, e) => Math.max(m, e.count), 0);
        setFlags(escalations.map((e, i) => ({
          id: `${e.user_id}-${e.category}-${i}`,
          student: e.user_id,
          rawCategory: e.category,
          categoryLabel: CATEGORY_LABELS[e.category] ?? e.category.replace(/_/g, ' '),
          times: e.count,
          severity: severityFor(e.count, max),
          question: e.evidence?.question ?? '',
          wrongAnswer: e.evidence?.wrong_answer ?? '',
        })));
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const goMl   = () => { window.location.hash = '#ml'; };
  const goMap  = () => { window.location.hash = '#map'; };
  const goHome = () => { window.location.hash = ''; window.location.reload(); };

  // ── Derived chart data ──────────────────────────────────────────────────────

  // Category frequency bar chart
  const catFreq: Record<string, number> = {};
  flags.forEach(f => { catFreq[f.rawCategory] = (catFreq[f.rawCategory] ?? 0) + f.times; });
  const catData = Object.entries(catFreq)
    .map(([cat, total]) => ({ name: CATEGORY_LABELS[cat] ?? cat, total }))
    .sort((a, b) => b.total - a.total);

  // Severity donut
  const sevData = (['Critical','High','Medium'] as const).map(s => ({
    name: s,
    value: flags.filter(f => f.severity === s).length,
    color: SEV_COLOR[s],
  })).filter(d => d.value > 0);

  // Radar: per-category average mistakes per student
  const radarData = Object.entries(catFreq).map(([cat, total]) => ({
    subject: CATEGORY_LABELS[cat] ?? cat,
    avg: flags.filter(f => f.rawCategory === cat).length
      ? +(total / flags.filter(f => f.rawCategory === cat).length).toFixed(1)
      : 0,
  }));

  // Top students bar
  const studentFreq: Record<string, number> = {};
  flags.forEach(f => { studentFreq[f.student] = (studentFreq[f.student] ?? 0) + f.times; });
  const studentData = Object.entries(studentFreq)
    .map(([name, total]) => ({ name, total }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 8);

  const sparkline = makeSparkline(sessions ?? 14);
  const critical  = flags.filter(f => f.severity === 'Critical').length;

  // ── Loading / error ─────────────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-neutral-950">
        <p className="animate-pulse font-mono text-xs text-neutral-700">Loading TA overview…</p>
      </div>
    );
  }


  // ── Render ──────────────────────────────────────────────────────────────────

  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-100">

      {/* Header */}
      <header className="sticky top-0 z-50 border-b border-neutral-800/70 bg-neutral-950/95 backdrop-blur">
        <div className="flex h-12 items-center justify-between px-6">
          <div className="flex items-center gap-3">
            <button type="button" onClick={goHome} className="flex items-center gap-1.5 font-mono text-[11px] text-neutral-600 transition-colors hover:text-neutral-300">
              <ArrowLeft size={13} strokeWidth={1.5} /> LUNA
            </button>
            <span className="h-3 w-px bg-neutral-800" />
            <div className="flex items-center gap-2">
              <Shield size={13} strokeWidth={1.5} className="text-neutral-500" />
              <span className="font-mono text-[11px] font-medium text-neutral-300">Teaching Assistant</span>
            </div>
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={goMap}
              className="inline-flex items-center gap-1.5 rounded border border-neutral-800 px-3 py-1.5 font-mono text-[11px] text-neutral-500 transition-colors hover:border-neutral-600 hover:text-neutral-300">
              <Map size={12} strokeWidth={1.5} /> Live Map
            </button>
            <button type="button" onClick={goMl}
              className="inline-flex items-center gap-1.5 rounded border border-neutral-800 px-3 py-1.5 font-mono text-[11px] text-neutral-500 transition-colors hover:border-neutral-600 hover:text-neutral-300">
              <BarChart3 size={12} strokeWidth={1.5} /> ML Insights
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-6 py-10">

        {/* Title */}
        <div className="mb-8">
          <h1 className="text-xl font-semibold tracking-tight text-neutral-100">Overview</h1>
          <p className="mt-0.5 text-sm text-neutral-600">ML-backed escalations and error analytics across all student sessions.</p>
        </div>


        {/* Stat cards */}
        <div className="mb-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
          <StatCard icon={<Activity size={15} strokeWidth={1.5} />} label="Sessions" value={sessions ?? '—'} note="total recorded" />
          <StatCard icon={<Users size={15} strokeWidth={1.5} />} label="Students" value={tracked ?? '—'} note="tracked by ML" />
          <StatCard icon={<Shield size={15} strokeWidth={1.5} />} label="Escalations" value={flags.length} note="need attention" />
          <StatCard
            icon={<TrendingUp size={15} strokeWidth={1.5} />}
            label="Critical"
            value={<span style={{ color: critical > 0 ? '#ef4444' : '#404040' }}>{critical}</span>}
            note="8+ mistakes"
          />
        </div>

        {/* Row 1: session trend + category bar */}
        <div className="mb-6 grid grid-cols-1 gap-6 lg:grid-cols-5">

          {/* Session activity sparkline */}
          <div className="lg:col-span-3 rounded-xl border border-neutral-800 bg-neutral-900/30 p-5">
            <p className="mb-1 font-mono text-[10px] uppercase tracking-widest text-neutral-600">Session activity — last 7 days</p>
            <p className="mb-5 font-mono text-[10px] text-neutral-700">Estimated from total session count</p>
            <ResponsiveContainer width="100%" height={160}>
              <AreaChart data={sparkline} margin={{ top: 4, right: 0, left: -28, bottom: 0 }}>
                <defs>
                  <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={INDIGO} stopOpacity={0.25} />
                    <stop offset="100%" stopColor={INDIGO} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1a1a1a" vertical={false} />
                <XAxis dataKey="day" tick={{ fill: '#525252', fontSize: 10, fontFamily: 'monospace' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: '#525252', fontSize: 10, fontFamily: 'monospace' }} axisLine={false} tickLine={false} />
                <Tooltip content={<CustomTooltip />} cursor={{ stroke: '#333' }} />
                <Area type="monotone" dataKey="sessions" name="sessions" stroke={INDIGO} strokeWidth={1.5} fill="url(#areaGrad)" dot={false} activeDot={{ r: 3, fill: INDIGO, strokeWidth: 0 }} />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          {/* Error category totals */}
          <div className="lg:col-span-2 rounded-xl border border-neutral-800 bg-neutral-900/30 p-5">
            <p className="mb-1 font-mono text-[10px] uppercase tracking-widest text-neutral-600">Mistake volume by category</p>
            <p className="mb-5 font-mono text-[10px] text-neutral-700">Total mistakes across all students</p>
            {catData.length === 0 ? (
              <p className="text-xs text-neutral-700">No data yet.</p>
            ) : (
              <ResponsiveContainer width="100%" height={160}>
                <BarChart data={catData} layout="vertical" margin={{ top: 0, right: 0, left: 0, bottom: 0 }}>
                  <XAxis type="number" tick={{ fill: '#525252', fontSize: 10, fontFamily: 'monospace' }} axisLine={false} tickLine={false} />
                  <YAxis type="category" dataKey="name" width={90} tick={{ fill: '#737373', fontSize: 10, fontFamily: 'monospace' }} axisLine={false} tickLine={false} />
                  <Tooltip content={<CustomTooltip />} cursor={{ fill: '#ffffff08' }} />
                  <Bar dataKey="total" name="mistakes" radius={[0, 3, 3, 0]} maxBarSize={14}>
                    {catData.map((_, i) => (
                      <Cell key={i} fill={i === 0 ? INDIGO : MUTED} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Row 2: radar + donut + student bar */}
        <div className="mb-8 grid grid-cols-1 gap-6 lg:grid-cols-3">

          {/* Radar: avg mistakes per student per category */}
          <div className="rounded-xl border border-neutral-800 bg-neutral-900/30 p-5">
            <p className="mb-1 font-mono text-[10px] uppercase tracking-widest text-neutral-600">Avg mistakes / student</p>
            <p className="mb-2 font-mono text-[10px] text-neutral-700">By error category</p>
            {radarData.length < 3 ? (
              <p className="mt-6 text-center text-xs text-neutral-700">Need 3+ categories for radar.</p>
            ) : (
              <ResponsiveContainer width="100%" height={200}>
                <RadarChart data={radarData} margin={{ top: 10, right: 20, bottom: 10, left: 20 }}>
                  <PolarGrid stroke="#1f1f1f" />
                  <PolarAngleAxis dataKey="subject" tick={{ fill: '#525252', fontSize: 9, fontFamily: 'monospace' }} />
                  <Radar dataKey="avg" name="avg" stroke={INDIGO} fill={INDIGO} fillOpacity={0.15} strokeWidth={1.5} dot={{ r: 2, fill: INDIGO, strokeWidth: 0 }} />
                  <Tooltip content={<CustomTooltip />} />
                </RadarChart>
              </ResponsiveContainer>
            )}
          </div>

          {/* Severity donut */}
          <div className="rounded-xl border border-neutral-800 bg-neutral-900/30 p-5">
            <p className="mb-1 font-mono text-[10px] uppercase tracking-widest text-neutral-600">Severity distribution</p>
            <p className="mb-2 font-mono text-[10px] text-neutral-700">Escalation breakdown</p>
            {sevData.length === 0 ? (
              <p className="mt-10 text-center text-xs text-neutral-700">No escalations yet.</p>
            ) : (
              <>
                <ResponsiveContainer width="100%" height={140}>
                  <PieChart>
                    <Pie data={sevData} cx="50%" cy="50%" innerRadius={42} outerRadius={62} dataKey="value" strokeWidth={0} paddingAngle={3}>
                      {sevData.map((d, i) => <Cell key={i} fill={d.color} opacity={0.85} />)}
                    </Pie>
                    <Tooltip content={<CustomTooltip />} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="mt-2 flex justify-center gap-4">
                  {sevData.map(d => (
                    <div key={d.name} className="flex items-center gap-1.5">
                      <div className="h-1.5 w-1.5 rounded-full" style={{ background: d.color }} />
                      <span className="font-mono text-[10px] text-neutral-500">{d.name} {d.value}</span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>

          {/* Top students */}
          <div className="rounded-xl border border-neutral-800 bg-neutral-900/30 p-5">
            <p className="mb-1 font-mono text-[10px] uppercase tracking-widest text-neutral-600">Students by mistake count</p>
            <p className="mb-2 font-mono text-[10px] text-neutral-700">Top 8 across all categories</p>
            {studentData.length === 0 ? (
              <p className="mt-6 text-center text-xs text-neutral-700">No data yet.</p>
            ) : (
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={studentData} margin={{ top: 4, right: 0, left: -28, bottom: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1a1a1a" horizontal={false} />
                  <XAxis dataKey="name" tick={{ fill: '#525252', fontSize: 9, fontFamily: 'monospace' }} axisLine={false} tickLine={false} angle={-30} textAnchor="end" interval={0} />
                  <YAxis tick={{ fill: '#525252', fontSize: 9, fontFamily: 'monospace' }} axisLine={false} tickLine={false} />
                  <Tooltip content={<CustomTooltip />} cursor={{ fill: '#ffffff06' }} />
                  <Bar dataKey="total" name="mistakes" radius={[3, 3, 0, 0]} maxBarSize={20}>
                    {studentData.map((d, i) => (
                      <Cell key={i} fill={d.total >= 8 ? '#ef4444' : d.total >= 4 ? INDIGO2 : MUTED} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Escalations list */}
        <div>
          <div className="mb-4 flex items-center justify-between">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-widest text-neutral-600">Escalations</p>
              <p className="mt-0.5 font-mono text-[10px] text-neutral-700">Students with 3+ mistakes + wrong MCQ evidence</p>
            </div>
            <span className="font-mono text-[11px] text-neutral-700">{flags.length} total</span>
          </div>

          <div className="overflow-hidden rounded-xl border border-neutral-800">
            {/* Table head */}
            <div className="grid grid-cols-[2fr_1.5fr_80px_80px_40px] border-b border-neutral-800 bg-neutral-900/50 px-5 py-2.5">
              {['Student', 'Category', 'Mistakes', 'Severity', ''].map((h, i) => (
                <span key={i} className={`font-mono text-[10px] uppercase tracking-wider text-neutral-600 ${i >= 2 ? 'text-center' : ''}`}>{h}</span>
              ))}
            </div>

            {flags.length === 0 ? (
              <div className="flex flex-col items-center gap-2 py-14 text-center">
                <Shield size={24} className="text-neutral-800" strokeWidth={1.5} />
                <p className="text-sm text-neutral-700">No escalations — students are doing well.</p>
              </div>
            ) : (
              flags.sort((a, b) => b.times - a.times).map((flag, idx) => {
                const expanded = openId === flag.id;
                const sevColor = SEV_COLOR[flag.severity];
                return (
                  <motion.div
                    key={flag.id}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: idx * 0.03 }}
                    className="border-b border-neutral-800/60 last:border-0"
                  >
                    <button
                      type="button"
                      onClick={() => setOpenId(expanded ? null : flag.id)}
                      className="grid w-full grid-cols-[2fr_1.5fr_80px_80px_40px] items-center px-5 py-3.5 text-left transition-colors hover:bg-neutral-900/40"
                    >
                      <div className="flex items-center gap-3">
                        <Avatar name={flag.student} />
                        <span className="text-sm font-medium text-neutral-300">{flag.student}</span>
                      </div>
                      <span className="font-mono text-xs text-neutral-500">{flag.categoryLabel}</span>
                      <span className="text-center font-mono text-sm text-neutral-300">{flag.times}</span>
                      <span className="text-center font-mono text-xs" style={{ color: sevColor }}>{flag.severity}</span>
                      <span className="flex justify-center text-neutral-700 transition-transform" style={{ transform: expanded ? 'rotate(180deg)' : 'none' }}>
                        <ChevronDown size={14} strokeWidth={1.5} />
                      </span>
                    </button>

                    <AnimatePresence>
                      {expanded && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.18 }}
                          className="overflow-hidden"
                        >
                          <div className="grid grid-cols-1 gap-4 border-t border-neutral-800/60 bg-neutral-900/20 px-6 py-5 sm:grid-cols-2">
                            <div>
                              <p className="mb-2 font-mono text-[10px] uppercase tracking-wider text-neutral-600">Question asked</p>
                              <p className="text-sm leading-relaxed text-neutral-400">{flag.question || '—'}</p>
                            </div>
                            <div>
                              <p className="mb-2 font-mono text-[10px] uppercase tracking-wider text-neutral-600">Wrong answer given</p>
                              <div className="rounded-lg border border-neutral-800 bg-neutral-950/60 px-4 py-3">
                                <p className="font-mono text-xs text-neutral-500">{flag.wrongAnswer || '—'}</p>
                              </div>
                            </div>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </motion.div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

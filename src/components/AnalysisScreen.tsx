import { useState, useEffect, useRef, Fragment, type CSSProperties } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import SpaceScene from './scene/SpaceScene';
import { getSocket, joinSession } from '../lib/socket';
import { getAgent } from '../lib/agentConfig';
import BlobAvatar from './BlobAvatar';

type Scene = 'earth' | 'launch' | 'space' | 'planet';

interface AnalysisMessage {
  id: string;
  from: string;
  to: string;
  type: string;
  content: string;
  timestamp: string;
}

interface CodebaseReport {
  language: string;
  filesAnalyzed: number;
  linesScanned: number;
  bugsDetected: number;
  overview?: string;
  teachingFocus?: string;
  codebaseOverview?: string;
  repoLayersSummary?: string;
  repoFileCount?: number;
  primaryReviewPath?: string;
  categories: { name: string; count: number }[];
  complexity: string;
  readiness: number;
  summary: string;
}

interface Props {
  sessionId: string;
  onContinue: () => void;
  onSkip: () => void;
}

function renderAnalysisMsg(msg: AnalysisMessage, i: number, total: number) {
  const fromCfg = getAgent(msg.from);
  const toCfg = getAgent(msg.to);

  if (msg.from === 'System') {
    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="flex items-center gap-3 py-1.5"
      >
        <div className="h-px flex-1 border-t border-dashed border-white/10" />
        <span className="shrink-0 font-mono text-[9px] uppercase tracking-[0.2em] text-white/30">{msg.content}</span>
        <div className="h-px flex-1 border-t border-dashed border-white/10" />
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, x: 12 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: 0 }}
    >
      <div className="flex items-start gap-3 py-2.5">
        <div className="mt-0.5 shrink-0">
          <BlobAvatar agent={msg.from} size={34} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="mb-1 flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.18em]">
            <span style={{ color: fromCfg.color }}>{msg.from}</span>
            <span className="text-white/25">→</span>
            <span style={{ color: toCfg.color }}>{msg.to}</span>
          </div>
          <p className="font-mono text-[12.5px] leading-relaxed text-white/75">{msg.content}</p>
        </div>
      </div>
      {i < total - 1 && msg.from !== 'System' && (
        <div className="border-t border-dashed border-white/[0.06]" />
      )}
    </motion.div>
  );
}

export default function AnalysisScreen({ sessionId, onContinue, onSkip }: Props) {
  const [scene, setScene] = useState<Scene>('earth');
  const [messages, setMessages] = useState<AnalysisMessage[]>([]);
  const [report, setReport] = useState<CodebaseReport | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const t1 = setTimeout(() => setScene('launch'), 800);
    const t2 = setTimeout(() => setScene('space'), 2000);
    const t3 = setTimeout(() => setScene('planet'), 4500);
    return () => { clearTimeout(t1); clearTimeout(t2); clearTimeout(t3); };
  }, []);

  useEffect(() => {
    const socket = getSocket();
    const onAnalysisMessage = (msg: AnalysisMessage) => setMessages((p) => [...p, msg]);
    const onAnalysisComplete = (data: CodebaseReport) => setReport(data);
    const sub = () => {
      socket.on('analysis_message', onAnalysisMessage);
      socket.on('analysis_complete', onAnalysisComplete);
      joinSession(sessionId);
    };
    if (socket.connected) sub(); else socket.once('connect', sub);
    return () => {
      socket.off('connect', sub);
      socket.off('analysis_message', onAnalysisMessage);
      socket.off('analysis_complete', onAnalysisComplete);
    };
  }, [sessionId]);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages]);

  return (
    <div className="relative flex h-[100dvh] flex-col overflow-hidden bg-neutral-950">
      {/* Full-screen space background */}
      <div className="pointer-events-none absolute inset-0 z-0">
        <SpaceScene scene={scene} activeAgent={null} progress={0} />
      </div>

      {/* Left-to-right gradient fade so the right panel reads clearly */}
      <div
        className="pointer-events-none absolute inset-0 z-10"
        style={{
          background: 'linear-gradient(to right, transparent 0%, transparent 35%, rgba(10,10,10,0.7) 52%, rgba(10,10,10,0.97) 62%, rgba(10,10,10,1) 100%)',
        }}
      />

      {/* Top gradient */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-20 h-16 bg-gradient-to-b from-neutral-950/90 to-transparent" />

      {/* Header */}
      <div className="relative z-30 flex shrink-0 items-center justify-between px-6 py-4">
        <div className="flex items-center gap-3">
          <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.28em] text-white/40">LUNA</span>
          <span className="text-white/20">·</span>
          <span className="text-sm font-medium text-white/70">Codebase Analysis</span>
          {!report && (
            <span className="flex items-center gap-1.5 text-[11px] text-white/40">
              <span className="relative flex h-1.5 w-1.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white/60 opacity-60" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-white/50" />
              </span>
              Analyzing
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={onSkip}
          className="font-mono text-[11px] text-white/30 transition-colors hover:text-white/60"
        >
          Skip →
        </button>
      </div>

      {/* Right-side agent feed panel */}
      <div className="relative z-30 ml-auto flex w-[52%] min-h-0 flex-1 flex-col">
        <div className="shrink-0 border-b border-white/[0.07] px-5 py-2.5">
          <div className="flex items-center justify-between">
            <h2 className="font-mono text-[10px] font-semibold uppercase tracking-[0.22em] text-white/40">
              Transmission Log
            </h2>
            {messages.length > 0 && (
              <span className="flex items-center gap-1.5 font-mono text-[10px] text-white/25">
                <span className="relative flex h-1.5 w-1.5">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-50" />
                  <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-500" />
                </span>
                Live &middot; {String(messages.length).padStart(2, '0')} msg
              </span>
            )}
          </div>
        </div>

        <div
          ref={scrollRef}
          style={{ overflowAnchor: 'auto' } as CSSProperties}
          className="custom-scrollbar min-h-0 flex-1 overflow-y-auto px-5 py-3"
        >
          {messages.length === 0 && !report ? (
            <p className="py-4 font-mono text-[12px] text-white/25">Deploying analysis crew…</p>
          ) : (
            messages.map((msg, i) => (
              <Fragment key={msg.id}>
                {renderAnalysisMsg(msg, i, messages.length)}
              </Fragment>
            ))
          )}
        </div>
      </div>

      {/* Report modal — full-screen overlay */}
      <AnimatePresence>
        {report && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="absolute inset-0 z-50 flex items-center justify-center bg-neutral-950/85 backdrop-blur-lg"
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0 }}
              transition={{ type: 'spring', damping: 24, stiffness: 280, delay: 0.04 }}
              className="relative mx-6 w-full max-w-xl overflow-hidden rounded-2xl border border-white/10 bg-neutral-900 shadow-[0_32px_80px_rgba(0,0,0,0.6)]"
            >
              {/* Subtle violet glow at top */}
              <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-violet-500/50 to-transparent" />
              <div className="pointer-events-none absolute left-1/2 top-0 h-32 w-64 -translate-x-1/2 rounded-full bg-violet-600/10 blur-3xl" />

              <div className="relative p-7">
                {/* Top row: label + badges */}
                <div className="mb-5 flex items-center justify-between">
                  <div>
                    <p className="font-mono text-[9px] uppercase tracking-[0.3em] text-white/30">Analysis Complete</p>
                    <h2 className="mt-1 text-[22px] font-bold tracking-tight text-white">Codebase Report</h2>
                  </div>
                  <div className="flex flex-col items-end gap-1.5">
                    <span className="rounded-full border border-white/15 bg-white/5 px-3 py-0.5 font-mono text-[11px] text-white/60">
                      {report.language}
                    </span>
                    <span className="rounded-full border border-rose-500/40 bg-rose-500/[0.12] px-3 py-0.5 font-mono text-[11px] font-bold text-rose-400">
                      {report.bugsDetected} issue{report.bugsDetected !== 1 ? 's' : ''} found
                    </span>
                  </div>
                </div>

                {/* 4-stat row */}
                <div className="mb-5 grid grid-cols-4 divide-x divide-white/[0.06] overflow-hidden rounded-xl border border-white/[0.07] bg-white/[0.025]">
                  {[
                    { label: 'Lines', value: String(report.linesScanned) },
                    { label: 'Files', value: String(report.filesAnalyzed) },
                    { label: 'Complexity', value: report.complexity },
                    { label: 'Readiness', value: `${report.readiness}%` },
                  ].map(({ label, value }) => (
                    <div key={label} className="px-4 py-3 text-center">
                      <p className="font-mono text-[9px] uppercase tracking-widest text-white/25">{label}</p>
                      <p className="mt-1.5 font-mono text-lg font-bold text-white">{value}</p>
                    </div>
                  ))}
                </div>

                {/* Readiness bar */}
                <div className="mb-5 overflow-hidden rounded-full bg-white/[0.06]" style={{ height: 6 }}>
                  <motion.div
                    className="h-full rounded-full"
                    style={{ background: 'linear-gradient(90deg, #6366f1 0%, #a78bfa 100%)' }}
                    initial={{ width: 0 }}
                    animate={{ width: `${report.readiness}%` }}
                    transition={{ duration: 1.1, ease: 'easeOut', delay: 0.15 }}
                  />
                </div>

                {/* Tags row */}
                <div className="mb-5 flex flex-wrap gap-2">
                  {report.categories.map((c) => (
                    <span key={c.name} className="rounded-full border border-violet-500/30 bg-violet-500/[0.08] px-2.5 py-0.5 font-mono text-[10px] text-violet-300">
                      {c.name} ×{c.count}
                    </span>
                  ))}
                  {report.primaryReviewPath && (
                    <span className="rounded-full border border-white/[0.08] bg-white/[0.03] px-2.5 py-0.5 font-mono text-[10px] text-white/35">
                      {report.primaryReviewPath}
                    </span>
                  )}
                </div>

                {/* Summary — capped at 3 lines */}
                <p className="mb-6 line-clamp-3 text-[13px] leading-relaxed text-white/75">
                  {report.summary}
                </p>

                {/* CTA */}
                <motion.button
                  type="button"
                  onClick={onContinue}
                  whileHover={{ scale: 1.012 }}
                  whileTap={{ scale: 0.988 }}
                  className="w-full rounded-xl bg-white py-3 text-[14px] font-semibold text-neutral-950 shadow-lg transition-colors hover:bg-neutral-100"
                >
                  Continue to Mission →
                </motion.button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

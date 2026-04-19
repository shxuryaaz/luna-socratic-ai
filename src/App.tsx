import React, { useState, useEffect, useMemo, useRef, useCallback, type SVGProps } from 'react';
import { motion } from 'motion/react';
import { BarChart3, Download, Github, Play, User } from 'lucide-react';
import SpaceScene from './components/scene/SpaceScene';
import AgentPanel from './components/AgentPanel';
import { getAgent } from './lib/agentConfig';
import CommunicationFeed, { Message } from './components/CommunicationFeed';
import StudentInput, { type MissionQuestion } from './components/StudentInput';
import StatusPanel, { type MissionPipeline } from './components/StatusPanel';
import MissionTerminal from './components/MissionTerminal';
import CodeDiff from './components/CodeDiff';
import TADashboard from './components/TADashboard';
import MLDashboard from './components/MLDashboard';
import { getSocket, joinSession, leaveSession, submitAnswer, startMission } from './lib/socket';
import AnalysisScreen from './components/AnalysisScreen';
import GlobalMissionMap from './components/GlobalMissionMap';
import ExtensionDocs from './components/ExtensionDocs';
import { voiceSystem } from './lib/voiceGreeting';

type Scene = 'earth' | 'launch' | 'space' | 'planet';

export default function App() {
  const [view, setView] = useState<'landing' | 'analysis' | 'mission' | 'ta' | 'ml' | 'map' | 'extension'>('landing');
  const startMissionOnMountRef = useRef(false);
  const [scene, setScene] = useState<Scene>('earth');
  const [sessionId, setSessionId] = useState<string | null>(null);

  const [messages, setMessages] = useState<Message[]>([]);
  const [status, setStatus] = useState('Idle.');
  const [activeAgent, setActiveAgent] = useState<string | null>(null);
  const [question, setQuestion] = useState<MissionQuestion>(null);
  const [bugsFixed, setBugsFixed] = useState(0);
  const [diff, setDiff] = useState<{ old: string; new: string } | null>(null);
  const [messageCounts, setMessageCounts] = useState<Record<string, number>>({});
  const [githubUrl, setGithubUrl] = useState('https://github.com/demo/broken-planet');
  const [studentName, setStudentName] = useState('');
  const [terminalLines, setTerminalLines] = useState<string[]>([]);
  const [bottomPanelHeight, setBottomPanelHeight] = useState(180);
  const [bottomTab, setBottomTab] = useState<'terminal' | 'diff'>('terminal');
  const isDraggingRef = useRef(false);
  const dragStartYRef = useRef(0);
  const dragStartHeightRef = useRef(0);
  const [patchPhaseSeen, setPatchPhaseSeen] = useState(false);
  const [missionCompleteSeen, setMissionCompleteSeen] = useState(false);
  /** Dedupes agent_message (duplicate deliveries / room overlap). */
  const seenMessageIdsRef = useRef<Set<string>>(new Set());
  /** Last Socket.IO room joined — leave before joining another to avoid cross-talk. */
  const lastJoinedSessionRef = useRef<string | null>(null);
  const launchInFlightRef = useRef(false);
  const [launching, setLaunching] = useState(false);
  /** Client-side queue so messages stream in one-at-a-time even when the server
   *  sends several within the same JS event-loop tick (React 18 auto-batching
   *  would otherwise collapse them into a single render). */
  const msgQueueRef = useRef<Message[]>([]);
  const msgTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  /** Dequeue one message, schedule itself for the next. Min gap = 320ms so
   *  consecutive messages never collapse into the same React render. */
  const processQueue = useCallback(() => {
    msgTimerRef.current = null;
    const msg = msgQueueRef.current.shift();
    if (!msg) return;
    setMessages((prev) => [...prev, msg]);
    setActiveAgent(msg.from === 'System' ? null : msg.from);
    setMessageCounts((prev) => ({ ...prev, [msg.from]: (prev[msg.from] || 0) + 1 }));
    if (msgQueueRef.current.length > 0) {
      msgTimerRef.current = setTimeout(processQueue, 320);
    }
  }, []); // all deps are stable (useState setters + refs)

  const enqueueMessage = useCallback((msg: Message) => {
    msgQueueRef.current.push(msg);
    if (!msgTimerRef.current) processQueue();
  }, [processQueue]);

  useEffect(() => {
    const applyHash = () => {
      const hash = window.location.hash;
      if (hash === '#ta') setView('ta');
      else if (hash === '#ml') setView('ml');
      else if (hash === '#map') setView('map');
      else if (hash === '#extension') setView('extension');
    };
    applyHash();
    window.addEventListener('hashchange', applyHash);
    return () => window.removeEventListener('hashchange', applyHash);
  }, []);

  const pipeline: MissionPipeline = useMemo(
    () => ({
      speckDiagnosed: messages.some((m) => m.from === 'Speck' && m.type === 'diagnosis'),
      novaQuestion: messages.some((m) => m.type === 'question' && m.to === 'Student'),
      studentAnswered: messages.some((m) => m.from === 'Student'),
      patchApplied: patchPhaseSeen || missionCompleteSeen,
      /** Ping row when mission_complete fires, or any Ping validation line (fallback if event order races) */
      pingVerified:
        missionCompleteSeen ||
        messages.some((m) => m.from === 'Ping' && m.type === 'validation'),
    }),
    [messages, patchPhaseSeen, missionCompleteSeen]
  );

  useEffect(() => {
    if (view === 'mission' && sessionId) {
      voiceSystem.start();

      const socket = getSocket();

      const onTerminal = (line: string) => {
        setTerminalLines((prev) => [...prev, line]);
        if (
          typeof line === 'string' &&
          line.includes('[ping]') &&
          (line.includes('PASSED') || line.includes('finalizing after patch'))
        ) {
          setMissionCompleteSeen(true);
          setPatchPhaseSeen(true);
          setBugsFixed((n) => (n > 0 ? n : 1));
        }
      };

      const onAgentMessage = (msg: Message) => {
        if (seenMessageIdsRef.current.has(msg.id)) return;
        // Skip server-echoed student messages — client already adds them optimistically
        if (msg.from === 'Student') return;
        seenMessageIdsRef.current.add(msg.id);
        enqueueMessage(msg);
      };

      const onStatusUpdate = ({ status: s }: { status: string }) => setStatus(s);

      const onWaitForAnswer = ({
        question: q,
        agent,
        options,
      }: {
        question: string;
        agent: string;
        options?: { id: string; text: string }[];
      }) => {
        setQuestion({
          text: q,
          agent,
          options,
        });
      };

      const onPhaseApproved = () => {
        setPatchPhaseSeen(true);
      };

      const onPatchDiffPreview = ({ original, fixed }: { original: string; fixed: string }) => {
        setDiff({ old: original, new: fixed });
      };

      const onMissionComplete = ({
        original,
        fixed,
        stats,
      }: {
        original: string;
        fixed: string;
        stats?: { bugsFixed?: number };
      }) => {
        setMissionCompleteSeen(true);
        setPatchPhaseSeen(true);
        setDiff({ old: original, new: fixed });
        setBugsFixed(stats?.bugsFixed ?? 1);
        setStatus('Complete.');
        setActiveAgent(null);
        setQuestion(null);
      };

      socket.on('terminal', onTerminal);
      socket.on('agent_message', onAgentMessage);
      socket.on('status_update', onStatusUpdate);
      socket.on('wait_for_answer', onWaitForAnswer);
      socket.on('phase_approved', onPhaseApproved);
      socket.on('patch_diff_preview', onPatchDiffPreview);
      socket.on('mission_complete', onMissionComplete);

      const handleGreeting = (e: CustomEvent<{ agent: string; text: string }>) => {
        const { agent, text } = e.detail;
        setMessages((prev) => [
          ...prev,
          {
            id: Math.random().toString(),
            from: agent,
            to: 'Judges',
            type: 'greeting',
            content: text,
            timestamp: new Date().toISOString(),
          },
        ]);
      };

      window.addEventListener('luna:greeting', handleGreeting as EventListener);

      if (lastJoinedSessionRef.current && lastJoinedSessionRef.current !== sessionId) {
        leaveSession(lastJoinedSessionRef.current);
      }
      lastJoinedSessionRef.current = sessionId;
      joinSession(sessionId);

      if (startMissionOnMountRef.current) {
        startMissionOnMountRef.current = false;
        startMission(sessionId);
      }

      return () => {
        voiceSystem.stop();
        if (msgTimerRef.current) { clearTimeout(msgTimerRef.current); msgTimerRef.current = null; }
        msgQueueRef.current = [];
        socket.off('agent_message', onAgentMessage);
        socket.off('status_update', onStatusUpdate);
        socket.off('wait_for_answer', onWaitForAnswer);
        socket.off('mission_complete', onMissionComplete);
        socket.off('phase_approved', onPhaseApproved);
        socket.off('patch_diff_preview', onPatchDiffPreview);
        socket.off('terminal', onTerminal);
        window.removeEventListener('luna:greeting', handleGreeting as EventListener);
      };
    }
  }, [view, sessionId]);

  const handleResizeStart = useCallback((e: React.MouseEvent) => {
    isDraggingRef.current = true;
    dragStartYRef.current = e.clientY;
    dragStartHeightRef.current = bottomPanelHeight;
    e.preventDefault();
  }, [bottomPanelHeight]);

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (!isDraggingRef.current) return;
      const delta = dragStartYRef.current - e.clientY;
      const next = Math.max(80, Math.min(dragStartHeightRef.current + delta, window.innerHeight * 0.72));
      setBottomPanelHeight(next);
    };
    const onUp = () => { isDraggingRef.current = false; };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => { window.removeEventListener('mousemove', onMove); window.removeEventListener('mouseup', onUp); };
  }, []);

  useEffect(() => {
    if (diff) {
      setBottomTab('diff');
      setBottomPanelHeight((h) => Math.max(h, 320));
    }
  }, [diff]);

  const handleLaunch = async () => {
    if (launchInFlightRef.current) return;
    launchInFlightRef.current = true;
    setLaunching(true);

    seenMessageIdsRef.current = new Set();
    if (msgTimerRef.current) { clearTimeout(msgTimerRef.current); msgTimerRef.current = null; }
    msgQueueRef.current = [];
    setMessages([]);
    setTerminalLines([]);
    setMessageCounts({});
    setBugsFixed(0);
    setPatchPhaseSeen(false);
    setMissionCompleteSeen(false);
    setDiff(null);
    setStatus('Idle.');
    setQuestion(null);
    setActiveAgent(null);

    try {
      const res = await fetch('/api/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          github_url: githubUrl.trim() || 'https://github.com/demo/broken-planet',
          student_id: studentName.trim() || 'student',
        }),
      });
      const data = await res.json();
      setSessionId(data.session_id);
      setView('analysis');
    } finally {
      launchInFlightRef.current = false;
      setLaunching(false);
    }
  };

  const handleAnswer = (answer: string) => {
    if (sessionId) {
      submitAnswer(sessionId, answer);
      setQuestion(null);
      const opt = question?.options?.find((o) => o.id === answer.trim());
      const shown = opt ? `${opt.id.toUpperCase()}: ${opt.text}` : answer;
      setMessages((prev) => [
        ...prev,
        {
          id: Math.random().toString(),
          from: 'Student',
          to: question?.agent || 'Nova',
          type: 'answer',
          content: shown,
          timestamp: new Date().toISOString(),
        },
      ]);
    }
  };

  if (view === 'ta') {
    return <TADashboard />;
  }

  if (view === 'ml') {
    return <MLDashboard />;
  }

  if (view === 'map') {
    return <GlobalMissionMap />;
  }

  if (view === 'extension') {
    return <ExtensionDocs />;
  }

  if (view === 'analysis' && sessionId) {
    return (
      <AnalysisScreen
        sessionId={sessionId}
        onContinue={() => {
          startMissionOnMountRef.current = true;
          setScene('planet');
          setView('mission');
        }}
        onSkip={() => {
          startMissionOnMountRef.current = true;
          setScene('planet');
          setView('mission');
        }}
      />
    );
  }

  if (view === 'landing') {
    return (
      <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-neutral-950 p-6">
        <div className="pointer-events-none absolute inset-0 z-0">
          <SpaceScene scene={scene} activeAgent={null} progress={0} />
        </div>

        <div className="relative z-10 max-w-2xl text-center">
          <motion.div
            initial={{ scale: 0.98, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="mb-8 inline-flex items-center gap-2 rounded-full border border-neutral-800 px-3 py-1"
          >
            <span className="text-[10px] font-medium uppercase tracking-[0.25em] text-neutral-500">LUNA</span>
          </motion.div>

          <motion.h1
            className="mb-4 text-6xl font-semibold tracking-tighter text-neutral-50 md:text-7xl"
            initial={{ y: 16, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.1 }}
          >
            LUNA
          </motion.h1>

          <motion.p
            className="mb-12 text-base text-neutral-500"
            initial={{ y: 16, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.15 }}
          >
            Guided code review with multiple agents.
          </motion.p>

          <motion.div
            className="space-y-4"
            initial={{ y: 16, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.2 }}
          >
            <div className="flex flex-col gap-3">
              <div className="relative">
                <Github
                  className="absolute left-4 top-1/2 -translate-y-1/2 text-neutral-600"
                  size={18}
                  strokeWidth={1.5}
                />
                <input
                  type="text"
                  value={githubUrl}
                  onChange={(e) => setGithubUrl(e.target.value)}
                  placeholder="https://github.com/org/repo"
                  className="w-full rounded border border-neutral-800 bg-neutral-950 px-12 py-4 text-sm text-neutral-200 outline-none transition-colors focus:border-neutral-600"
                />
              </div>
              <div className="relative">
                <User
                  className="absolute left-4 top-1/2 -translate-y-1/2 text-neutral-600"
                  size={18}
                  strokeWidth={1.5}
                />
                <input
                  type="text"
                  value={studentName}
                  onChange={(e) => setStudentName(e.target.value)}
                  placeholder="Name (optional)"
                  className="w-full rounded border border-neutral-800 bg-neutral-950 px-12 py-4 text-sm text-neutral-200 outline-none transition-colors focus:border-neutral-600"
                />
              </div>
            </div>

            <motion.button
              type="button"
              onClick={handleLaunch}
              disabled={launching}
              whileHover={!launching ? { scale: 1.01 } : undefined}
              whileTap={!launching ? { scale: 0.99 } : undefined}
              className="flex w-full items-center justify-center gap-3 rounded border border-neutral-200 bg-neutral-100 px-8 py-4 text-sm font-medium text-neutral-950 shadow-[0_0_0_1px_rgba(255,255,255,0.08),0_12px_40px_-12px_rgba(0,0,0,0.65)] transition-colors hover:bg-white hover:shadow-[0_0_0_1px_rgba(255,255,255,0.2),0_16px_48px_-12px_rgba(0,0,0,0.7)] disabled:opacity-40"
            >
              {launching ? (
                <>
                  Starting <RefreshCcw className="animate-spin" size={18} />
                </>
              ) : (
                <>
                  Start <Play size={18} fill="currentColor" />
                </>
              )}
            </motion.button>

            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  window.location.hash = '#ml';
                }}
                className="inline-flex items-center gap-2 rounded border border-neutral-700 bg-neutral-900/60 px-4 py-2 text-xs font-medium text-neutral-200 transition-colors hover:border-indigo-500/50 hover:bg-neutral-900"
              >
                <BarChart3 size={16} strokeWidth={1.5} />
                ML Insights
              </button>
              <button
                type="button"
                onClick={() => {
                  window.location.hash = '#map';
                }}
                className="inline-flex items-center gap-2 rounded border border-neutral-700 bg-neutral-900/60 px-4 py-2 text-xs font-medium text-neutral-200 transition-colors hover:border-emerald-500/50 hover:bg-neutral-900"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/></svg>
                Live Map
              </button>
              <button
                type="button"
                onClick={() => { window.location.hash = '#extension'; }}
                className="inline-flex items-center gap-2 rounded border border-neutral-700 bg-neutral-900/60 px-4 py-2 text-xs font-medium text-neutral-200 transition-colors hover:border-indigo-500/50 hover:bg-neutral-900"
              >
                <Download size={16} strokeWidth={1.5} />
                VS Code extension (.vsix)
              </button>
              <button
                type="button"
                onClick={() => {
                  window.location.hash = '#ta';
                }}
                className="inline-flex items-center gap-2 rounded border border-neutral-700 bg-neutral-900/40 px-4 py-2 text-xs font-medium text-neutral-400 transition-colors hover:border-neutral-500 hover:text-neutral-200"
              >
                TA overview
              </button>
            </div>
          </motion.div>
        </div>
      </div>
    );
  }

  const showLiveBadge = import.meta.env.VITE_LUNA_LIVE !== 'false';
  const activeCfg = activeAgent ? getAgent(activeAgent) : null;

  return (
    <div className="flex h-[100dvh] flex-col overflow-hidden bg-neutral-950">

      {/* ── Header ───────────────────────────────────────────────────────── */}
      <header className="relative z-10 shrink-0 border-b border-neutral-800/80 bg-neutral-950">
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-px transition-colors duration-700"
          style={{ background: activeCfg ? `linear-gradient(90deg, transparent, ${activeCfg.color}55, transparent)` : 'linear-gradient(90deg, transparent, rgba(255,255,255,0.06), transparent)' }}
        />
        <div className="flex h-11 items-center justify-between px-5">
          <div className="flex items-center gap-3">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.3em] text-white/30">LUNA</span>
            <span className="h-3 w-px bg-white/10" />
            <span className="text-[13px] font-medium text-white/70">Mission</span>
            {sessionId && (
              <span className="hidden font-mono text-[11px] text-neutral-700 sm:block">{sessionId.slice(0, 8)}</span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {activeAgent && activeCfg ? (
              <motion.div
                key={activeAgent}
                initial={{ opacity: 0, scale: 0.92 }}
                animate={{ opacity: 1, scale: 1 }}
                className="flex items-center gap-1.5 rounded-md border px-2.5 py-1"
                style={{ borderColor: `${activeCfg.color}28`, background: `${activeCfg.color}08` }}
              >
                <span className="relative flex h-1.5 w-1.5">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-50" style={{ background: activeCfg.color }} />
                  <span className="relative inline-flex h-1.5 w-1.5 rounded-full" style={{ background: activeCfg.color }} />
                </span>
                <span className="font-mono text-[11px] font-medium" style={{ color: activeCfg.color }}>{activeAgent}</span>
                <span className="text-[10px] text-white/25">{activeCfg.role}</span>
              </motion.div>
            ) : (
              <span className="font-mono text-[11px] text-white/15">—</span>
            )}
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                window.location.hash = '#ml';
              }}
              className="hidden items-center gap-1.5 rounded-md border border-neutral-800 bg-neutral-900/50 px-2 py-0.5 font-mono text-[10px] text-neutral-400 transition-colors hover:border-indigo-500/40 hover:text-indigo-300 sm:inline-flex"
            >
              <BarChart3 size={12} strokeWidth={1.5} />
              ML
            </button>
            <button
              type="button"
              onClick={() => { window.location.hash = '#extension'; }}
              className="hidden items-center gap-1.5 rounded-md border border-neutral-800 bg-neutral-900/50 px-2 py-0.5 font-mono text-[10px] text-neutral-400 transition-colors hover:border-indigo-500/40 hover:text-indigo-300 sm:inline-flex"
            >
              <Download size={12} strokeWidth={1.5} />
              VSIX
            </button>
            {bugsFixed > 0 && (
              <motion.span
                initial={{ opacity: 0, scale: 0.85 }}
                animate={{ opacity: 1, scale: 1 }}
                className="rounded-md border border-emerald-500/20 bg-emerald-500/[0.07] px-2 py-0.5 font-mono text-[11px] text-emerald-400"
              >
                ✓ {bugsFixed} fixed
              </motion.span>
            )}
            {showLiveBadge && (
              <span className="flex items-center gap-1.5 font-mono text-[11px] text-emerald-400/70">
                <span className="relative flex h-1.5 w-1.5">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-40" />
                  <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-500" />
                </span>
                Live
              </span>
            )}
          </div>
        </div>
      </header>

      {/* ── Main 3-column workspace ──────────────────────────────────────── */}
      <div className="flex min-h-0 flex-1">

        {/* Left sidebar — Agents (260px fixed) */}
        <aside className="flex w-[260px] shrink-0 flex-col border-r border-neutral-800/80 bg-neutral-950">
          <div className="flex h-9 shrink-0 items-center border-b border-neutral-800/60 px-4">
            <span className="font-mono text-[10px] font-medium uppercase tracking-[0.22em] text-neutral-600">Crew</span>
          </div>
          <div className="custom-scrollbar min-h-0 flex-1 overflow-y-auto px-3 py-3">
            <AgentPanel activeAgent={activeAgent} messageCounts={messageCounts} />
          </div>
        </aside>

        {/* Center — Transmission log (flex-grow) */}
        <main className="flex min-h-0 flex-1 flex-col bg-neutral-950">
          <div className="flex h-9 shrink-0 items-center border-b border-neutral-800/60 px-5">
            <span className="font-mono text-[10px] font-medium uppercase tracking-[0.22em] text-neutral-600">Transmission Log</span>
            {messages.length > 0 && (
              <span className="ml-auto flex items-center gap-1.5 font-mono text-[10px] text-neutral-700">
                <span className="relative flex h-1.5 w-1.5">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-40" />
                  <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-500" />
                </span>
                {String(messages.length).padStart(2, '0')} msg
              </span>
            )}
          </div>
          <div key={sessionId ?? 'none'} className="min-h-0 flex-1">
            <CommunicationFeed messages={messages} activeAgent={activeAgent} />
          </div>
          <StudentInput active={!!question} question={question} onSubmit={handleAnswer} />
        </main>

        {/* Right sidebar — Status (280px fixed) */}
        <aside className="flex w-[280px] shrink-0 flex-col border-l border-neutral-800/80 bg-neutral-950">
          <div className="flex h-9 shrink-0 items-center border-b border-neutral-800/60 px-4">
            <span className="font-mono text-[10px] font-medium uppercase tracking-[0.22em] text-neutral-600">Mission Status</span>
          </div>
          <div className="custom-scrollbar min-h-0 flex-1 overflow-y-auto">
            <StatusPanel status={status} bugsFixed={bugsFixed} pipeline={pipeline} isLive={showLiveBadge} />
          </div>
        </aside>
      </div>

      {/* ── Bottom panel — Terminal + Diff (resizable) ───────────────────── */}
      <div
        className="relative flex shrink-0 flex-col overflow-hidden border-t border-neutral-800/80 bg-neutral-950"
        style={{ height: bottomPanelHeight }}
      >
        {/* Drag-to-resize handle */}
        <div
          onMouseDown={handleResizeStart}
          className="absolute inset-x-0 -top-1 z-10 h-2 cursor-ns-resize select-none"
          title="Drag to resize"
        >
          <div className="mx-auto mt-0.5 h-px w-16 rounded-full bg-neutral-700/0 transition-colors hover:bg-neutral-600/60" />
        </div>

        {/* Tab bar */}
        <div className="flex h-9 shrink-0 items-center gap-0.5 border-b border-neutral-800/60 bg-neutral-950 px-3">
          {(['terminal', 'diff'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setBottomTab(tab)}
              className={`flex h-7 items-center gap-1.5 rounded px-3 font-mono text-[11px] transition-colors ${
                bottomTab === tab
                  ? 'bg-neutral-800/70 text-neutral-200'
                  : 'text-neutral-600 hover:text-neutral-400'
              }`}
            >
              {tab === 'terminal' ? 'Terminal' : 'Diff'}
              {tab === 'diff' && diff && (
                <span className="h-1.5 w-1.5 rounded-full bg-violet-400" />
              )}
            </button>
          ))}
          {diff && (
            <button
              type="button"
              onClick={() => { setDiff(null); setBottomTab('terminal'); }}
              className="ml-auto rounded p-1 text-neutral-600 transition-colors hover:text-neutral-400"
              title="Close diff"
            >
              <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                <path d="M1 1l10 10M11 1L1 11" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
              </svg>
            </button>
          )}
        </div>

        {/* Panel content — flex-1 so CodeDiff / terminal fill space below tabs */}
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
          {bottomTab === 'terminal' ? (
            <MissionTerminal lines={terminalLines} />
          ) : diff ? (
            <CodeDiff visible oldCode={diff.old} newCode={diff.new} onClose={() => { setDiff(null); setBottomTab('terminal'); }} />
          ) : null}
        </div>
      </div>

    </div>
  );
}

function RefreshCcw(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      {...props}
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
      <path d="M3 3v5h5" />
      <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
      <path d="M16 16h5v5" />
    </svg>
  );
}

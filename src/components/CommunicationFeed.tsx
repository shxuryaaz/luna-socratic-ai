import { useEffect, useRef, Fragment, type CSSProperties } from 'react';
import { motion } from 'motion/react';
import { cn } from '../lib/utils';
import { getAgent } from '../lib/agentConfig';
import BlobAvatar from './BlobAvatar';

export interface Message {
  id: string;
  from: string;
  to: string;
  type: string;
  content: string;
  timestamp: string;
}

/** Colour-code message text for known status prefixes */
function msgTextClass(msg: Message): string {
  const c = msg.content.trim().toUpperCase();
  if (c.startsWith('REJECTED') || c.startsWith('ERROR') || c.startsWith('FAILED')) return 'text-rose-400';
  if (c.startsWith('✓') || c.startsWith('APPROVED') || c.startsWith('PASSED') || c.startsWith('COMPLETE')) return 'text-emerald-400';
  if (msg.type === 'question' && msg.to === 'Student') return 'text-neutral-100 text-[15px] font-medium';
  return 'text-neutral-300';
}

function renderMessage(msg: Message, activeAgent: string | null | undefined) {
  const fromCfg = getAgent(msg.from);
  const toCfg = getAgent(msg.to);
  const isActive = activeAgent === msg.from;

  if (msg.from === 'System') {
    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="flex items-center gap-3 py-2"
      >
        <div className="h-px flex-1 border-t border-dashed border-neutral-800" />
        <span className="shrink-0 font-mono text-[9px] uppercase tracking-[0.2em] text-neutral-700">{msg.content}</span>
        <div className="h-px flex-1 border-t border-dashed border-neutral-800" />
      </motion.div>
    );
  }

  if (msg.from === 'Student') {
    return (
      <motion.div
        initial={{ opacity: 0, x: 8 }}
        animate={{ opacity: 1, x: 0 }}
        className="flex items-start gap-3 py-2.5"
      >
        <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-neutral-800 font-mono text-[11px] font-bold text-neutral-300">
          Y
        </div>
        <div className="min-w-0 flex-1">
          <div className="mb-1 flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.18em]">
            <span className="text-neutral-300">You</span>
            <span className="text-neutral-700">→</span>
            <span style={{ color: toCfg.color }}>{msg.to}</span>
          </div>
          <p className="font-mono text-[13px] leading-relaxed text-neutral-200">{msg.content}</p>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex items-start gap-3 py-2.5"
    >
      <div className="mt-0.5 shrink-0">
        <BlobAvatar agent={msg.from} size={36} active={isActive} pulse={isActive} />
      </div>
      <div className="min-w-0 flex-1">
        <div className="mb-1 flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.18em]">
          <span style={{ color: fromCfg.color }}>{msg.from}</span>
          <span className="text-neutral-700">→</span>
          <span style={{ color: toCfg.color }}>{msg.to}</span>
        </div>
        <p className={cn('font-mono text-[13px] leading-relaxed', msgTextClass(msg))}>
          {msg.content}
        </p>
      </div>
    </motion.div>
  );
}

export default function CommunicationFeed({
  messages,
  activeAgent,
}: {
  messages: Message[];
  activeAgent?: string | null;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages]);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div
        ref={scrollRef}
        style={{ overflowAnchor: 'auto' } as CSSProperties}
        className="custom-scrollbar min-h-0 flex-1 overflow-y-auto px-5 pt-1"
      >
        {messages.length === 0 ? (
          <p className="py-6 font-mono text-[12px] text-neutral-700">
            Awaiting crew transmissions...
          </p>
        ) : (
          messages.map((msg, i) => (
            <Fragment key={msg.id}>
              {renderMessage(msg, activeAgent)}
              {i < messages.length - 1 && msg.from !== 'System' && (
                <div className="border-t border-dashed border-neutral-800/70" />
              )}
            </Fragment>
          ))
        )}
      </div>
    </div>
  );
}

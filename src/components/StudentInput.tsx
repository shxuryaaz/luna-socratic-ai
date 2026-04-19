import React, { useMemo, useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Send } from 'lucide-react';
import { cn } from '../lib/utils';

export type MissionQuestion = {
  text: string;
  agent: string;
  options?: { id: string; text: string }[];
} | null;

const MCQ_ORDER = ['a', 'b', 'c', 'd'] as const;

function sortMcqOptions(options: { id: string; text: string }[]) {
  const rank = (id: string) => {
    const i = MCQ_ORDER.indexOf(id.toLowerCase() as (typeof MCQ_ORDER)[number]);
    return i === -1 ? 99 : i;
  };
  return [...options].sort((x, y) => rank(x.id) - rank(y.id));
}

export default function StudentInput({
  active,
  question,
  onSubmit,
}: {
  active: boolean;
  question: MissionQuestion;
  onSubmit: (answer: string) => void;
}) {
  const [answer, setAnswer] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!answer.trim()) return;
    onSubmit(answer);
    setAnswer('');
  };

  const mcq = question?.options && question.options.length > 0;
  const orderedOptions = useMemo(
    () => (mcq ? sortMcqOptions(question!.options!) : []),
    [mcq, question]
  );

  const pickByKey = useCallback(
    (key: string) => {
      if (!mcq || !question || submitted) return;
      const k = key.toLowerCase();
      let id: string | null = null;
      if (k === '1' || k === 'a') id = orderedOptions[0]?.id ?? null;
      else if (k === '2' || k === 'b') id = orderedOptions[1]?.id ?? null;
      else if (k === '3' || k === 'c') id = orderedOptions[2]?.id ?? null;
      else if (k === '4' || k === 'd') id = orderedOptions[3]?.id ?? null;
      if (id) {
        setSubmitted(true);
        onSubmit(id);
        setTimeout(() => setSubmitted(false), 400);
      }
    },
    [mcq, question, orderedOptions, onSubmit, submitted]
  );

  useEffect(() => {
    if (!active || !mcq) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const k = e.key;
      if (['1', '2', '3', '4', 'a', 'b', 'c', 'd', 'A', 'B', 'C', 'D'].includes(k)) {
        e.preventDefault();
        pickByKey(k);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active, mcq, pickByKey]);

  const agentInitial = question?.agent?.slice(0, 1) ?? '?';

  return (
    <AnimatePresence>
      {active && question && (
        <motion.div
          initial={{ y: 16, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 16, opacity: 0 }}
          className="shrink-0 border-t border-neutral-700/80 bg-neutral-950 px-4 py-6"
        >
          <div className="mx-auto w-full max-w-3xl">
            {mcq ? (
              <div className="overflow-hidden rounded-xl border border-neutral-700/90 bg-neutral-900/40 shadow-lg shadow-black/40">
                <div className="flex items-center gap-2 border-b border-neutral-800 px-4 py-2.5">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full border border-neutral-600 bg-neutral-950 font-mono text-xs font-semibold text-neutral-200">
                    {agentInitial}
                  </span>
                  <div>
                    <p className="text-[10px] font-medium uppercase tracking-[0.2em] text-neutral-500">
                      {question.agent} asks
                    </p>
                  </div>
                </div>

                <div className="px-4 py-4">
                  <p className="text-base leading-relaxed text-neutral-100">{question.text}</p>
                </div>

                <motion.div
                  className="flex flex-col gap-2 px-4 pb-4"
                  initial="hidden"
                  animate="show"
                  variants={{
                    hidden: {},
                    show: {
                      transition: { staggerChildren: 0.05 },
                    },
                  }}
                >
                  {orderedOptions.map((opt, i) => (
                    <motion.div
                      key={opt.id}
                      variants={{
                        hidden: { opacity: 0, y: 6 },
                        show: { opacity: 1, y: 0 },
                      }}
                      transition={{ duration: 0.2 }}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          if (submitted) return;
                          setSubmitted(true);
                          onSubmit(opt.id);
                          setTimeout(() => setSubmitted(false), 400);
                        }}
                        className={cn(
                          'flex w-full items-start gap-4 rounded-lg border border-neutral-800 bg-neutral-950/80 px-4 py-3 text-left transition-colors',
                          'hover:border-neutral-500 hover:bg-neutral-900/50',
                          'active:border-neutral-400 active:bg-neutral-900'
                        )}
                      >
                        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-neutral-600 bg-neutral-950 font-mono text-sm font-medium text-neutral-400">
                          {MCQ_ORDER[i]?.toUpperCase() ?? opt.id.toUpperCase()}
                        </span>
                        <span className="flex-1 text-[15px] font-normal leading-snug text-neutral-200">{opt.text}</span>
                      </button>
                    </motion.div>
                  ))}
                </motion.div>

                <p className="border-t border-neutral-800 px-4 py-2 text-center text-[10px] text-neutral-600">
                  Press 1–4 or A–D to answer
                </p>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="relative">
                <textarea
                  autoFocus
                  value={answer}
                  onChange={(e) => setAnswer(e.target.value)}
                  placeholder="Type your answer…"
                  className="h-28 w-full resize-none rounded-lg border border-neutral-800 bg-neutral-950 p-4 pb-12 font-mono text-sm text-neutral-200 transition-colors focus:border-neutral-500 focus:outline-none"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleSubmit(e);
                    }
                  }}
                />
                <div className="absolute bottom-3 right-3 flex items-center gap-4">
                  <span className="font-mono text-[10px] text-neutral-600">{answer.length}</span>
                  <button
                    type="submit"
                    disabled={!answer.trim()}
                    className={cn(
                      'flex items-center gap-2 rounded-md border border-neutral-200 bg-neutral-100 px-4 py-1.5 text-xs font-medium text-neutral-950 transition-colors',
                      'hover:bg-white disabled:opacity-30'
                    )}
                  >
                    Send <Send size={12} strokeWidth={2} />
                  </button>
                </div>
              </form>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

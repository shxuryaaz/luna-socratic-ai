import { motion } from 'motion/react';
import { cn } from '../lib/utils';

export type MissionPipeline = {
  speckDiagnosed: boolean;
  novaQuestion: boolean;
  studentAnswered: boolean;
  patchApplied: boolean;
  pingVerified: boolean;
};

const STEPS: { key: keyof MissionPipeline; label: string; agent: string }[] = [
  { key: 'speckDiagnosed', label: 'Diagnosis',     agent: 'Speck'  },
  { key: 'novaQuestion',   label: 'Question asked', agent: 'Nova'   },
  { key: 'studentAnswered',label: 'Student replied',agent: 'You'    },
  { key: 'patchApplied',   label: 'Patch applied',  agent: 'Patch'  },
  { key: 'pingVerified',   label: 'Tests verified', agent: 'Ping'   },
];

export default function StatusPanel({
  status,
  bugsFixed,
  pipeline,
  isLive: _isLive,
}: {
  status: string;
  bugsFixed: number;
  pipeline: MissionPipeline;
  isLive?: boolean;
}) {
  const doneCount = STEPS.filter((s) => pipeline[s.key]).length;
  const pct = Math.round((doneCount / STEPS.length) * 100);
  const missionDone = bugsFixed > 0;

  return (
    <div className="flex flex-col gap-0 px-4 py-4">

      {/* Current status */}
      <div className="mb-5">
        <p className="mb-2 font-mono text-[10px] uppercase tracking-[0.2em] text-neutral-600">Status</p>
        <div className="flex items-start gap-2">
          <span className="mt-[5px] h-1.5 w-1.5 shrink-0 rounded-full bg-neutral-500" />
          <motion.p
            key={status}
            initial={{ opacity: 0.4 }}
            animate={{ opacity: 1 }}
            className="text-[13px] leading-snug text-neutral-300"
          >
            {status}
          </motion.p>
        </div>
      </div>

      {/* Progress bar */}
      <div className="mb-4">
        <div className="mb-2 flex items-center justify-between">
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-neutral-600">Progress</p>
          <span className={cn('font-mono text-[11px]', missionDone ? 'text-emerald-400' : 'text-neutral-500')}>
            {pct}%
          </span>
        </div>
        <div className="h-1 w-full overflow-hidden rounded-full bg-neutral-800">
          <motion.div
            className={cn('h-full rounded-full', missionDone ? 'bg-emerald-500' : 'bg-neutral-400')}
            initial={false}
            animate={{ width: `${pct}%` }}
            transition={{ duration: 0.4, ease: 'easeOut' }}
          />
        </div>
      </div>

      {/* Pipeline steps */}
      <div className="mb-5">
        <p className="mb-2.5 font-mono text-[10px] uppercase tracking-[0.2em] text-neutral-600">Pipeline</p>
        <ul className="flex flex-col gap-0">
          {STEPS.map((s, i) => {
            const done = pipeline[s.key];
            const isNext = !done && STEPS.slice(0, i).every((prev) => pipeline[prev.key]);
            return (
              <li
                key={s.key}
                className={cn(
                  'flex items-center gap-3 border-l-2 py-2 pl-3 transition-colors',
                  done
                    ? 'border-emerald-500/50'
                    : isNext
                    ? 'border-neutral-600'
                    : 'border-neutral-800/60'
                )}
              >
                <span
                  className={cn(
                    'flex h-4 w-4 shrink-0 items-center justify-center rounded-sm font-mono text-[9px]',
                    done
                      ? 'bg-emerald-500/15 text-emerald-400'
                      : isNext
                      ? 'bg-neutral-800 text-neutral-500'
                      : 'text-neutral-700'
                  )}
                >
                  {done ? '✓' : '·'}
                </span>
                <div className="min-w-0">
                  <p className={cn('text-[12px] leading-none', done ? 'text-neutral-300' : isNext ? 'text-neutral-500' : 'text-neutral-700')}>
                    {s.label}
                  </p>
                  <p className="mt-0.5 font-mono text-[10px] text-neutral-700">{s.agent}</p>
                </div>
              </li>
            );
          })}
        </ul>
      </div>

      {/* Bug counter */}
      <div className="rounded-lg border border-neutral-800/60 bg-neutral-900/30 px-3 py-2.5">
        <p className="mb-1 font-mono text-[10px] uppercase tracking-[0.2em] text-neutral-600">Bugs</p>
        <p className="font-mono text-2xl font-bold text-neutral-200">
          {bugsFixed}
          <span className="ml-1 text-sm font-normal text-neutral-600">/ 1</span>
        </p>
      </div>

    </div>
  );
}

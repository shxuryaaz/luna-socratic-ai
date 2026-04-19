import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../lib/utils';
import { greetAgent } from '../lib/voiceGreeting';
import { getAgent } from '../lib/agentConfig';
import BlobAvatar from './BlobAvatar';

const AGENTS = [
  { name: 'Nova',    role: 'Planner',  description: 'Asks Socratic questions' },
  { name: 'Speck',   role: 'Analyst',  description: 'Scans & diagnoses bugs'  },
  { name: 'Patch',   role: 'Fixer',    description: 'Writes the fix'           },
  { name: 'Crackle', role: 'Critic',   description: 'Validates code & logic'   },
  { name: 'Ping',    role: 'Tester',   description: 'Runs checks & closes out' },
];

export default function AgentPanel({
  activeAgent,
  messageCounts,
}: {
  activeAgent: string | null;
  messageCounts: Record<string, number>;
}) {
  return (
    <div className="flex flex-col">
      {AGENTS.map((agent) => {
        const isActive = activeAgent === agent.name;
        const count = messageCounts[agent.name] || 0;
        const cfg = getAgent(agent.name);

        return (
          <motion.button
            key={agent.name}
            type="button"
            onClick={() => void greetAgent(agent.name)}
            whileTap={{ scale: 0.98 }}
            className={cn(
              'group relative flex w-full items-center gap-2.5 px-3 py-2.5 text-left transition-colors duration-150',
              isActive ? 'bg-white/[0.04]' : 'hover:bg-white/[0.025]'
            )}
          >
            {/* Left active accent bar */}
            <AnimatePresence>
              {isActive && (
                <motion.div
                  initial={{ scaleY: 0 }}
                  animate={{ scaleY: 1 }}
                  exit={{ scaleY: 0 }}
                  className="absolute inset-y-0 left-0 w-[2px] origin-center rounded-r"
                  style={{ background: cfg.color }}
                />
              )}
            </AnimatePresence>

            {/* Avatar */}
            <BlobAvatar agent={agent.name} size={28} active={isActive} pulse={isActive} />

            {/* Text */}
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span
                  className={cn('text-[12px] font-medium leading-none transition-colors', isActive ? '' : 'text-neutral-400 group-hover:text-neutral-300')}
                  style={isActive ? { color: cfg.color } : undefined}
                >
                  {agent.name}
                </span>
                {isActive && (
                  <span className="flex items-center gap-[3px]">
                    {[0, 100, 200].map((delay) => (
                      <span
                        key={delay}
                        className="inline-block h-[3px] w-[3px] animate-bounce rounded-full"
                        style={{ background: cfg.color, animationDelay: `${delay}ms` }}
                      />
                    ))}
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-[10px] leading-none text-neutral-700">{cfg.role}</p>
            </div>

            {/* Message count */}
            {count > 0 && (
              <span
                className="shrink-0 font-mono text-[10px] tabular-nums"
                style={{ color: `${cfg.color}60` }}
              >
                {count}
              </span>
            )}
          </motion.button>
        );
      })}

      {/* Divider + hint */}
      <div className="mt-3 border-t border-neutral-800/50 pt-3 px-3">
        <p className="text-[10px] text-neutral-800">Click agent to hear intro</p>
      </div>
    </div>
  );
}

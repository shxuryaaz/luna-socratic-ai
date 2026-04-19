import { motion } from 'motion/react';

const AGENT_COLORS: Record<string, string> = {
  Nova: '#f5f5f5',
  Speck: '#d4d4d4',
  Patch: '#a3a3a3',
  Crackle: '#737373',
  Ping: '#e5e5e5',
};

/** One craft parked by the planet — idle bob near dock. */
export default function DockedRocket({
  agent,
  layoutW,
  layoutH,
}: {
  agent: string;
  layoutW: number;
  layoutH: number;
}) {
  const color = AGENT_COLORS[agent] || '#e5e5e5';
  const dockX = layoutW * 0.72;
  const dockY = layoutH * 0.44;
  const jitter = (agent in AGENT_COLORS ? Object.keys(AGENT_COLORS).indexOf(agent) : 0) * 6;

  return (
    <motion.div
      className="pointer-events-none absolute left-0 top-0 z-50"
      initial={{ x: dockX, y: dockY + jitter, rotate: -38 }}
      animate={{
        x: dockX,
        y: [dockY + jitter, dockY + jitter - 5, dockY + jitter],
        rotate: [-34, -30, -34],
      }}
      transition={{
        y: { duration: 2.4, repeat: Infinity, ease: 'easeInOut' },
        rotate: { duration: 2.4, repeat: Infinity, ease: 'easeInOut' },
      }}
    >
      <div className="relative flex items-center">
        <motion.div
          className="absolute right-full mr-1 h-2 w-9 origin-right rounded-full"
          style={{
            background: `linear-gradient(to left, ${color}, transparent)`,
          }}
          animate={{ scaleX: [1, 1.15, 1], opacity: [0.35, 0.55, 0.35] }}
          transition={{ duration: 0.2, repeat: Infinity }}
        />
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" className="rotate-90" aria-hidden>
          <path
            d="M12 3c0 0-4 6-4 11v4c0 2 2 4 4 4s4-2 4-4v-4c0-5-4-11-4-11z"
            fill={color}
          />
          <path d="M8 14L5 11V9h6v2l-3 3z" fill={color} opacity={0.7} />
          <path d="M16 14l3-3V9h-6v2l3 3z" fill={color} opacity={0.7} />
        </svg>
      </div>
    </motion.div>
  );
}

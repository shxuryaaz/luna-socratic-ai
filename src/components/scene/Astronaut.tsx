import { motion } from 'motion/react';

const AGENT_COLORS: Record<string, string> = {
  Nova: '#f5f5f5',
  Speck: '#d4d4d4',
  Patch: '#a3a3a3',
  Crackle: '#737373',
  Ping: '#e5e5e5',
};

export default function Astronaut({ agent, active }: { agent: string; active: boolean }) {
  const color = AGENT_COLORS[agent] || '#fff';
  const sway = agent.length % 2 === 0 ? 1 : -1;
  const swayDuration = 4 + (agent.charCodeAt(0) % 3);

  return (
    <motion.div
      initial={{ scale: 0, opacity: 0 }}
      animate={{ scale: 1, opacity: active ? 1 : 0.55 }}
      transition={{ duration: 0.4 }}
      className="flex flex-col items-center"
    >
      <motion.div
        className="relative flex h-7 w-7 items-center justify-center"
        animate={{
          y: [0, -2 * sway, 0, 1 * sway, 0],
          rotate: [0, sway * 2, 0, -sway * 2, 0],
        }}
        transition={{ duration: swayDuration, repeat: Infinity, ease: 'easeInOut' }}
      >
        {/* Glow — full intensity when active, dim pulse when idle */}
        <motion.div
          className="absolute inset-0 rounded-full blur-md"
          style={{ backgroundColor: color }}
          animate={
            active
              ? { opacity: [0.25, 0.55, 0.25], scale: [1, 1.18, 1] }
              : { opacity: [0.06, 0.12, 0.06], scale: [1, 1.05, 1] }
          }
          transition={{ duration: active ? 1.5 : 3, repeat: Infinity }}
        />

        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" className="relative z-10">
          {/* Suit body */}
          <rect x="4" y="6" width="16" height="14" rx="2" fill="#e5e5e5" />
          <rect x="6" y="20" width="4" height="4" fill="#e5e5e5" />
          <rect x="14" y="20" width="4" height="4" fill="#e5e5e5" />
          {/* Helmet */}
          <rect x="5" y="4" width="14" height="10" rx="4" fill={color} />
          <rect x="7" y="6" width="10" height="6" rx="2" fill="#262626" />
          {/* Visor reflection */}
          <rect x="13" y="7" width="2" height="1" fill="white" opacity={0.3} />
          {/* Patch detail */}
          <circle cx="16" cy="17" r="1.5" fill={color} />
        </svg>
      </motion.div>
    </motion.div>
  );
}

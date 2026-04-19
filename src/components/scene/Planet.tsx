import { motion } from 'motion/react';

export default function Planet({ progress = 0 }: { progress?: number }) {
  const radius = 68;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (progress / 100) * circumference;
  const showCracks = progress > 0;

  return (
    <div className="relative flex h-[140px] w-[140px] items-center justify-center">
      <motion.div
        className="absolute -inset-3 rounded-full"
        style={{ boxShadow: '0 0 40px 12px rgba(107,79,168,0.35)' }}
        animate={{ opacity: [0.35, 0.5, 0.35] }}
        transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
      />

      <div
        className="relative h-[140px] w-[140px] overflow-hidden rounded-full border border-violet-900/50"
        style={{
          background: showCracks
            ? 'radial-gradient(circle at 35% 30%, #7B5CB8 0%, #4A2A78 55%, #2A1548 100%)'
            : 'radial-gradient(circle at 35% 30%, #6B4FA8 0%, #3B2070 60%, #1A0D3A 100%)',
          boxShadow: 'inset -10px -12px 24px rgba(0,0,0,0.55)',
          transition: 'background 0.8s ease',
        }}
      >
        <div
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            backgroundImage: 'radial-gradient(#c4b5fd 1px, transparent 1px)',
            backgroundSize: '10px 10px',
          }}
        />

        <svg viewBox="0 0 140 140" className="absolute inset-0 h-full w-full overflow-visible">
          {showCracks && (
            <motion.path
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.9, ease: 'easeOut' }}
              d="M70 18 L68 45 L72 72 L70 100"
              fill="none"
              stroke="#C0392B"
              strokeWidth="2.5"
              strokeLinecap="round"
              style={{ filter: 'drop-shadow(0 0 3px #FF6B35)' }}
            />
          )}
          {progress > 45 && (
            <motion.path
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.8, ease: 'easeOut' }}
              d="M95 25 L82 55 L70 72 L52 88"
              fill="none"
              stroke="#C0392B"
              strokeWidth="2"
              strokeLinecap="round"
              style={{ filter: 'drop-shadow(0 0 3px #FF6B35)' }}
            />
          )}
        </svg>
      </div>

      <svg className="pointer-events-none absolute -rotate-90 h-[150px] w-[150px] overflow-visible">
        <circle cx="75" cy="75" r={radius} fill="transparent" stroke="rgba(155,121,216,0.05)" strokeWidth="5" />
        <motion.circle
          cx="75"
          cy="75"
          r={radius}
          fill="transparent"
          stroke="#9B79D8"
          strokeWidth="5"
          strokeDasharray={circumference}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: 1 }}
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}

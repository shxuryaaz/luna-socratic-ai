import { motion } from 'motion/react';

export default function Earth() {
  return (
    <div className="relative h-[90px] w-[90px]">
      <motion.div
        className="absolute -inset-2 rounded-full"
        style={{
          boxShadow: '0 0 35px 8px rgba(74,144,217,0.4)',
        }}
        animate={{ opacity: [0.4, 0.6, 0.4] }}
        transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
      />

      <div
        className="absolute inset-0 rounded-full"
        style={{
          background: 'radial-gradient(circle at 30% 30%, #4A90D9 0%, #1E3A6E 60%, #0A1A3A 100%)',
          boxShadow: 'inset -6px -8px 18px rgba(0,0,0,0.45)',
        }}
      />

      <motion.div
        className="relative h-full w-full overflow-hidden rounded-full border border-blue-900/40"
        style={{
          background: 'radial-gradient(circle at 30% 30%, #4A90D9 0%, #1E3A6E 60%, #0A1A3A 100%)',
        }}
        animate={{ rotate: 360 }}
        transition={{ duration: 80, repeat: Infinity, ease: 'linear' }}
      >
        <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full opacity-90" aria-hidden>
          <path
            d="M18,28 Q32,18 48,30 T82,26 Q92,42 72,58 T38,68 Q12,58 18,36 Z"
            fill="#5BA3C9"
            opacity={0.45}
          />
          <path
            d="M58,12 Q74,8 86,18 T78,42 Q62,38 58,22 Z"
            fill="#3D8BA8"
            opacity={0.5}
          />
          <path d="M8,78 Q28,84 44,74 T22,92 Z" fill="#4A9EC4" opacity={0.4} />
          <path
            d="M42,48 Q55,44 68,52 Q62,62 48,58 Q40,54 42,48 Z"
            fill="#2E7A96"
            opacity={0.35}
          />
          <ellipse cx="72" cy="38" rx="8" ry="5" fill="#6BC4E0" opacity={0.25} />
        </svg>
      </motion.div>

      {/* Launch pad markers */}
      <div
        className="pointer-events-none absolute inset-0 rounded-full"
        style={{
          boxShadow: '0 0 0 1px rgba(255,255,255,0.08)',
        }}
      />
    </div>
  );
}

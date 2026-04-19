import { motion } from 'motion/react';
import { getAgent } from '../lib/agentConfig';

interface Props {
  agent: string;
  size?: number;
  active?: boolean;
  pulse?: boolean;
}

export default function BlobAvatar({ agent, size = 36, active = false, pulse = false }: Props) {
  const cfg = getAgent(agent);
  const s = size;

  return (
    <div className="relative shrink-0" style={{ width: s, height: s }}>
      {(active || pulse) && (
        <motion.div
          className="absolute inset-0 rounded-full"
          style={{ boxShadow: `0 0 0 3px ${cfg.ring}, 0 0 16px 4px ${cfg.ring}` }}
          animate={{ opacity: [0.5, 1, 0.5] }}
          transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
        />
      )}
      <svg width={s} height={s} viewBox="0 0 40 40" fill="none">
        {/* blob body */}
        <ellipse cx="20" cy="22" rx="14" ry="13" fill={cfg.color} />
        {/* head */}
        <ellipse cx="20" cy="14" rx="11" ry="11" fill={cfg.color} />
        {/* eyes */}
        <circle cx="16" cy="13" r="2.8" fill="#0a0a0a" />
        <circle cx="24" cy="13" r="2.8" fill="#0a0a0a" />
        {/* eye shine */}
        <circle cx="15" cy="12" r="1.1" fill="white" opacity="0.75" />
        <circle cx="23" cy="12" r="1.1" fill="white" opacity="0.75" />
        {/* small smile */}
        <path d="M17 17.5 Q20 19.5 23 17.5" stroke="#0a0a0a" strokeWidth="1.2" strokeLinecap="round" fill="none" opacity="0.6" />
        {/* agent-specific small emblem */}
        {agent === 'Speck' && (
          <circle cx="27" cy="28" r="4" fill="#1e3a5f" stroke={cfg.color} strokeWidth="1.2" />
        )}
        {agent === 'Patch' && (
          <rect x="23" y="25" width="8" height="6" rx="1.5" fill="#7c2d12" stroke={cfg.color} strokeWidth="1.2" />
        )}
        {agent === 'Crackle' && (
          <path d="M22 26 L26 26 L24 31 L28 31" stroke={cfg.color} strokeWidth="1.5" strokeLinecap="round" fill="none" />
        )}
        {agent === 'Ping' && (
          <circle cx="26" cy="28" r="4" fill="#064e3b" stroke={cfg.color} strokeWidth="1.2" />
        )}
        {agent === 'Nova' && (
          <polygon points="20,24 22,28 26,28 23,31 24,35 20,32 16,35 17,31 14,28 18,28" fill="#404040" stroke={cfg.color} strokeWidth="0.8" opacity="0.7" />
        )}
      </svg>
    </div>
  );
}

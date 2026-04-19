import { useMemo, type CSSProperties } from 'react';
import { motion } from 'motion/react';

const AGENT_COLORS: Record<string, string> = {
  Nova: '#f5f5f5',
  Speck: '#d4d4d4',
  Patch: '#a3a3a3',
  Crackle: '#737373',
  Ping: '#e5e5e5',
};

const LAUNCHPADS: Record<string, { x: number; y: number; angle: number }> = {
  Nova: { x: 45, y: -20, angle: -30 },
  Speck: { x: 50, y: 0, angle: 0 },
  Patch: { x: 45, y: 20, angle: 30 },
  Crackle: { x: 35, y: 35, angle: 50 },
  Ping: { x: 45, y: -35, angle: -50 },
};

const DELAYS: Record<string, number> = {
  Nova: 0,
  Speck: 0.3,
  Patch: 0.6,
  Crackle: 0.9,
  Ping: 1.2,
};

function launchPoint(agent: string, w: number, h: number) {
  const lp = LAUNCHPADS[agent];
  const earthCx = w * 0.12;
  const earthCy = h * 0.5;
  return {
    x: earthCx + lp.x * (w / 800),
    y: earthCy + lp.y * (h / 400),
    angle: lp.angle,
  };
}

function flightPath(agent: string, w: number, h: number): string {
  const { x: sx, y: sy } = launchPoint(agent, w, h);
  const ex = w * 0.82;
  const ey = h * 0.5;
  switch (agent) {
    case 'Nova':
      return `M ${sx},${sy} C ${w * 0.35},${h * 0.22} ${w * 0.55},${h * 0.22} ${ex},${ey}`;
    case 'Speck':
      return `M ${sx},${sy} C ${w * 0.38},${h * 0.32} ${w * 0.58},${h * 0.32} ${ex},${ey}`;
    case 'Patch':
      return `M ${sx},${sy} C ${w * 0.35},${h * 0.5} ${w * 0.58},${h * 0.5} ${ex},${ey}`;
    case 'Crackle':
      return `M ${sx},${sy} C ${w * 0.3},${h * 0.56} ${w * 0.65},${h * 0.56} ${ex},${ey}`;
    case 'Ping':
      return `M ${sx},${sy} C ${w * 0.28},${h * 0.38} ${w * 0.52},${h * 0.38} ${ex},${ey}`;
    default:
      return `M ${sx},${sy} C ${w * 0.38},${h * 0.32} ${w * 0.58},${h * 0.32} ${ex},${ey}`;
  }
}

export default function Rocket({
  agent,
  scene,
  layoutW,
  layoutH,
}: {
  agent: string;
  scene: string;
  layoutW: number;
  layoutH: number;
}) {
  const color = AGENT_COLORS[agent] || '#fff';
  const isFlying = scene === 'space';
  const atPad = scene === 'earth' || scene === 'launch';

  const lp = launchPoint(agent, layoutW, layoutH);
  const path = useMemo(() => flightPath(agent, layoutW, layoutH), [agent, layoutW, layoutH]);
  const pathCss = `path('${path}')`;

  const body = (
    <div className="relative flex items-center">
      {(isFlying || atPad) && (
        <motion.div
          className="absolute right-full mr-1 h-2 w-10 origin-right rounded-full"
          style={{
            background: `linear-gradient(to left, ${color}, transparent)`,
          }}
          animate={isFlying ? { scaleX: [1, 1.35, 1], opacity: [0.5, 0.85, 0.5] } : { opacity: 0.35 }}
          transition={isFlying ? { duration: 0.12, repeat: Infinity } : {}}
        />
      )}

      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" className="rotate-90" aria-hidden>
        <path d="M12 3c0 0-4 6-4 11v4c0 2 2 4 4 4s4-2 4-4v-4c0-5-4-11-4-11z" fill={color} />
        <path d="M8 14L5 11V9h6v2l-3 3z" fill={color} opacity={0.7} />
        <path d="M16 14l3-3V9h-6v2l3 3z" fill={color} opacity={0.7} />
      </svg>
    </div>
  );

  if (isFlying) {
    return (
      <motion.div
        key={`fly-${agent}`}
        className="pointer-events-none absolute left-0 top-0 z-50"
        style={
          {
            offsetPath: pathCss,
            offsetRotate: 'auto',
          } as CSSProperties
        }
        initial={{ offsetDistance: '0%' }}
        animate={{ offsetDistance: '100%' }}
        transition={{
          offsetDistance: { duration: 2.2, delay: DELAYS[agent] ?? 0, ease: 'easeInOut' },
        }}
      >
        {body}
      </motion.div>
    );
  }

  return (
    <motion.div
      className="pointer-events-none absolute left-0 top-0 z-50"
      initial={{ x: lp.x, y: lp.y, rotate: lp.angle }}
      animate={{ x: lp.x, y: lp.y, rotate: lp.angle }}
    >
      {body}
    </motion.div>
  );
}

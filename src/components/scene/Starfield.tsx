import { useMemo } from 'react';
import { motion } from 'motion/react';

type Layer = 'far' | 'mid' | 'near';

function makeStars(
  count: number,
  layer: Layer
): { id: string; x: number; y: number; size: number; opacity: number; delay: number; drift: number }[] {
  return Array.from({ length: count }).map((_, i) => ({
    id: `${layer}-${i}`,
    x: Math.random() * 100,
    y: Math.random() * 100,
    size:
      layer === 'near' ? 2 + Math.random()
      : layer === 'mid' ? 1.2 + Math.random() * 0.5
      : 0.8 + Math.random() * 0.4,
    opacity:
      layer === 'near' ? 0.55 + Math.random() * 0.35
      : layer === 'mid' ? 0.35 + Math.random() * 0.25
      : 0.2 + Math.random() * 0.2,
    delay: Math.random() * 5,
    drift: layer === 'near' ? 28 : layer === 'mid' ? 16 : 6,
  }));
}

export default function Starfield({ active }: { active: boolean }) {
  const far = useMemo(() => makeStars(100, 'far'), []);
  const mid = useMemo(() => makeStars(70, 'mid'), []);
  const near = useMemo(() => makeStars(30, 'near'), []);
  const bright = useMemo(
    () =>
      Array.from({ length: 5 }).map((_, i) => ({
        id: `bright-${i}`,
        x: 10 + Math.random() * 80,
        y: Math.random() * 100,
        delay: Math.random() * 4,
      })),
    []
  );

  return (
    <motion.div
      className="pointer-events-none absolute inset-0 overflow-hidden"
      initial={{ opacity: 0 }}
      animate={{ opacity: active ? 1 : 0.15 }}
      transition={{ duration: 1.2 }}
    >
      {/* Far — barely drifts */}
      <motion.div
        className="absolute inset-0"
        animate={{ x: active ? [-3, 0, -3] : 0 }}
        transition={{ duration: 120, repeat: Infinity, ease: 'linear' }}
      >
        {far.map((star) => (
          <div
            key={star.id}
            className="star-twinkle absolute rounded-full bg-white"
            style={{
              left: `${star.x}%`,
              top: `${star.y}%`,
              width: `${star.size}px`,
              height: `${star.size}px`,
              opacity: star.opacity,
              animationDelay: `${star.delay}s`,
              animationDuration: `${2.5 + (star.id.charCodeAt(0) % 5) * 0.2}s`,
            }}
          />
        ))}
      </motion.div>

      {/* Mid */}
      <motion.div
        className="absolute inset-0"
        animate={{ x: active ? [-12, 0, -12] : 0 }}
        transition={{ duration: 90, repeat: Infinity, ease: 'linear' }}
      >
        {mid.map((star) => (
          <div
            key={star.id}
            className="star-twinkle absolute rounded-full bg-white"
            style={{
              left: `${star.x}%`,
              top: `${star.y}%`,
              width: `${star.size}px`,
              height: `${star.size}px`,
              opacity: star.opacity,
              animationDelay: `${star.delay}s`,
            }}
          />
        ))}
      </motion.div>

      {/* Near — faster parallax */}
      <motion.div
        className="absolute inset-0"
        animate={{ x: active ? [-24, 0, -24] : 0 }}
        transition={{ duration: 55, repeat: Infinity, ease: 'linear' }}
      >
        {near.map((star) => (
          <div
            key={star.id}
            className="star-twinkle absolute rounded-full bg-white"
            style={{
              left: `${star.x}%`,
              top: `${star.y}%`,
              width: `${star.size}px`,
              height: `${star.size}px`,
              opacity: star.opacity,
              animationDelay: `${star.delay}s`,
            }}
          />
        ))}
      </motion.div>

      {/* Bright stars */}
      {bright.map((b) => (
        <div
          key={b.id}
          className="star-twinkle absolute rounded-full bg-white"
          style={{
            left: `${b.x}%`,
            top: `${b.y}%`,
            width: '4px',
            height: '4px',
            opacity: 0.95,
            boxShadow: '0 0 10px 2px rgba(255,255,255,0.85)',
            animationDelay: `${b.delay}s`,
          }}
        />
      ))}

      <style>{`
        @keyframes starTwinkle {
          0%, 100% { transform: scale(1); filter: brightness(1); }
          50% { transform: scale(0.85); filter: brightness(0.45); }
        }
        .star-twinkle {
          animation: starTwinkle 2.8s ease-in-out infinite;
        }
      `}</style>
    </motion.div>
  );
}

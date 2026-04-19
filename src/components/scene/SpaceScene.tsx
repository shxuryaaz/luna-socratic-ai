import { Fragment, useRef, useState, useLayoutEffect } from 'react';
import { motion } from 'motion/react';
import Starfield from './Starfield';
import Earth from './Earth';
import Planet from './Planet';
import Rocket from './Rocket';
import Astronaut from './Astronaut';

type Scene = "earth" | "launch" | "space" | "planet";

export default function SpaceScene({ scene, activeAgent, progress }: { scene: Scene, activeAgent: string | null, progress: number }) {
  const agents = ["Nova", "Speck", "Patch", "Crackle", "Ping"];
  const sceneRef = useRef<HTMLDivElement>(null);
  const [layout, setLayout] = useState<{ w: number; h: number }>({ w: 800, h: 360 });

  useLayoutEffect(() => {
    const el = sceneRef.current;
    if (!el) return;
    const update = () => {
      const r = el.getBoundingClientRect();
      setLayout({ w: Math.max(r.width, 1), h: Math.max(r.height, 1) });
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Exact positions relative to planet center (radius 70px)
  const ASTRONAUT_POSITIONS: Record<string, { x: number, y: number }> = {
    Nova:    { x: 0,   y: -45 },
    Speck:   { x: 35,  y: -25 },
    Patch:   { x: 50,  y: 10 },
    Crackle: { x: 30,  y: 40 },
    Ping:    { x: -30, y: 40 }
  };

  return (
    <div ref={sceneRef} className="absolute inset-0 overflow-hidden bg-neutral-950">
      <motion.div
        className="absolute inset-0 bg-gradient-to-b from-neutral-900 to-neutral-950"
        animate={{ opacity: scene === "earth" || scene === "launch" ? 1 : 0 }}
        transition={{ duration: 0.8 }}
      />
      <motion.div
        className="absolute inset-0 bg-neutral-950"
        animate={{ opacity: scene === "space" || scene === "planet" ? 1 : 0 }}
        transition={{ duration: 0.8 }}
      />

      {/* Nebula depth layer */}
      <motion.div
        className="pointer-events-none absolute inset-0"
        animate={{ opacity: scene === 'space' || scene === 'planet' ? 1 : 0 }}
        transition={{ duration: 1.2 }}
        style={{
          background:
            'radial-gradient(ellipse 60% 40% at 75% 50%, rgba(67,40,120,0.14) 0%, transparent 70%), radial-gradient(ellipse 40% 50% at 18% 50%, rgba(20,50,100,0.11) 0%, transparent 60%)',
        }}
      />

      <Starfield active={scene === 'launch' || scene === 'space' || scene === 'planet'} />

      {/* Camera Wrapper (Scale & Translation) */}
      <motion.div
        className="relative h-full w-full overflow-hidden"
        animate={{
          scale: scene === 'launch' ? 1.02 : 1,
          x: scene === 'space' ? -20 : scene === 'planet' ? -40 : 0,
        }}
        transition={{ duration: 1.2, ease: 'easeInOut' }}
      >
        {/* Earth (left ~12%) */}
        <div className="absolute top-1/2 left-[12%] -translate-y-1/2 -translate-x-1/2">
          <Earth />
        </div>

        {/* Planet (right ~12%) */}
        <motion.div
          animate={{
            opacity: scene === 'planet' ? 1 : scene === 'space' ? 0.35 : 0,
          }}
          transition={{ duration: 1 }}
          className="absolute top-1/2 right-[12%] -translate-y-1/2 translate-x-1/2"
        >
          <div className="relative">
            <Planet progress={progress} />
            
            {/* Astronaut Deployment */}
            {scene === 'planet' && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                {agents.map((agent) => {
                  const pos = ASTRONAUT_POSITIONS[agent];
                  const isActive = activeAgent === agent;

                  return (
                    <div
                      key={agent}
                      className="absolute"
                      style={{
                        transform: `translate(${pos.x}px, ${pos.y}px)`,
                      }}
                    >
                      <Astronaut agent={agent} active={isActive} />
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </motion.div>

        {/* Rockets fly during earth/launch/space — hidden once crew is on the surface */}
        {scene !== 'planet' && (
          <div className="absolute inset-0 pointer-events-none">
            {agents.map((agent) => (
              <Fragment key={agent}>
                <Rocket agent={agent} scene={scene} layoutW={layout.w} layoutH={layout.h} />
              </Fragment>
            ))}
          </div>
        )}

        {/* Launch Flash */}
        {scene === 'launch' && (
          <motion.div 
            className="absolute inset-0 bg-white pointer-events-none"
            initial={{ opacity: 0 }}
            animate={{ opacity: [0, 0.3, 0] }}
            transition={{ duration: 0.2 }}
          />
        )}
      </motion.div>
    </div>
  );
}

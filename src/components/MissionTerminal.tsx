import { useEffect, useRef } from 'react';

export default function MissionTerminal({ lines }: { lines: string[] }) {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [lines]);

  return (
    <div className="custom-scrollbar h-full overflow-y-auto px-4 py-2.5">
      {lines.length === 0 ? (
        <span className="font-mono text-[11px] text-neutral-700">Waiting for events…</span>
      ) : (
        <div className="flex flex-col gap-0.5">
          {lines.map((line, i) => (
            <div
              key={`${i}-${line.slice(0, 20)}`}
              className="border-l border-neutral-800 pl-2.5 font-mono text-[11px] leading-relaxed text-neutral-500 whitespace-pre-wrap break-words"
            >
              {line}
            </div>
          ))}
        </div>
      )}
      <div ref={bottomRef} />
    </div>
  );
}

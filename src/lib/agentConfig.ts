export interface AgentMeta {
  color: string;          // hex for inline SVG
  tailwind: string;       // text-* class
  bg: string;             // bg-* class
  border: string;         // border-* class
  ring: string;           // ring/shadow color for active glow
  role: string;
}

export const AGENT_CONFIG: Record<string, AgentMeta> = {
  Nova:    { color: '#e5e5e5', tailwind: 'text-neutral-100',  bg: 'bg-neutral-200',  border: 'border-neutral-400',  ring: 'rgba(229,229,229,0.25)', role: 'Planner'  },
  Speck:   { color: '#60a5fa', tailwind: 'text-blue-400',     bg: 'bg-blue-500',     border: 'border-blue-500',     ring: 'rgba(96,165,250,0.3)',   role: 'Analyst'  },
  Patch:   { color: '#fb923c', tailwind: 'text-orange-400',   bg: 'bg-orange-500',   border: 'border-orange-500',   ring: 'rgba(251,146,60,0.3)',   role: 'Fixer'    },
  Crackle: { color: '#fb7185', tailwind: 'text-rose-400',     bg: 'bg-rose-500',     border: 'border-rose-500',     ring: 'rgba(251,113,133,0.3)',  role: 'Critic'   },
  Ping:    { color: '#34d399', tailwind: 'text-emerald-400',  bg: 'bg-emerald-500',  border: 'border-emerald-500',  ring: 'rgba(52,211,153,0.3)',   role: 'Tester'   },
  Student: { color: '#a3a3a3', tailwind: 'text-neutral-300',  bg: 'bg-neutral-600',  border: 'border-neutral-500',  ring: 'rgba(163,163,163,0.2)', role: 'Student'  },
  System:  { color: '#525252', tailwind: 'text-neutral-500',  bg: 'bg-neutral-800',  border: 'border-neutral-700',  ring: 'transparent',           role: 'System'   },
};

export const getAgent = (name: string): AgentMeta =>
  AGENT_CONFIG[name] ?? AGENT_CONFIG['System'];

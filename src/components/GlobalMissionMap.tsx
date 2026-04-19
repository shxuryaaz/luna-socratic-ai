import { useEffect, useRef, useState } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { getSocket } from '../lib/socket';

interface SessionMapEntry {
  session_id: string;
  student_id: string;
  lat: number;
  lng: number;
  city: string;
  country: string;
  status: string;
  github_url: string;
  started_at: string;
  isDemo?: boolean;
}

const DEMO_POOL: Omit<SessionMapEntry, 'session_id' | 'started_at' | 'status' | 'isDemo'>[] = [
  { student_id: 'alex_k', lat: 37.7749, lng: -122.4194, city: 'San Francisco', country: 'United States', github_url: 'https://github.com/demo/broken-planet' },
  { student_id: 'priya_m', lat: 51.5074, lng: -0.1278, city: 'London', country: 'United Kingdom', github_url: 'https://github.com/demo/broken-planet' },
  { student_id: 'yuto_s', lat: 35.6762, lng: 139.6503, city: 'Tokyo', country: 'Japan', github_url: 'https://github.com/demo/broken-planet' },
  { student_id: 'claire_d', lat: 48.8566, lng: 2.3522, city: 'Paris', country: 'France', github_url: 'https://github.com/demo/broken-planet' },
  { student_id: 'felix_w', lat: 52.5200, lng: 13.4050, city: 'Berlin', country: 'Germany', github_url: 'https://github.com/demo/broken-planet' },
  { student_id: 'mei_l', lat: 1.3521, lng: 103.8198, city: 'Singapore', country: 'Singapore', github_url: 'https://github.com/demo/broken-planet' },
  { student_id: 'liam_o', lat: -33.8688, lng: 151.2093, city: 'Sydney', country: 'Australia', github_url: 'https://github.com/demo/broken-planet' },
  { student_id: 'arjun_r', lat: 19.0760, lng: 72.8777, city: 'Mumbai', country: 'India', github_url: 'https://github.com/demo/broken-planet' },
  { student_id: 'sophie_t', lat: 43.6532, lng: -79.3832, city: 'Toronto', country: 'Canada', github_url: 'https://github.com/demo/broken-planet' },
  { student_id: 'ivan_p', lat: 55.7558, lng: 37.6173, city: 'Moscow', country: 'Russia', github_url: 'https://github.com/demo/broken-planet' },
  { student_id: 'amara_b', lat: -1.2921, lng: 36.8219, city: 'Nairobi', country: 'Kenya', github_url: 'https://github.com/demo/broken-planet' },
  { student_id: 'lucas_f', lat: -23.5505, lng: -46.6333, city: 'São Paulo', country: 'Brazil', github_url: 'https://github.com/demo/broken-planet' },
  { student_id: 'hana_j', lat: 37.5665, lng: 126.9780, city: 'Seoul', country: 'South Korea', github_url: 'https://github.com/demo/broken-planet' },
  { student_id: 'omar_z', lat: 30.0444, lng: 31.2357, city: 'Cairo', country: 'Egypt', github_url: 'https://github.com/demo/broken-planet' },
  { student_id: 'nina_v', lat: 59.9311, lng: 30.3609, city: 'St. Petersburg', country: 'Russia', github_url: 'https://github.com/demo/broken-planet' },
  { student_id: 'carlos_m', lat: 19.4326, lng: -99.1332, city: 'Mexico City', country: 'Mexico', github_url: 'https://github.com/demo/broken-planet' },
  { student_id: 'aisha_k', lat: 25.2048, lng: 55.2708, city: 'Dubai', country: 'UAE', github_url: 'https://github.com/demo/broken-planet' },
  { student_id: 'tom_n', lat: 40.7128, lng: -74.0060, city: 'New York', country: 'United States', github_url: 'https://github.com/demo/broken-planet' },
  { student_id: 'sara_h', lat: 59.3293, lng: 18.0686, city: 'Stockholm', country: 'Sweden', github_url: 'https://github.com/demo/broken-planet' },
  { student_id: 'ravi_g', lat: 12.9716, lng: 77.5946, city: 'Bangalore', country: 'India', github_url: 'https://github.com/demo/broken-planet' },
];

function createPulseIcon(color: string, delay: number) {
  return L.divIcon({
    className: '',
    html: `
      <div style="position:relative;width:28px;height:28px;display:flex;align-items:center;justify-content:center;">
        <div style="
          position:absolute;
          width:28px;height:28px;
          border-radius:50%;
          background:${color}20;
          animation:luna-ping 2s cubic-bezier(0,0,0.2,1) ${delay}s infinite;
        "></div>
        <div style="
          position:absolute;
          width:20px;height:20px;
          border-radius:50%;
          background:${color}12;
          animation:luna-ping 2s cubic-bezier(0,0,0.2,1) ${delay + 0.3}s infinite;
        "></div>
        <div style="
          position:relative;
          width:10px;height:10px;
          border-radius:50%;
          background:${color};
          box-shadow:0 0 10px ${color}cc, 0 0 20px ${color}44;
        "></div>
      </div>
    `,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    popupAnchor: [0, -16],
  });
}

function FitBounds({ sessions }: { sessions: SessionMapEntry[] }) {
  const map = useMap();
  const fitted = useRef(false);
  useEffect(() => {
    if (fitted.current || sessions.length === 0) return;
    fitted.current = true;
    if (sessions.length === 1) {
      map.setView([sessions[0].lat, sessions[0].lng], 4);
    } else {
      const bounds = L.latLngBounds(sessions.map((s) => [s.lat, s.lng]));
      map.fitBounds(bounds, { padding: [80, 80], maxZoom: 5 });
    }
  }, [sessions, map]);
  return null;
}

function randomBetween(min: number, max: number) {
  return min + Math.random() * (max - min);
}

export default function GlobalMissionMap() {
  const [realSessions, setRealSessions] = useState<SessionMapEntry[]>([]);
  const [demoSessions, setDemoSessions] = useState<SessionMapEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const demoTimersRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  // Seed initial demo blips — stagger them so they don't all appear at once
  useEffect(() => {
    const shuffled = [...DEMO_POOL].sort(() => Math.random() - 0.5);
    // Start with 6–10 visible immediately (staggered), then keep cycling
    const initialCount = Math.floor(randomBetween(6, 11));

    shuffled.slice(0, initialCount).forEach((entry, i) => {
      const t = setTimeout(() => {
        const id = `demo-${entry.student_id}-${Date.now()}`;
        setDemoSessions((prev) => [
          ...prev,
          { ...entry, session_id: id, status: 'active', started_at: new Date().toISOString(), isDemo: true },
        ]);
      }, i * 400);
      demoTimersRef.current.push(t);
    });

    // Continuously add/remove random demo blips
    function scheduleCycle() {
      const delay = randomBetween(3000, 8000);
      const t = setTimeout(() => {
        const action = Math.random();
        if (action < 0.55) {
          // Add a new random blip
          const pick = shuffled[Math.floor(Math.random() * shuffled.length)];
          const id = `demo-${pick.student_id}-${Date.now()}`;
          setDemoSessions((prev) => {
            if (prev.length >= 14) return prev;
            return [...prev, { ...pick, session_id: id, status: 'active', started_at: new Date().toISOString(), isDemo: true }];
          });
        } else {
          // Remove the oldest demo blip
          setDemoSessions((prev) => {
            if (prev.length <= 4) return prev;
            return prev.slice(1);
          });
        }
        scheduleCycle();
      }, delay);
      demoTimersRef.current.push(t);
    }
    scheduleCycle();

    return () => { demoTimersRef.current.forEach(clearTimeout); };
  }, []);

  // Fetch real sessions
  useEffect(() => {
    fetch('/api/sessions/map')
      .then((r) => r.json())
      .then((data: SessionMapEntry[]) => { setRealSessions(data); setLoading(false); })
      .catch(() => setLoading(false));

    const socket = getSocket();
    const onStart = (entry: SessionMapEntry) => {
      setRealSessions((prev) => prev.find((s) => s.session_id === entry.session_id) ? prev : [...prev, entry]);
    };
    socket.on('map_session_start', onStart);
    return () => { socket.off('map_session_start', onStart); };
  }, []);

  const allSessions = [...realSessions, ...demoSessions];
  const totalCount = allSessions.length;

  const goTA = () => { window.location.hash = '#ta'; };
  const goHome = () => { window.location.hash = ''; window.location.reload(); };

  return (
    <div className="relative flex h-screen flex-col bg-neutral-950 text-neutral-100">
      <style>{`
        @keyframes luna-ping {
          0% { transform: scale(1); opacity: 0.8; }
          70%, 100% { transform: scale(3); opacity: 0; }
        }
        .leaflet-popup-content-wrapper {
          background: #0a0a0a !important;
          border: 1px solid #262626 !important;
          border-radius: 8px !important;
          box-shadow: 0 8px 32px rgba(0,0,0,0.8) !important;
          color: #f5f5f5 !important;
        }
        .leaflet-popup-content { margin: 0 !important; }
        .leaflet-popup-tip { background: #0a0a0a !important; }
        .leaflet-popup-close-button { color: #525252 !important; top: 6px !important; right: 8px !important; }
        .leaflet-container { background: #050505; }
        .leaflet-control-zoom { display: none; }
      `}</style>

      {/* Header */}
      <header className="relative z-10 flex h-11 shrink-0 items-center justify-between border-b border-neutral-800/80 bg-neutral-950 px-5">
        <div className="flex items-center gap-3">
          <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.3em] text-white/30">LUNA</span>
          <span className="h-3 w-px bg-white/10" />
          <span className="text-[13px] font-medium text-white/70">Mission Control Map</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="flex items-center gap-2 rounded border border-neutral-800 px-3 py-1 font-mono text-[11px] text-neutral-400">
            <span className="relative flex h-1.5 w-1.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-40" />
              <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-500" />
            </span>
            {totalCount} active {totalCount === 1 ? 'mission' : 'missions'}
          </span>
          <button type="button" onClick={goTA}
            className="rounded border border-neutral-800 px-3 py-1 font-mono text-[11px] text-neutral-400 transition-colors hover:border-neutral-600 hover:text-neutral-200">
            TA Overview
          </button>
          <button type="button" onClick={goHome}
            className="rounded border border-neutral-800 px-3 py-1 font-mono text-[11px] text-neutral-400 transition-colors hover:border-neutral-600 hover:text-neutral-200">
            ← Home
          </button>
        </div>
      </header>

      {/* Map */}
      <div className="relative flex-1 overflow-hidden">
        {loading && demoSessions.length === 0 ? (
          <div className="flex h-full items-center justify-center">
            <p className="animate-pulse font-mono text-sm text-neutral-600">Loading mission map…</p>
          </div>
        ) : (
          <MapContainer
            center={[20, 10]}
            zoom={2}
            minZoom={2}
            maxZoom={10}
            style={{ height: '100%', width: '100%' }}
            zoomControl={false}
            attributionControl={false}
          >
            <TileLayer
              url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
              attribution='&copy; CARTO'
            />
            <FitBounds sessions={allSessions} />

            {allSessions.map((s, i) => {
              const isReal = !s.isDemo;
              const color = isReal ? '#22c55e' : '#6366f1';
              const delay = (i * 0.17) % 1.8;
              return (
                <Marker
                  key={s.session_id}
                  position={[s.lat, s.lng]}
                  icon={createPulseIcon(color, delay)}
                >
                  <Popup>
                    <div style={{ minWidth: 170, padding: '10px 12px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                        <div style={{ width: 7, height: 7, borderRadius: '50%', background: color, boxShadow: `0 0 6px ${color}` }} />
                        <span style={{ color: '#f5f5f5', fontWeight: 600, fontSize: 13 }}>{s.student_id}</span>
                        {s.isDemo && (
                          <span style={{ color: '#525252', fontSize: 9, fontFamily: 'monospace', marginLeft: 'auto' }}>demo</span>
                        )}
                      </div>
                      <p style={{ color: '#a3a3a3', fontSize: 11, margin: '0 0 4px' }}>{s.city}, {s.country}</p>
                      <p style={{ color: '#404040', fontSize: 10, margin: 0 }}>
                        {new Date(s.started_at).toLocaleTimeString()}
                      </p>
                    </div>
                  </Popup>
                </Marker>
              );
            })}
          </MapContainer>
        )}

        {/* Legend */}
        <div className="absolute bottom-6 left-6 z-[1000] flex flex-col gap-2 rounded border border-neutral-800 bg-neutral-950/90 p-3 backdrop-blur">
          <p className="font-mono text-[9px] uppercase tracking-widest text-neutral-600">Legend</p>
          <div className="flex items-center gap-2">
            <div className="h-2.5 w-2.5 rounded-full bg-emerald-500 shadow-[0_0_6px_#22c55e88]" />
            <span className="font-mono text-[10px] text-neutral-400">Live session</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="h-2.5 w-2.5 rounded-full bg-indigo-500 shadow-[0_0_6px_#6366f188]" />
            <span className="font-mono text-[10px] text-neutral-400">Global activity</span>
          </div>
        </div>

        {/* Live ticker bottom-right */}
        <div className="absolute bottom-6 right-6 z-[1000] flex flex-col items-end gap-1">
          <p className="font-mono text-[9px] uppercase tracking-widest text-neutral-700">Students debugging now</p>
          <p className="font-mono text-3xl font-bold text-neutral-200">{totalCount}</p>
          <p className="font-mono text-[10px] text-neutral-600">worldwide</p>
        </div>
      </div>
    </div>
  );
}

import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

/** StrictMode disabled: it remounts analysis/mission views and drops socket-driven state mid-flow. */
createRoot(document.getElementById('root')!).render(<App />);

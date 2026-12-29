import { createRoot } from 'react-dom/client';
import BackdropApp from './BackdropApp.tsx';
import './index.css';

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}

createRoot(document.getElementById('root')!).render(<BackdropApp />);

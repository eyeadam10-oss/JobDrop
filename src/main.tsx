import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Apply the saved theme before first paint so dark mode never flashes.
const saved = localStorage.getItem('localbridge.theme');
if (saved && JSON.parse(saved) === 'dark') {
  document.documentElement.classList.add('dark');
}
else {
  document.documentElement.classList.remove('dark');
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);

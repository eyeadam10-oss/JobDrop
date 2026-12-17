import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import AuthProvider from './auth/AuthProvider';
import SetupNotice from './features/setup/SetupNotice';
import { applyTheme } from './hooks/useTheme';
import { isSupabaseConfigured } from './lib/supabase';
import './index.css';

// Apply the saved theme before the first paint so dark mode never flashes.
applyTheme();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {isSupabaseConfigured ? (
      <AuthProvider>
        <App />
      </AuthProvider>
    ) : (
      <SetupNotice />
    )}
  </StrictMode>,
);

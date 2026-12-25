import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/inter';
import '@fontsource-variable/fraunces';
import '@fontsource-variable/fraunces/wght-italic.css';
import '@fontsource-variable/jetbrains-mono';
import App from './App.tsx';
import AuthProvider from './auth/AuthProvider';
import SetupNotice from './features/setup/SetupNotice';
import { isSupabaseConfigured } from './lib/supabase';
import { recordVisitOnce, takeTeamDeviceLink } from './lib/visits';
import { applySavedTheme } from './theme/palettes';
import ThemeProvider from './theme/ThemeProvider';
import './index.css';

// Apply the saved colours before the first paint so the page never flashes the wrong theme.
applySavedTheme();

// The team-device link is handled first, so the visit it opens isn't counted.
takeTeamDeviceLink();
if (isSupabaseConfigured) recordVisitOnce();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {isSupabaseConfigured ? (
      <ThemeProvider>
        <AuthProvider>
          <App />
        </AuthProvider>
      </ThemeProvider>
    ) : (
      <SetupNotice />
    )}
  </StrictMode>,
);

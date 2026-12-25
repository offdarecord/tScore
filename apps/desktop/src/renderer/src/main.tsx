import '@mantine/core/styles.css';
import './i18n';
import './text.css';
import './motion.css';
import { MantineProvider } from '@mantine/core';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { LiveScores } from './live/LiveScores';
import { reactErrorOptions, watchScreenErrors } from './screenErrors';
import { cssVariablesResolver, theme } from './theme';

const root = document.getElementById('root');
if (!root) throw new Error('Root element missing');

watchScreenErrors();

createRoot(root, reactErrorOptions).render(
  <StrictMode>
    <MantineProvider
      theme={theme}
      defaultColorScheme="light"
      cssVariablesResolver={cssVariablesResolver}
    >
      {/* The big-screen window opens the same page at #live. */}
      {window.location.hash === '#live' ? <LiveScores /> : <App />}
    </MantineProvider>
  </StrictMode>,
);

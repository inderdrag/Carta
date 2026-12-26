import React from 'react';
import ReactDOM from 'react-dom/client';
import './styles/apple-tokens.css';
import './styles/lighting.css';
import { EffectsProvider } from './components/Effects';
import { EconomyProvider } from './core/economy';
import { App } from './App';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <EconomyProvider>
      <EffectsProvider>
        <App />
      </EffectsProvider>
    </EconomyProvider>
  </React.StrictMode>
);

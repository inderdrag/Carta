import React from 'react';
import ReactDOM from 'react-dom/client';
import './styles/apple-tokens.css';
import { EconomyProvider } from './core/economy';
import { App } from './App';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <EconomyProvider>
      <App />
    </EconomyProvider>
  </React.StrictMode>
);

import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  base: './',
  server: {
    port: 5179,
    host: true,
    watch: {
      ignored: ['**/desktop-shell/**'],
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          vendor: ['react', 'react-dom', 'framer-motion'],
          russian: ['./src/games/RussianClassicsGames.tsx'],
          casino: ['./src/games/CasinoAndPokerGames.tsx'],
          tricks: ['./src/games/TrickTakingGames.tsx'],
          solitaire: ['./src/games/SolitaireGames.tsx'],
          rummy: ['./src/games/SheddingAndRummyGames.tsx'],
        },
      },
    },
  },
});

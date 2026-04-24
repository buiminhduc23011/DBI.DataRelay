import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5180,
    proxy: {
      '/api': 'http://localhost:5179',
    },
  },
  build: {
    outDir: '../DBI.DataRelay/wwwroot',
    emptyOutDir: true,
  },
});

import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Rutas relativas: la misma compilación sirve en un dominio propio o en una subcarpeta.
  base: './',
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'VillaManager',
        short_name: 'VillaManager',
        description: 'Reservas, limpiezas y gastos de alojamientos de alquiler',
        lang: 'es',
        start_url: './',
        scope: './',
        display: 'standalone',
        background_color: '#f7f5f7',
        theme_color: '#54224a',
        icons: [{ src: 'icono.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }],
      },
    }),
  ],
  test: {
    environment: 'jsdom',
    setupFiles: './tests/preparar.ts',
    testTimeout: 30_000,
    hookTimeout: 60_000,
  },
});

import { defineConfig } from 'vite';

// Caminhos relativos: o build funciona em qualquer subpasta (ex.: GitHub Pages).
export default defineConfig(({ mode }) => ({
  base: './',
  // No app de desktop as letras vão junto, para abrir sem internet.
  plugins: mode === 'desktop' ? [{ name: 'sem-letras-da-rede', transformIndexHtml: (html: string) => html.replace(/<link rel="stylesheet" href="https:[^>]*>\n?/, '') }] : [],
}));

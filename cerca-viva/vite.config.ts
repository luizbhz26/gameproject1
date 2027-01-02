import { defineConfig } from 'vite';

// Tudo sai num arquivo só: dist/index.html abre com dois cliques, sem servidor.
export default defineConfig({
  base: './',
  build: { assetsInlineLimit: 1e8, cssCodeSplit: false, modulePreload: false },
  plugins: [{
    name: 'arquivo-unico', enforce: 'post',
    generateBundle(_, bundle) {
      const html = bundle['index.html'];
      if (html?.type !== 'asset') return;
      let page = String(html.source), code = '';
      for (const [name, file] of Object.entries(bundle)) {
        if (file.type === 'chunk') code += file.code;
        else if (name.endsWith('.css')) page = page.replace(/<link rel="stylesheet"[^>]*href="\.\/[^>]*>/, () => `<style>${file.source}</style>`);
        else continue;
        delete bundle[name];
      }
      page = page.replace(/<script type="module"[^>]*src=[^>]*><\/script>/, '');
      html.source = page.replace('</body>', () => `<script type="module">${code.replace(/<\/script/g, '<\\/script')}</script>\n</body>`);
    },
  }],
});

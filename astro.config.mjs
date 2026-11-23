import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://example.com',
  server: { port: 4321 },
  devToolbar: { enabled: false },
});

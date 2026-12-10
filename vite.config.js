import { defineConfig, loadEnv } from 'vite';
import { createGameHandler } from './server/game.mjs';

export default defineConfig(({ mode }) => {
  const environment = { ...loadEnv(mode, process.cwd(), ''), ...process.env };
  const handler = createGameHandler(environment);
  function attachGameApi(server) {
    server.middlewares.use('/api/game', handler);
  }
  return {
    plugins: [{
      name: 'apagon-game-api',
      configureServer: attachGameApi,
      configurePreviewServer: attachGameApi,
    }],
  };
});

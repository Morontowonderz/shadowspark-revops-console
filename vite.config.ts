import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import { handleGeminiApi } from './server/gemini.mjs';

function geminiApiDevMiddleware(): Plugin {
  return {
    name: 'shadowspark-gemini-api-dev-middleware',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (!req.url?.startsWith('/api/')) {
          next();
          return;
        }
        Promise.resolve(handleGeminiApi(req, res))
          .then((handled) => {
            if (!handled && !res.writableEnded) next();
          })
          .catch(next);
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  // Make .env keys available to the server-side Gemini proxy during local dev.
  process.env.GEMINI_API_KEY ||= env.GEMINI_API_KEY;
  process.env.API_KEY ||= env.API_KEY;

  return {
    plugins: [react(), geminiApiDevMiddleware()],
    server: {
      port: 3000,
      host: '0.0.0.0',
    },
  };
});

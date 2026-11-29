import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

import { resolveBasePath, resolveEnvApiBaseUrl } from './src/api/env';

export default defineConfig(({ mode }) => {
  const fileEnv = loadEnv(mode, process.cwd(), '');
  const resolvedApiBase = resolveEnvApiBaseUrl(process.env, fileEnv);
  const basePath = resolveBasePath(process.env, fileEnv);

  return {
    base: basePath,
    plugins: [react()],
    define: {
      __WAREFLOW_API_BASE_URL__: JSON.stringify(resolvedApiBase),
      __WAREFLOW_BASE_PATH__: JSON.stringify(basePath),
    },
    server: {
      allowedHosts: true,
    },
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-router-dom', 'lucide-react'],
    },
  };
});

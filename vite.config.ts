import { defineConfig } from 'vite'

export default defineConfig(({ mode }) => ({
  base: './',
  server: {
    ...(mode === 'test' ? { hmr: false, watch: null } : {}),
    host: '127.0.0.1',
    port: 5188,
    strictPort: true,
  },
  preview: {
    host: '127.0.0.1',
    port: 4188,
    strictPort: true,
  },
  build: {
    sourcemap: false,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'three', test: /node_modules[\\/]three[\\/]/ },
            { name: 'simulation', test: /node_modules[\\/](yuka|three\.quarks|quarks\.core)[\\/]/ },
          ],
        },
      },
    },
    chunkSizeWarningLimit: 800,
  },
}))

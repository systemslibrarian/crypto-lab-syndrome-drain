import { defineConfig } from 'vite';
import pyodideAssets from 'crypto-lab-hidden-bit/vite-pyodide';
import pythonKit from 'crypto-lab-hidden-bit/vite-python-kit';

// GitHub Pages serves this project at /crypto-lab-syndrome-drain/ (the repo
// name). Keep this in sync with the repo / deploy URL.
export default defineConfig({
  base: '/crypto-lab-syndrome-drain/',
  worker: { format: 'es' as const },
  plugins: [
    pyodideAssets(),
    pythonKit({ directory: 'python', fileName: 'syndrome-drain-python-kit.zip', prefix: 'syndrome-drain-python-kit' }),
  ],
  build: {
    target: 'es2020',
    outDir: 'dist',
  },
});

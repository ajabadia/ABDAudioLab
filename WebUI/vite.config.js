import { defineConfig } from 'vite';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const sharedDir = path.resolve(root, '../../ABDShared');

function tsJsFallbackPlugin() {
  return {
    name: 'ts-js-fallback',
    resolveId(source, importer) {
      if (source.endsWith('.js') && importer) {
        const directTarget = path.resolve(path.dirname(importer), source);
        if (!fs.existsSync(directTarget)) {
          const tsTarget = directTarget.replace(/\.js$/, '.ts');
          if (fs.existsSync(tsTarget)) {
            return tsTarget;
          }
        }
      }
      return null;
    }
  };
}

export default defineConfig({
  plugins: [tsJsFallbackPlugin()],
  root,
  base: './',
  publicDir: path.resolve(sharedDir, 'Assets'),
  build: {
    copyPublicDir: false, // Zero-copy architecture: assets served from single source of truth
    outDir: 'dist',
    emptyOutDir: true
  },
  server: {
    port: 5173,
    open: true,
    fs: {
      allow: [
        root,
        sharedDir,
        path.resolve(root, '..')
      ]
    }
  },
  resolve: {
    alias: {
      '@abdsynths/shared/styles': path.resolve(sharedDir, 'Assets/styles'),
      '@abdsynths/shared/components/copilot': path.resolve(sharedDir, 'Components/CopilotShell'),
      '@abdsynths/shared/components': path.resolve(sharedDir, 'Components'),
      '@abdsynths/shared/Components': path.resolve(sharedDir, 'Components'),
      '@abdsynths/shared/ai': path.resolve(sharedDir, 'Code/AiCore'),
      '@abdsynths/shared/dsp/acoustic-intelligence': path.resolve(sharedDir, 'Code/DspCore/AcousticIntelligence'),
      '@abdsynths/shared/formats/sampler': path.resolve(sharedDir, 'Code/SamplerFormats/index.ts'),
      '@abdsynths/shared/formats/neuron': path.resolve(sharedDir, 'Code/NeuronFormats/index.ts'),
      '@abdsynths/midi-keyb/keyboard.css': path.resolve(sharedDir, 'Code/MidiKeyboard/src/keyboard.css'),
      '@abdsynths/midi-keyb': path.resolve(sharedDir, 'Code/MidiKeyboard/src/keyboard.js'),
      '@abdsynths/shared': sharedDir,
      '@components': path.resolve(sharedDir, 'Components'),
      '@assets': path.resolve(sharedDir, 'Assets'),
      '@styles': path.resolve(sharedDir, 'Assets/styles')
    }
  }
});

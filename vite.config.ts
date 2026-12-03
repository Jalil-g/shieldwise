import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import {claudeSubscription} from './dev/claudeSubscription';

export default defineConfig({
  base: './',
  plugins: [tailwindcss(), react(), claudeSubscription()],
});

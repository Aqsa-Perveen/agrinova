import { defineConfig } from 'vite';
import tailwindcss from '@tailwindcss/vite';

// Vite runs the dev server and builds the final website.
// The Tailwind plugin turns our utility classes into real CSS.
// Optional: allow extra hostnames when you open the dev server through a tunnel or
// a hosted preview. Set VITE_ALLOWED_HOSTS="my-preview.example.com" before `npm run dev`.
const extraHosts = (process.env.VITE_ALLOWED_HOSTS ?? '').split(',').map((h) => h.trim()).filter(Boolean);

export default defineConfig({
  // '/' keeps asset paths absolute so a deep link such as /marketplace/lst_1042
  // loads the same CSS and JavaScript as the homepage. The host must serve
  // index.html for unknown paths (see public/_redirects).
  base: '/',
  plugins: [tailwindcss()],
  server: {
    allowedHosts: extraHosts,
    // Dev only: the backend runs on port 4000. Same-origin requests mean the
    // refresh cookie is sent and there are no CORS surprises.
    proxy: {
      '/api': 'http://localhost:4000',
      '/uploads': 'http://localhost:4000',
    },
  },
  build: { chunkSizeWarningLimit: 1200 },
});

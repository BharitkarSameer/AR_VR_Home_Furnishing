import { defineConfig } from 'vite';
import basicSsl from '@vitejs/plugin-basic-ssl';

// HTTPS is required for WebXR (camera AR) on phones, so the dev server
// uses a self-signed certificate. Your phone will warn once; accept it.
export default defineConfig({
  plugins: [basicSsl()],
  server: { host: false },
  base: '/AR_VR_Home_Furnishing/',
});

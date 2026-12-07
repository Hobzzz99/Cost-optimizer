import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// In development, /api and /config.json are proxied to the deployed CloudFront URL:
//   DEV_SITE=https://xxxx.execute-api.eu-north-1.amazonaws.com npm run dev
const target = process.env.DEV_SITE;

export default defineConfig({
  plugins: [react()],
  server: target
    ? { proxy: { "/api": { target, changeOrigin: true }, "/config.json": { target, changeOrigin: true } } }
    : {},
});

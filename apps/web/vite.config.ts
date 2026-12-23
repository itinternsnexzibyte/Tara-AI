import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig(({ isSsrBuild }) => ({
  plugins: [react(), tailwindcss()],
  // The API reads this list to preload each page's fonts and code
  build: { manifest: !isSsrBuild, copyPublicDir: !isSsrBuild },
  define: isSsrBuild ? { "process.env.NODE_ENV": JSON.stringify("production") } : {},
  // One file with everything in it, so the API can use it without the website's packages (see src/server.tsx)
  ssr: { noExternal: true },
  server: {
    port: 5173,
    proxy: {
      "/api": {
        target: "http://localhost:4000",
        changeOrigin: true,
      },
      "/uploads": "http://localhost:4000",
    },
  },
}));

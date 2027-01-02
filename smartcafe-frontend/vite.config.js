import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig, loadEnv } from "vite";
import { cspPlugin } from "./src/utils/csp.js";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const backendUrl = env.BACKEND_URL || "http://localhost:8080";

  const apiProxy = {
    "/api": {
      target: backendUrl,
      changeOrigin: true,
      configure: (proxy) => {
        proxy.on("proxyReq", (proxyReq) => proxyReq.removeHeader("origin"));
      },
    },
  };

  return {
    plugins: [react(), tailwindcss(), cspPlugin(env.VITE_API_BASE_URL)],
    define: mode === "production" ? {
      "import.meta.env.VITE_PUBLIC_URL": JSON.stringify(env.VITE_PUBLIC_URL || "https://smartcafe-web.smartcafe-frontend.workers.dev"),
      "import.meta.env.VITE_SUPPORT_WHATSAPP": JSON.stringify(env.VITE_SUPPORT_WHATSAPP || "201068646465"),
    } : {},
    server: { proxy: apiProxy },
    preview: { proxy: apiProxy },
    test: {
      environment: "jsdom",
      setupFiles: "./src/test/setup.js",
      globals: true,
      // Whole-app tests are slow when lint and build run beside them.
      testTimeout: 20000,
      // Tests never reach a real server, whatever the local .env says.
      env: { VITE_API_BASE_URL: "" },
    },
  };
});
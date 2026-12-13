import path from "node:path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";
import { VitePWA } from "vite-plugin-pwa";

function localDevSyncPlugin(): Plugin {
  let sharedState: unknown = null;
  let version = 0;

  return {
    name: "local-dev-sync",
    configureServer(server) {
      server.middlewares.use("/__local_sync", (req, res) => {
        if (req.method === "GET") {
          res.setHeader("Content-Type", "application/json");
          res.end(JSON.stringify({ version, data: sharedState }));
          return;
        }
        if (req.method === "POST") {
          let body = "";
          req.on("data", (chunk: Buffer) => {
            body += chunk.toString();
          });
          req.on("end", () => {
            try {
              sharedState = JSON.parse(body);
              version += 1;
              res.setHeader("Content-Type", "application/json");
              res.end(JSON.stringify({ ok: true, version }));
            } catch {
              res.statusCode = 400;
              res.end(JSON.stringify({ ok: false }));
            }
          });
          return;
        }
        res.statusCode = 405;
        res.end();
      });
    },
  };
}

export default defineConfig({
  base: process.env.VITE_BASE_PATH || "/",
  plugins: [
    localDevSyncPlugin(),
    react(),
    tailwindcss(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["favicon.svg"],
      workbox: {
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true,
      },
      manifest: {
        name: "FamilySaaS",
        short_name: "FamilySaaS",
        description:
          "Plataforma modular para gestión de compras y listas compartidas",
        theme_color: "#1B5E3F",
        background_color: "#FAF8F5",
        display: "standalone",
        lang: "es-PE",
        icons: [
          {
            src: "favicon.svg",
            sizes: "any",
            type: "image/svg+xml",
            purpose: "any maskable",
          },
        ],
      },
    }),
  ],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});

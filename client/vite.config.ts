import { defineConfig } from "vite";
import tsconfigPaths from "vite-tsconfig-paths";

export default defineConfig({
  base: process.env.VITE_BASE ?? "/",
  plugins: [tsconfigPaths()],
  server: {
    host: true,
    port: 5173
  },
  build: {
    target: "esnext"
  }
});

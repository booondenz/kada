import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

// The extension is explicit on purpose. Node's own ESM loader - the one Vite switches the config to when
// `configLoader: native` becomes the default - does not do bundler-style extension resolution, so
// "./src/lib/theme/bootstrap" is a module-not-found there; only today's bundling loader makes it work. The
// `.ts` specifier is what makes the config loadable both ways, and `allowImportingTsExtensions` in
// tsconfig.json is what lets TypeScript accept it.
import { themeBootstrapScript } from "./src/lib/theme/bootstrap.ts";

/**
 * Injects the theme script into <head>, from the one implementation in src/lib/theme/bootstrap.ts.
 *
 * It has to be inline and it has to run before the bundle; a React component that renders a <script> runs
 * after the first frame, which is exactly the flash the script exists to prevent.
 */
const themeBootstrap = {
  name: "kada-theme-bootstrap",
  transformIndexHtml(html: string) {
    return html.replace("<!--theme-->", `<script>${themeBootstrapScript()}</script>`);
  },
};

/**
 * The API proxy, one definition for the two servers that need it.
 *
 * Development serves /api from the same origin, the way nginx does in production, so the frontend never
 * deals with a second origin - which is also why the API has no CORS middleware of its own. `preview` gets
 * the same proxy because `npm run build && npm run preview` is how the production bundle is looked at
 * locally, and a preview server without it would be the one place where /api quietly stops existing.
 */
const apiProxy = {
  "/api": {
    target: "http://localhost:8080",
    changeOrigin: true,
  },
};

export default defineConfig({
  plugins: [react(), tailwindcss(), themeBootstrap],
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  server: {
    port: 3000,
    // Saving a file is atomic: the writer creates a dot-prefixed `<name>.<pid>.<uuid>.tmpdir` directory next
    // to the target, writes into it, and renames the file out. For those few milliseconds the temp file is
    // open, and on Windows an open file cannot be watched - the watcher descends into the new directory
    // under src/, `fs.watch` throws EBUSY, and a watcher error is fatal, so the dev server exits in the
    // middle of an edit. Ignoring the pattern stops the two from meeting. Vite appends this to its own
    // ignores rather than replacing them, so node_modules and .git stay unwatched.
    watch: {
      ignored: [/\.(tmpdir|tmp)([\\/]|$)/],
    },
    proxy: apiProxy,
  },
  preview: {
    proxy: apiProxy,
  },
  test: {
    setupFiles: ["./src/test-setup.ts"],
  },
  build: {
    outDir: "dist",
    // The bundle is served by nginx from a directory, so source maps ship next to it; they are small and
    // the alternative is debugging minified code in production.
    sourcemap: true,
  },
});

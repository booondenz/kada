# Web

A Vite + React single-page app. It talks to the Go API over HTTP and nothing else: `src/lib/api.ts` is
the one place that knows the endpoints and attaches the bearer token.

```bash
npm ci
npm run dev      # http://localhost:3000, with /api/* proxied to the Go API on :8080
npm run build    # dist/, plain static files
npm test         # vitest, for the pure helpers
npm run lint     # eslint
```

| Path | What lives there |
|---|---|
| `src/router.tsx` | The route table - the only place that says which URLs exist |
| `src/pages/` | One file per route |
| `src/components/` | The shell (top bar, filings, starfield) and shared pieces. The 3D world is `components/starfield/scene/` and is loaded by the product shell for `/dashboard`, `/privacy`, and `/report`. |
| `src/lib/` | API client, auth, i18n dictionary, theme, and the pure helpers the tests cover |
| `src/globals.css` | Tailwind entry point and the theme tokens |
| `index.html` | The document shell |

The theme script is injected into `index.html` at build time by `vite.config.ts`, from the one
implementation in `src/lib/theme/bootstrap.ts`. It forces `data-theme="dark"` before the first frame and
does not read a stored theme or the system preference. `index.html` already carries `data-theme="dark"`
and `color-scheme: dark`, so the first paint is dark even before that script runs.

The package declares `"type": "module"` because it is one end to end: the config, that bootstrap script and
every source file are ESM. Without the line Node loads the config as CommonJS while it is written as ESM,
which is a warning today and a syntax error once Vite makes that loader its default. There are no CommonJS
`.js` files in this package to be reinterpreted by the change - the scripts are `.mjs` already.

The build is static files, so production has no Node process: nginx serves `dist/` directly. See
`deploy/nginx/nginx-prod.conf` and the deployment section of `CONTRIBUTING.md`.

`three` and `@react-three/fiber` are loaded with the shared world (`scene/load.ts` dynamic import).
The product shell (`SkyShell`) mounts that world once for `/dashboard` and its child pages, and the same
chunk covers `/privacy` and `/report`. It must not appear in the initial module graph, and `/r/:code`
must not reach the chunk. After `npm run build`, `npm run check:bundle` fails if the entry chunk contains
three or if the redirect chunk can reach it. Management pages use the sky as a glass stage and do not
fetch the starfield link list. 2D motion on the bar, the create card, and the expand layer uses the
`motion` package. Do not add `framer-motion` beside it.
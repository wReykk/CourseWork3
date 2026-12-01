# Resonance — client

Desktop client of the Resonance music player: Electron + React + TypeScript (electron-vite).

## Requirements

- Node.js 24 (npm 11)
- A running Resonance server (see `../server/README.md`), by default at `http://localhost:8080`

## Setup

```bash
npm install
# if npm skipped Electron's download script, fetch the binary explicitly:
node node_modules/electron/install.js
```

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | start the app with hot reload |
| `npm run build` | build main, preload and renderer into `out/` |
| `npm test` | unit and component tests (Vitest; `main` in Node, `renderer` in jsdom) |
| `npm run typecheck` | TypeScript, strict mode |
| `npm run lint` | ESLint |
| `npm run dist` | Windows installer into `dist/` |

## Layout

- `src/main` — Electron main process: window, IPC, local files, settings and session storage.
- `src/preload` — the only bridge to the renderer: `window.resonance`.
- `src/shared` — types and helpers used by both processes.
- `src/renderer/src` — React UI, split by module (`api`, `audio`, `playback`, `playlists`, `equalizer`, `library`, `admin`, `ui`, `store`).

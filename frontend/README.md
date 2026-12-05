# FlowForge Frontend

The FlowForge client is a React 19 and TypeScript single-page application built with Vite 8.

## Requirements

- Node.js 22 LTS or newer
- A running FlowForge API at `http://localhost:5045` for local development

## Local setup

Create `.env`:

```ini
VITE_API_URL=http://localhost:5045/api
```

Install and run:

```powershell
npm install
npm run dev
```

Open `http://localhost:5173`.

## Commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the Vite development server |
| `npm run build` | Type-check and build the production bundle |
| `npm run lint` | Run ESLint |
| `npm run test:unit` | Run the Vitest unit project |
| `npm run preview` | Preview the built SPA |
| `npm run storybook` | Start the component workbench |
| `npm run build-storybook` | Build the Storybook workbench |

## Main areas

- `src/app` and `src/routes`: router, guards, providers, and route shell
- `src/features`: domain features such as projects, boards, chat, reports, and local AI
- `src/components`: shared UI primitives and layout
- `src/lib`: API, query, auth, formatting, and theme helpers
- `src/stores`: Zustand application state
- `src/styles`: theme and Tailwind CSS tokens

The SPA uses TanStack Query for server state, Zustand for client state, react-hook-form and Zod for forms, SignalR for realtime features, and Vite PWA for install/offline support.

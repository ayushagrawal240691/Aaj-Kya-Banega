# app/

The Aaj Kya Banega app: the screens you see and the suggestion engine that picks the meals.

Built with **React** (screens), **TypeScript** (JavaScript with types, which catches mistakes
early), **Vite** (runs and builds the app) and **Vitest** (automated tests).

## Run it on your computer

You need [Node.js](https://nodejs.org) (LTS). In a terminal, from this `app/` folder:

| Command            | What it does                                                    |
|--------------------|-----------------------------------------------------------------|
| `npm install`      | Downloads the packages the app needs into `node_modules/` (once) |
| `npm run dev`      | Starts the app at http://localhost:5173 and reloads as you edit  |
| `npm test`         | Runs the automated tests once                                    |
| `npm run test:watch` | Re-runs the tests every time you save a file                   |
| `npm run build`    | Checks the types and builds the final app into `dist/`          |
| `npm run lint`     | Looks for common code mistakes                                  |

## What's in here

| Path              | What it is                                                   |
|-------------------|--------------------------------------------------------------|
| `index.html`      | The single page the app loads into                           |
| `src/main.tsx`    | Starting point: puts the app on the page                     |
| `src/App.tsx`     | The main screen                                              |
| `package.json`    | The app's name, commands and the packages it uses            |
| `package-lock.json` | Exact package versions, so every computer installs the same |
| `vite.config.ts`  | Vite settings                                                |
| `tsconfig*.json`  | TypeScript settings                                          |
| `.oxlintrc.json`  | Settings for `npm run lint`                                  |
| `public/`         | Files served as-is, like the browser-tab icon                |

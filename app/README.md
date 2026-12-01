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

## Whose family do you see?

- **`npm run dev` on your computer:** your real family, if `data/private/my-family.json` exists.
- **`npm run build`, and anything put online:** always the made-up sample family. Real health
  details never end up in a built file. This is set in `vite.config.ts`.

## What's in here

| Path              | What it is                                                   |
|-------------------|--------------------------------------------------------------|
| `index.html`      | The single page the app loads into                           |
| `src/main.tsx`    | Starting point: puts the app on the page                     |
| `src/App.tsx`     | The home screen: family, leftovers, and suggestions per meal |
| `src/components/` | Pieces of the screen: `DishCard.tsx`, `LeftoversPanel.tsx`   |
| `src/leftovers.ts` | Add/remove leftovers and save them in the browser            |
| `src/engine/`     | The suggestion engine (`suggest.ts`), data types and tests   |
| `src/data.ts`     | Loads the family, dishes and leftovers from `../data/`       |
| `package.json`    | The app's name, commands and the packages it uses            |
| `package-lock.json` | Exact package versions, so every computer installs the same |
| `vite.config.ts`  | Vite settings                                                |
| `tsconfig*.json`  | TypeScript settings                                          |
| `.oxlintrc.json`  | Settings for `npm run lint`                                  |
| `public/`         | Files served as-is, like the browser-tab icon                |

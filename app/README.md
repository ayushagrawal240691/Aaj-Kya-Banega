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

## Sign-in and your real family

With `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` set (in `app/.env.local` on your
computer, and in the deploy workflow), the app offers **Sign in with Google**. Signed in, you
see your family from the database and share leftovers with everyone in it; signed out, you see
the demo. Without those settings, the app works on its own as before.
Setup steps: [docs/SIGN_IN_SETUP.md](../docs/SIGN_IN_SETUP.md).

| Path            | What it is                                                     |
|-----------------|----------------------------------------------------------------|
| `src/cloud/`    | Supabase connection, who's signed in, family, leftovers and meals in the database |
| `src/components/FamilyEditor.tsx` | The owner's family editor (`src/familyEdit.ts` has its helpers) |
| `src/components/RecipeView.tsx` | The recipe screen that opens from Cook this (`src/recipes.ts` loads the recipes) |
| `src/picks.ts` | Today's hearts and More options swaps, saved in the browser |
| `src/history.ts` | The meal log, used for variety |
| `src/components/SignInCard.tsx`, `JoinFamily.tsx`, `AccountBar.tsx` | Sign in, join with a code, family code and sign out |
| `../supabase/schema.sql` | Tables and the security rules that keep each family private |

## Going online

Every push to `main` runs [.github/workflows/deploy.yml](../.github/workflows/deploy.yml) on
GitHub: it installs the packages, runs the tests (a failing test stops it), builds the app and
publishes it with GitHub Pages at https://ayushagrawal240691.github.io/Aaj-Kya-Banega/.
Watch it in the repository's **Actions** tab. The online app always shows the made-up sample
family, because `data/private/` is never in Git.

## Voice

Tap **🎤 Tell me what's left** and say something like *"2 bowls of chawal, half katori dal and
5 rotis, use the rice today"*. Speech is turned into text by the browser's built-in speech
recognition: free, but it works in Chrome, Edge and Safari (not Firefox), and Chrome and Edge
send the audio to Google / Microsoft to do it. The text is then read by `parseLeftovers.ts` on
your device, and you check what it understood before anything is added. You can also type the
same sentence instead of speaking.

## Photo of leftovers (AI)

For families that have it turned on, **📷 Photo of leftovers** sends one shrunk photo to our
server code on Supabase, which asks OpenAI's GPT-6.2 Sol what leftovers it sees. You
check the list (guesses are marked 🤔) before anything is added, just like voice. The API key
stays on Supabase. Setup: [docs/AI_PHOTOS_SETUP.md](../docs/AI_PHOTOS_SETUP.md).

## Plan my day with AI

For the same families, **✨ Plan my day with AI** sends the leftovers and each person's food rules
and health notes (as "Person 1", "Person 2"…, never names) to the server function `plan-meals`,
which asks OpenAI's GPT-6 Luna for two breakfast options, a lunch and a dinner. Each is a proper
meal; leftovers go in as a side or an ingredient, and over the day every leftover gets used (at
breakfast only if both options use it, since you cook one). **More options** asks for new dishes
for just that meal. Today's plan is kept in the browser, so a
reload doesn't cost another AI use.

For these families the AI plan is the main screen: the app's own suggestions (from its fixed dish
list) only show behind **No AI right now? See quick ideas**, or by themselves if the AI fails or
today's AI uses run out. Families without AI see the app's own suggestions as before.

## What's in here

| Path              | What it is                                                   |
|-------------------|--------------------------------------------------------------|
| `index.html`      | The single page the app loads into                           |
| `src/main.tsx`    | Starting point: puts the app on the page                     |
| `src/App.tsx`     | The home screen: family, leftovers, and suggestions per meal |
| `src/components/` | Pieces of the screen: `DishCard.tsx`, `LeftoversPanel.tsx`   |
| `src/leftovers.ts` | Add/remove leftovers and save them in the browser            |
| `src/leftoverItems.ts` | The leftovers dictionary: everyday names → the dishes' names, types, emojis |
| `src/components/LeftoverUsage.tsx` | "Your leftovers today": which dish uses up each leftover |
| `src/voice/`      | Voice: `useSpeech.ts` (speech to text) and `parseLeftovers.ts` (sentence to leftovers) |
| `src/photo/`      | Photo: `shrinkPhoto.ts` (makes it small) and `readPhoto.ts` (sends it, reads the answer) |
| `src/components/HeardList.tsx` | The "check before adding" list, shared by voice and photo |
| `src/ai/`         | AI plans: `familyRules.ts` (rules as sentences, no names), `aiPlan.ts` (today's plan), `callFunction.ts` (calls the server with a time limit) |
| `../supabase/functions/` | The server code that talks to the AI: `read-leftovers-photo/`, `plan-meals/`, and `_shared/` (sign-in, family check, daily limit). `deno test supabase/functions/` runs its tests |
| `src/engine/`     | The suggestion engine (`suggest.ts`), data types and tests   |
| `src/data.ts`     | Loads the family, dishes and leftovers from `../data/`       |
| `package.json`    | The app's name, commands and the packages it uses            |
| `package-lock.json` | Exact package versions, so every computer installs the same |
| `vite.config.ts`  | Vite settings                                                |
| `tsconfig*.json`  | TypeScript settings                                          |
| `.oxlintrc.json`  | Settings for `npm run lint`                                  |
| `public/`         | Files served as-is, like the browser-tab icon                |

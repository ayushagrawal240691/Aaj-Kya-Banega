# Roadmap

## Phase 1 — Foundation (now)
- [x] Project vision and README
- [x] Folder structure
- [x] Data model for family members, leftovers and dishes
- [x] Health needs, strict vs. soft rules, swaps and day rules in the data model
- [x] Keep real family data private (git-ignored `data/private/`)
- [x] Pick the tech stack: React + TypeScript + Vite, tested with Vitest

## Phase 2 — Core app (MVP)
- [x] Add / edit family members and their preferences (family owner, in the app)
- [x] Add / remove leftovers (saved in the browser for now)
- [x] Say (or type) what's left in one sentence, in English, Hinglish or Hindi
- [x] Live online with GitHub Pages (sample family until sign-in exists)
- [ ] Dish catalogue (common Indian home dishes)
- [x] Suggestion engine: score dishes by how many members they suit and leftovers they use (with tests)
- [x] Show breakfast / lunch / dinner suggestions

## Phase 3 — Make it delightful
- [ ] Visual, card-based UI with emojis and colours
- [ ] "Why this dish?" explanation on each suggestion
- [x] Sign in with Google; families join with a family code and share leftovers (Supabase)
- [x] Variety: the same dish doesn't repeat too often
- [x] Heart the dishes you like and get more options for the rest
- [x] Recipes: Cook this shows how to make the dish
- [ ] Bring back "what we cooked this week" (removed for now to keep the screen simple)

## Later ideas
- [ ] Fasting days and festivals (e.g. Navratri, Ekadashi)
- [ ] Grocery list from the chosen meals
- [x] Photo of leftovers: AI lists what's in the bowls (chosen families only)
- [x] Plan my day with AI: one dish per meal that uses every leftover, with recipes (chosen families only)
- [x] Leftovers are always for today (no use-by dates)
- [ ] Share the day's plan on WhatsApp

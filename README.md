# Aaj Kya Banega 🍳

> *"What's cooking today?"* — the question every household asks every single morning.

**Aaj Kya Banega** is a fun, simple and visual meal planner for families. It helps you decide
what to cook for **breakfast, lunch and dinner** by looking at two things:

1. **What's already in the kitchen** — leftovers from yesterday, things in the fridge that need using up.
2. **Who's eating** — each family member's likes, dislikes, dietary rules and health constraints.

Instead of cooking a different dish for every person, the app finds the options that suit
**the most people at once**, while making good use of the leftovers.

**Try it:** https://ayushagrawal240691.github.io/Aaj-Kya-Banega/
(shows a made-up sample family; leftovers you add are saved on your own device)

## The problem

Every morning someone has to answer "Aaj kya banega?". Doing that well means remembering:

- Dadu is diabetic, so no sugar, and his needs come first.
- Papa doesn't eat non-veg on Tuesdays.
- Rohan has a peanut allergy.
- The toddler needs soft, easy-to-chew food.
- Nobody wants it too spicy.
- There's leftover rice and half a bowl of dal from last night.

That's a lot to juggle, and the easy fallback is cooking 2–3 separate things, which means more work.

## How it works (core idea)

```
 Leftovers / fridge items ─┐
                           ├──►  Suggestion engine  ──►  Breakfast / Lunch / Dinner options
 Family preferences ───────┘        (finds the most        ranked by how many people they suit
                                     common ground)         and how many leftovers they use
```

## Core features (v1)

- **Family profiles** — each user has their own family. Add each member with their diet type
  (veg, Jain, eggetarian, non-veg), things they must avoid, health needs (like low oil, low
  lactose or soft food), dislikes and favourites. Mark whose needs come first.
  Family details are private: they never go in this public repository.
- **Leftovers tracker** — quickly add what's left from yesterday or what's in the fridge, or just
  say it: *"2 bowls of chawal, half katori dal and 5 rotis"* (English, Hinglish or Hindi).
- **Photo of leftovers (AI)** — snap the bowls on the counter and the app lists what's in them.
  Only for families the owner turns it on for, because each photo costs a little
  ([setup](docs/AI_PHOTOS_SETUP.md)).
- **✨ Plan my day with AI** — two breakfast options, a lunch and a dinner, made for your family's
  health rules. They're good meals in their own right that, over the day, use up every leftover
  (as a side or an ingredient, never a meal of only leftovers), each with a recipe. Same families and setup
  as photo reading.
- **Daily suggestions** — common options for breakfast, lunch and dinner, with a clear
  "suits everyone" score. Tap 🤍 on the dishes you like and **More options** to swap the rest
  for new ideas.
- **Recipes** — tap **Cook this** on any dish to see what you need, the steps, and your
  family's cooking tips (like "use less oil"), plus a link to a video.
- **Edit the family in the app** — the family's owner can add members and change their needs.
- **Visual, playful UI** — big cards, emojis, minimal typing.

## Roadmap

See [docs/ROADMAP.md](docs/ROADMAP.md).

## Project structure

See [docs/PROJECT_STRUCTURE.md](docs/PROJECT_STRUCTURE.md).

## Run it

You need [Node.js](https://nodejs.org) (LTS). Then:

```
cd app
npm install
npm run dev
```

Open http://localhost:5173. More commands are in [app/README.md](app/README.md).

## Status

🚧 Early stage: add today's leftovers and the home screen suggests breakfast, lunch and dinner.
Leftovers are saved in your browser. Next up is adding and editing family members in the app.

# Data model

The app works with three kinds of information. Sample files live in [`data/`](../data).

Each user of the app has **their own family**. The family in
[`data/sample-family.json`](../data/sample-family.json) is made up, for testing. Real families
stay private and never go in this repository (see [`data/README.md`](../data/README.md)).

## Scales

Many rules compare a dish against a level, like "oil should be at most *low*". Every scale is
ordered from lightest to strongest:

| Scale          | Levels (lightest → strongest)   | What it describes                         |
|----------------|---------------------------------|-------------------------------------------|
| `spice`        | `mild` → `medium` → `hot`       | Mildest the dish can be cooked and still taste right |
| `texture`      | `soft` → `regular` → `hard`     | How easy it is to chew                    |
| `oil`          | `low` → `medium` → `high`       | How oily it is                            |
| `lactose`      | `none` → `low` → `high`         | Lactose content                           |
| `fermentation` | `none` → `mild` → `high`        | How fermented it is                       |
| `cholesterol`  | `low` → `medium` → `high`       | Cholesterol content                       |
| `gutLoad`      | `light` → `moderate` → `heavy`  | How hard it is on the gut (heaviness, bloating) |

## Diets, strictest first

`jain` → `veg` → `eggetarian` → `non-veg`

A person can eat a dish if the dish's diet is the **same as theirs or stricter**. Khichdi is
`jain`, so everyone can eat it. Egg Bhurji is `eggetarian`, so a `veg` or `jain` member can't.

## 1. Family — `data/sample-family.json`

```json
{ "family": "...", "common": { ... }, "members": [ ... ] }
```

### `common`: rules for the whole family

| Field        | Meaning                                       | Example                 |
|--------------|-----------------------------------------------|-------------------------|
| `hardLimits` | Limits that apply to every member (strict)    | `{ "spice": "mild" }`   |
| `notes`      | Anything else                                 | `"Nothing too spicy"`   |

### `members`: one entry per person

| Field         | Meaning                                                        | Example                                  |
|---------------|----------------------------------------------------------------|------------------------------------------|
| `id`          | Unique short name                                              | `"dadu"`                                 |
| `name`        | Display name                                                   | `"Dadu"`                                 |
| `emoji`       | Avatar shown on cards                                          | `"👴"`                                   |
| `ageGroup`    | Optional: `toddler`, `child` or `adult`                        | `"toddler"`                              |
| `diet`        | `jain`, `veg`, `eggetarian` or `non-veg`                       | `"veg"`                                  |
| `priority`    | `high` or `normal` (see scoring below)                         | `"high"`                                 |
| `avoid`       | Ingredients they must not have (strict)                        | `["sugar", "jaggery"]`                   |
| `dislikes`    | Ingredients they'd rather not have (lowers the score)          | `["karela"]`                             |
| `favourites`  | Dish ids they love (raises the score)                          | `["khichdi"]`                            |
| `hardLimits`  | Highest level allowed on a scale (strict)                      | `{ "texture": "regular" }`               |
| `softLimits`  | Preferred highest level (going over lowers the score)          | `{ "oil": "low" }`                       |
| `swaps`       | Ingredient → what to use instead                               | `{ "jaggery": "sugar-free sweetener" }`  |
| `cookingTips` | Shown on the suggestion card                                   | `["Use less oil"]`                       |
| `dayRules`    | Extra rules on certain days                                    | see below                                |
| `notes`       | Anything else (for people, not used for scoring)               | `"Diabetic: no sugar"`                   |

**Strict vs. soft.** `avoid` and `hardLimits` are strict: if a dish breaks one, it doesn't suit
that person. `dislikes` and `softLimits` are soft: the dish still suits them, it just scores lower.

**Swaps.** If a dish has an ingredient someone avoids, and they have a swap for it, the dish
still suits them and the card shows a tip, e.g. *"For Dadu: use sugar-free sweetener"*.

**Day rules.** Rules that only apply on some days, such as fasting or no onion-garlic. Days are
`mon`, `tue`, `wed`, `thu`, `fri`, `sat`, `sun`:

```json
"dayRules": [ { "days": ["tue"], "avoid": ["onion", "garlic"] } ]
```

## 2. Leftover — `data/sample-leftovers.json`

In the app you add leftovers on the home screen (typed, tapped or spoken). Signed in, they're
shared with your family; signed out, they're saved in the browser.

### The leftovers dictionary — `data/leftover-items.json`

Every leftover the app knows, with its emoji, its **type** (`grain`, `dal`, `dairy`, `vegetable`,
`protein`) and the names people use for it, in English, Hinglish and Hindi:

```json
{ "item": "curd", "emoji": "🥛", "kind": "dairy", "names": ["curd", "dahi", "yogurt", "दही"] }
```

Whatever you type or say is turned into the dictionary's name ("dahi" → `curd`), so it matches the
dishes. Names that aren't in the dictionary are kept as typed, marked "?" if no dish uses them.

| Field      | Meaning                                  | Example        |
|------------|------------------------------------------|----------------|
| `item`     | What it is                               | `"rice"`       |
| `quantity` | Rough amount                             | `"2 bowls"`    |
| `useBy`    | Date it should be used by (YYYY-MM-DD)   | `"2026-12-02"` |

## 3. Dish — `data/sample-dishes.json`

| Field           | Meaning                                       | Example                        |
|-----------------|-----------------------------------------------|--------------------------------|
| `id`            | Unique short name                             | `"lemon-rice"`                 |
| `name`          | Display name                                  | `"Lemon Rice"`                 |
| `meals`         | When it can be eaten                          | `["breakfast", "lunch"]`       |
| `diet`          | Strictest diet it fits                        | `"veg"`                        |
| `ingredients`   | Main ingredients                              | `["rice", "lemon", "peanuts"]` |
| `usesLeftovers` | Leftover items it can use up                  | `["rice"]`                     |
| `usesLeftoverKinds` | Optional: types of leftover it takes      | `["vegetable"]` (any vegetable) |
| `minutes`       | Rough cooking time                            | `15`                           |
| `spice`, `texture`, `oil`, `lactose`, `fermentation`, `cholesterol`, `gutLoad` | Its level on each scale | `"low"` |

Ingredient and leftover names are matched exactly, so `"coconut milk"` is not `"milk"`. A dish uses
a leftover if it names it in `usesLeftovers`, or if the leftover's type is in `usesLeftoverKinds`
(so Veg Pulao uses leftover beans, cabbage or any other vegetable).

## How they fit together

For each meal (breakfast, lunch, dinner), the suggestion engine will:

1. **Check each member against each dish.** A member is *not suited* if the dish breaks their
   diet, an `avoid` without a swap, a `hardLimit`, a `common` hard limit, or today's `dayRules`.
2. **Drop the dish** if it doesn't suit a `high`-priority member, or suits fewer than half the family.
3. **Score the rest** (starting values, to tune later):
   - **+1** for each suited member, **+3** for a `high`-priority member
   - **−0.5** per level over a soft limit (×3 for `high` priority), **−0.5** per disliked ingredient
   - **+1** if it's someone's favourite
   - **+2** per leftover used, **+1** more if that leftover's `useBy` is today or tomorrow
     (leftovers past their `useBy` date are ignored)
4. **Show the top few dishes as cards**, with who it suits, who it doesn't, and any swaps or
   cooking tips. If two dishes score the same, the quicker one comes first.

The engine lives in [`app/src/engine/suggest.ts`](../app/src/engine/suggest.ts), and the
scoring numbers are in `POINTS` at the top of that file.

## Variety: not the same dish again

Meals chosen for a day are kept in a **meal log** (date, meal, dish).
[`app/src/engine/variety.ts`](../app/src/engine/variety.ts) uses it to plan the whole day.
(**Cook this** used to add to the log; now it opens the recipe, so the log only holds older
choices. It's kept so we can bring "what we cooked" back later.)

- A dish cooked in the last week scores lower: **−2** if it was yesterday, a little less for
  each day further back, nothing after 7 days.
- A dish that's already today's pick for one meal goes **below the other options** for the other
  meals, so lunch and dinner don't get the same top pick.
- The dish you chose for a meal shows **first**.

## Hearts and More options

Each suggested dish has a heart (🤍 → ❤️). Under each meal, **🔄 More options** swaps the
dishes on screen for new ones:

- **Hearted** dishes stay, shown first, however many there are.
- Dishes you've already seen go to the **back of the line**, so fresh ones come up next.
- Once every dish for that meal has been seen, **More options** starts again from the best.

These picks are saved in the browser for today only (`app/src/picks.ts`), so tomorrow starts
fresh.

## Recipes

[`data/recipes.json`](../data/recipes.json) has a recipe for every dish, keyed by the dish's
`id`: how many it serves, the ingredients, and the steps. Recipes are written mild and low-oil,
and the recipe screen also shows the family's cooking tips and who the dish isn't for. A test
checks every dish has a recipe.

```json
"khichdi": {
  "serves": 4,
  "ingredients": ["1/2 cup rice", "1/2 cup yellow moong dal", "..."],
  "steps": ["Wash the rice and dal together.", "..."]
}
```

## Every leftover gets used

- A leftover already used by one meal's top pick counts for less (**−1.5**) in the other meals, so
  leftovers spread across the day instead of every meal using the rice.
- If none of the suggested dishes uses a leftover, the best dish that does (for any meal) is
  **added** to that meal, marked "♻️ Uses your …".
- The **♻️ Your leftovers today** panel lists each leftover and the dish that uses it, or says that
  no dish the family can eat uses it yet.
- `app/src/engine/leftoverCoverage.test.ts` checks this for every leftover on its own, every pair of
  leftovers, and bigger mixes.

Signed in, the meal log is shared with the family (table `meal_log`); signed out, it's saved in
the browser. The app keeps the last 14 days.

## Photo reading (AI)

Two tables in [`supabase/003_ai_photos.sql`](../supabase/003_ai_photos.sql), which the app itself
can't read or change:

- `ai_households`: the families allowed to use photo reading (added by hand in the SQL Editor)
- `ai_usage`: photos per family per day, for the daily limit

The photo reader asks `claim_ai_photo()` ([`004_ai_photo_check.sql`](../supabase/004_ai_photo_check.sql))
as the signed-in person: it answers `ok` (and counts the photo), `not_enabled` or `limit`.
AI plans (`plan-meals`) use the same check, so photos and plans share one daily limit of "AI uses".

The AI answers with a list of `{ name, quantity, sure }`. Names go through the same dictionary as
voice (`leftover-items.json`), so "chawal" becomes `rice`. How to set it up:
[AI_PHOTOS_SETUP.md](AI_PHOTOS_SETUP.md).

# Data model

The app works with three kinds of information. Sample files live in [`data/`](../data).

## 1. Family member — `data/sample-family.json`

| Field         | Meaning                                         | Example                          |
|---------------|-------------------------------------------------|----------------------------------|
| `id`          | Unique short name                               | `"dadi"`                         |
| `name`        | Display name                                    | `"Dadi"`                         |
| `emoji`       | Avatar shown on cards                           | `"👵"`                           |
| `diet`        | `veg`, `jain`, `eggetarian` or `non-veg`        | `"veg"`                          |
| `avoid`       | Ingredients they must not have (allergy, rule)  | `["sugar"]`                      |
| `dislikes`    | Ingredients they'd rather not have              | `["karela"]`                     |
| `favourites`  | Dishes they love (boosts the score)             | `["poha"]`                       |
| `notes`       | Anything else                                   | `"No onion-garlic on Tuesdays"`  |

`avoid` is a hard rule (the dish is ruled out for that person); `dislikes` is soft (lowers the score).

## 2. Leftover — `data/sample-leftovers.json`

| Field      | Meaning                                  | Example        |
|------------|------------------------------------------|----------------|
| `item`     | What it is                               | `"rice"`       |
| `quantity` | Rough amount                             | `"2 bowls"`    |
| `useBy`    | Date it should be used by (YYYY-MM-DD)   | `"2026-12-02"` |

## 3. Dish — `data/sample-dishes.json`

| Field         | Meaning                                         | Example                       |
|---------------|-------------------------------------------------|-------------------------------|
| `id`          | Unique short name                               | `"lemon-rice"`                |
| `name`        | Display name                                    | `"Lemon Rice"`                |
| `meals`       | When it can be eaten                            | `["breakfast", "lunch"]`      |
| `diet`        | Strictest diet it fits                          | `"veg"`                       |
| `ingredients` | Main ingredients                                | `["rice", "lemon", "peanuts"]`|
| `usesLeftovers` | Leftover items it can use up                  | `["rice"]`                    |
| `minutes`     | Rough cooking time                              | `15`                          |

## How they fit together

For each meal, the suggestion engine will:

1. Drop dishes that break anyone's `diet` or `avoid` rules.
2. Score the rest: **+** for each member it suits, **+** for favourites, **+** for leftovers used
   (more if the `useBy` date is close), **−** for dislikes.
3. Show the top few dishes as cards.

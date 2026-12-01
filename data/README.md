# data/

Sample data, following the shape described in [docs/DATA_MODEL.md](../docs/DATA_MODEL.md):

- `sample-family.json`: a **made-up** family (the Sharmas) that tests every kind of rule
- `sample-leftovers.json`: example leftovers for the tests (in the app, you add your own)
- `sample-dishes.json`: the dish catalogue (42 dishes), each rated on spice, texture, oil, lactose,
  fermentation, cholesterol and how heavy it is on the gut, with the leftovers it uses up
- `recipes.json`: a recipe for every dish (ingredients and steps), written mild and low-oil
- `leftover-items.json`: every leftover the app knows, its type and the names people use for it
  (dahi → curd, chawal → rice)

## Your real family stays private

This repository is public, so real names and health details never go in it.

Put your real family in `data/private/my-family.json` (same shape as `sample-family.json`).
The whole `data/private/` folder is listed in [`.gitignore`](../.gitignore), so Git never saves
it and it never reaches GitHub. It exists only on your computer.

Once the app has sign-in, each user's family will be stored in the app's database, where only
that user can see it.

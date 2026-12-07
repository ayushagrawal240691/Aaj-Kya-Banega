# Setting up the AI features (photo reading and AI plans)

Two AI features, for the families you choose:

- **📷 Photo of leftovers**: take one photo of the leftover bowls and the app lists what's in them, using OpenAI's
**GPT-6.2 Sol**.
- **✨ Plan my day with AI**: two breakfast options, a lunch and a dinner that suit everyone's food
  rules and health notes and, over the day, use up every leftover (as part of good meals), with recipes, using OpenAI's **GPT-6 Luna**
  (smaller and cheaper). Names are never sent, only "Person 1", "Person 2"… with their rules.

Each use costs a little money, paid by whoever owns the API key, so it's only on for families you
choose. Setting it up once turns on both.

## How it works

```
Phone ──photo──▶ Supabase function ──photo──▶ OpenAI
  ▲              (checks: signed in?           │
  │               family allowed? under        │
  │               today's limit?)              │
  └──── "rice · 1 bowl, dal · half katori" ◀───┘
```

- The **API key** is kept on Supabase as a secret. It's never in the app or this repository, so
  nobody can copy it.
- **Only families in `ai_households`** can use it. Others don't see the 📷 button. Only you can add a
  family, from the Supabase SQL Editor.
- **20 AI uses per family per day**, photos and plans together (you can change this).
- Photos aren't saved anywhere. The app shrinks each one to about 1280 pixels before sending it.
- **The models** are set in the code (`MODEL` in `photo.ts` and `plan.ts`), so nobody can switch
  to a pricier one by accident.
- The code: [`supabase/functions/read-leftovers-photo/`](../supabase/functions/read-leftovers-photo/)
  and [`plan-meals/`](../supabase/functions/plan-meals/) (server), [`app/src/photo/`](../app/src/photo/)
  and [`app/src/ai/`](../app/src/ai/) (app).

## Setting it up (one time, about 15 minutes)

### 1. Turn it on for your family (Supabase SQL Editor)

1. Open your project on [supabase.com](https://supabase.com/dashboard) → **SQL Editor** → **New query**.
2. Paste all of [`supabase/003_ai_photos.sql`](../supabase/003_ai_photos.sql) and click **Run**.
   Then do the same with [`supabase/004_ai_photo_check.sql`](../supabase/004_ai_photo_check.sql).
3. New query. Paste the statement below, put **the email you sign in with** between the quotes,
   and click **Run**. It should say "1 row" was added.

   ```sql
   insert into public.ai_households (household_id)
   select m.household_id
   from public.household_members m
   join auth.users u on u.id = m.user_id
   where u.email = 'you@example.com' and m.role = 'owner'
   on conflict do nothing;
   ```

Everyone who joined your family with the family code gets photo reading too.

### 2. Get an API key (OpenAI)

1. Go to [platform.openai.com](https://platform.openai.com) and sign in.
2. **Settings → Billing**: check your credit balance. Prepaid credits expire a year after you buy
   them, so it's good to use them.
3. **Settings → Limits**: set a monthly budget (for example $5), so the bill can never surprise you.
4. **API keys** → **Create new secret key**, name it `aaj-kya-banega`, and copy it. You'll only see it
   once. Don't paste it into a chat, an email or a file.

### 3. Give the key to Supabase

1. In Supabase: **Edge Functions** → **Secrets** (or **Project Settings** → **Edge Functions**).
2. Add a secret named `OPENAI_API_KEY`, paste the key as its value, and save.
3. Optional: a secret `AI_DAILY_LIMIT` = AI uses (photos + plans) per family per day (default 20).

### 4. Let GitHub put the server code on Supabase

The server code goes onto Supabase automatically whenever it changes (the workflow
[`deploy-functions.yml`](../.github/workflows/deploy-functions.yml)). It needs a Supabase access token:

1. In Supabase: click your avatar → **Account preferences** → **Access Tokens** →
   **Generate new token**. Name it `github-deploy` and copy it.
2. On GitHub: this repository → **Settings** → **Secrets and variables** → **Actions** →
   **New repository secret**. Name: `SUPABASE_ACCESS_TOKEN`, value: the token. Save.
3. **Actions** tab → **Deploy Supabase functions** → **Run workflow**. It should go green in a
   minute or two.

### 5. Try it

Open the app, signed in. Under **Leftovers to use up** you'll see **📷 Photo of leftovers**. Put the
bowls on the counter with the lids open, and take a photo. Check the list, remove anything wrong,
and tap **Add**. Then tap **✨ Plan my day with AI** under the leftovers.

## If something goes wrong

| The app says | What to do |
|---|---|
| No 📷 button | Step 1 not done, or you're signed in with a different email. |
| "isn't set up yet (no API key)" | Step 3: the secret must be named exactly `OPENAI_API_KEY`. |
| "The AI key is not working" | The key was deleted or mistyped. Make a new one (step 2) and replace the secret. |
| "busy (or out of credit)" | Add credit on the OpenAI platform, or wait a minute. |
| "The AI had a problem" | Look at the function's **Logs** (below) and tell Claude what it says. |
| "Couldn't reach the photo reader" | Step 4 not done yet, or no internet. |
| "That's all 20 AI uses for today" | The daily limit. It resets at midnight (India time). |

To see the cost: Supabase → **Edge Functions** → `read-leftovers-photo` or `plan-meals` → **Logs**
shows the model and tokens per use, and the OpenAI platform's **Usage** page shows the money.

To turn it off for a family: `delete from public.ai_households where household_id = '...';`

# Setting up photo reading (AI)

Take one photo of the leftover bowls and the app lists what's in them, using AI: **OpenAI**
(GPT-6) or **Claude** (by Anthropic), whichever key you give it. Each photo costs a little money,
paid by whoever owns the API key, so it's only on for families you choose.

## How it works

```
Phone ──photo──▶ Supabase function ──photo──▶ OpenAI (or Claude)
  ▲              (checks: signed in?           │
  │               family allowed? under        │
  │               today's limit?)              │
  └──── "rice · 1 bowl, dal · half katori" ◀───┘
```

- The **API key** is kept on Supabase as a secret. It's never in the app or this repository, so
  nobody can copy it.
- **Only families in `ai_households`** can use it. Others don't see the 📷 button. Only you can add a
  family, from the Supabase SQL Editor.
- **20 photos per family per day** (you can change this).
- Photos aren't saved anywhere. The app shrinks each one to about 1280 pixels before sending it.
- **Which AI:** OpenAI if the `OPENAI_API_KEY` secret is set, otherwise Claude (`ANTHROPIC_API_KEY`).
- **Which model:** the cheap one by default. If it gets things wrong too often, switch to the
  smarter one with the `AI_MODEL` secret (step 3). The most expensive models are blocked.

  | | Cheap (default) | Smarter (if needed) | Blocked |
  |---|---|---|---|
  | OpenAI | `gpt-6-luna` | `gpt-6.1-sol` or `gpt-6.2-sol` | GPT-6 Astra |
  | Claude | `claude-haiku-5-5` | `claude-sonnet-5-5` | Claude Opus |
- The code: [`supabase/functions/read-leftovers-photo/`](../supabase/functions/read-leftovers-photo/)
  (server) and [`app/src/photo/`](../app/src/photo/) (app).

## Setting it up (one time, about 15 minutes)

### 1. Turn it on for your family (Supabase SQL Editor)

1. Open your project on [supabase.com](https://supabase.com/dashboard) → **SQL Editor** → **New query**.
2. Paste all of [`supabase/003_ai_photos.sql`](../supabase/003_ai_photos.sql) and click **Run**.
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

(Prefer Claude? Make a key at [console.anthropic.com](https://console.anthropic.com) instead, and
use the secret name `ANTHROPIC_API_KEY` in step 3.)

### 3. Give the key to Supabase

1. In Supabase: **Edge Functions** → **Secrets** (or **Project Settings** → **Edge Functions**).
2. Add a secret named `OPENAI_API_KEY`, paste the key as its value, and save.
3. Optional settings, as more secrets:
   - `AI_MODEL` = a smarter model from the table above, e.g. `gpt-6.1-sol`
   - `AI_DAILY_LIMIT` = photos per family per day (default 20)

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
and tap **Add**.

## If something goes wrong

| The app says | What to do |
|---|---|
| No 📷 button | Step 1 not done, or you're signed in with a different email. |
| "isn't set up yet (no API key)" | Step 3: the secret must be named exactly `OPENAI_API_KEY`. |
| "The AI key is not working" | The key was deleted or mistyped. Make a new one (step 2) and replace the secret. |
| "busy (or out of credit)" | Add credit on the OpenAI platform, or wait a minute. |
| "The AI had a problem" | Look at the function's **Logs** (below). If it says the model doesn't exist, set `AI_MODEL` to another one from the table. |
| "Couldn't reach the photo reader" | Step 4 not done yet, or no internet. |
| "That's all 20 photos for today" | The daily limit. It resets at midnight (India time). |

To see each photo's cost: Supabase → **Edge Functions** → `read-leftovers-photo` → **Logs** shows
the model and tokens per photo, and the OpenAI platform's **Usage** page shows the money.

To turn it off for a family: `delete from public.ai_households where household_id = '...';`

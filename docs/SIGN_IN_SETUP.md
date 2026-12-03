# Setting up sign-in (Supabase + Google)

A one-time setup, about 15 minutes. You need a Google account. Everything here is free.

**Never share the Google "Client secret" or the Supabase database password** with anyone,
and never put them in this repository. They're only pasted into the Supabase dashboard.
The two values you send to set up the app (the Project URL and the publishable key) are
public by design: the database's security rules protect the data, not those values.

## A. Create the Supabase project

1. Go to [supabase.com](https://supabase.com), click **Start your project**, and sign in
   (Continue with GitHub is easiest).
2. **New project**:
   - Name: `aaj-kya-banega`
   - Database password: click **Generate**, and save it in your password manager
   - Region: **South Asia (Mumbai)**, closest to home
   - Plan: Free
3. When it's ready, open **SQL Editor → New query**, paste the whole of
   [`supabase/schema.sql`](../supabase/schema.sql), and click **Run**.
   You should see *"Success. No rows returned"*.
4. **Authentication → URL Configuration**:
   - Site URL: `https://ayushagrawal240691.github.io/Aaj-Kya-Banega/`
   - Redirect URLs: add both of these
     - `https://ayushagrawal240691.github.io/Aaj-Kya-Banega/**`
     - `http://localhost:5173/**`
5. **Authentication → Sign In / Providers → Google**: copy the **Callback URL** shown there
   (it looks like `https://abcdefgh.supabase.co/auth/v1/callback`). Keep this tab open.

Later additions to the database come as extra files in `supabase/`, numbered in order.
Run each one once, the same way:

- [`supabase/002_meal_history.sql`](../supabase/002_meal_history.sql): remembers what was cooked
  (it helps with variety; Cook this now opens the recipe instead)
- [`supabase/003_ai_photos.sql`](../supabase/003_ai_photos.sql): photo reading with AI, for chosen
  families only. Follow [AI_PHOTOS_SETUP.md](AI_PHOTOS_SETUP.md), which includes this step.
- [`supabase/004_ai_photo_check.sql`](../supabase/004_ai_photo_check.sql): the check the photo reader
  uses (is it on for my family, and is a photo left today?)

## B. Create the Google sign-in client

6. Go to [console.cloud.google.com](https://console.cloud.google.com) and create a new project
   called `Aaj Kya Banega`.
7. Search for **Google Auth Platform** (or "OAuth consent screen") and click **Get started**:
   - App name: `Aaj Kya Banega`, support email: yours
   - Audience: **External**
   - Contact email: yours, agree to the policy, **Create**
8. **Clients → Create client**:
   - Application type: **Web application**, name: `Aaj Kya Banega`
   - Authorized JavaScript origins: `https://ayushagrawal240691.github.io` and `http://localhost:5173`
   - Authorized redirect URIs: the **Callback URL** from step 5
   - **Create**, then copy the **Client ID** and **Client secret**
9. **Audience → Publish app**. Without this, only people you list as "test users" can sign in.
   The app only asks for name and email, so Google doesn't need to review it.

## C. Connect them

10. Back in Supabase (step 5's tab): switch Google **on**, paste the **Client ID** and
    **Client secret**, and **Save**.
11. Find the **Project URL** and the **Publishable key** (starts with `sb_publishable_`):
    Supabase dashboard → **Connect** (top of the page), or **Project Settings → API Keys**.
    These two go into the app (`app/.env.local` on your computer, and the deploy workflow).

## D. Add your family (owner, once)

12. On your computer, in `app/`, run `npm run dev` and open http://localhost:5173.
13. **Sign in with Google**, then click **Create my family**. This uploads
    `data/private/my-family.json` to your private family in the database.
14. Click **Invite** next to the family code and send it to your family. They open the link,
    sign in with Google, and enter the code.

To change the family, sign in as the owner and click **✏️ Edit family**. (Or edit
`my-family.json`, run the app on your computer and click **Update family from private file**,
which replaces anything changed in the app.)

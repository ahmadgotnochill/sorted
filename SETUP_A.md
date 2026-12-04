# Setup A checklist: GitHub, Supabase, Vercel, keys

Time needed: about 40 minutes. Do the parts in order. Tick each box as you go.
You need three free accounts: GitHub, Supabase, Vercel. Use a **personal** GitHub account (Vercel's free Hobby plan can't deploy repositories owned by an organisation).

---

## Part 1: Unzip and open the project

- [ ] Right-click `sorted-steps-1-2.zip` > **Extract All...** > type `C:\Projects` > **Extract**.
- [ ] Check that `C:\Projects\sorted\package.json` exists directly (not `C:\Projects\sorted\sorted\...`). If it's nested, move the inner folder up.
- [ ] Open VS Code > **File > Open Folder...** > choose `C:\Projects\sorted` > **Select Folder** > click **Yes, I trust the authors**.
- [ ] Open a terminal: **Terminal > New Terminal**. Type `node -v` and press Enter. It should print `v26.something`.
- [ ] Type `npm install` and press Enter. Wait 1-2 minutes. Warnings are normal; red "npm error" lines are not.
- [ ] Type `npm test`. You should see `# pass 17` and `# fail 0`.

*What this does: `npm install` downloads the libraries listed in `package.json` into a `node_modules` folder (never uploaded to GitHub).*

## Part 2: Supabase (database + login system)

- [ ] Go to supabase.com > **Sign in** (GitHub login is easiest) > **New project**.
- [ ] Name: `sorted`. Database password: click **Generate a password** and save it in a password manager (the app doesn't use it, but you can't see it again). Region: the nearest one to you (for Lahore, South Asia / Mumbai if offered). Plan: **Free**. Click **Create new project** and wait about 2 minutes.
- [ ] Left sidebar > **SQL Editor** > **New query**.
- [ ] In VS Code open `supabase/schema.sql`, press **Ctrl+A**, then **Ctrl+C**. Go back to Supabase, click in the query box, press **Ctrl+V**, then click **Run** (or Ctrl+Enter). If a confirmation pop-up appears, confirm it.
- [ ] The result at the bottom should list 8 tables, each with `rls_enabled = true`. (Running the file twice is safe.)
- [ ] Left sidebar > **Table Editor**: you should see the 8 tables, and none should be labelled "UNRESTRICTED".
- [ ] Get your keys. Click the green **Connect** button at the top of the project page, or the gear icon > **API Keys**:
  - **Project URL**: looks like `https://abcdefgh.supabase.co`
  - **Publishable key**: starts with `sb_publishable_`
  - **Secret key**: in the **Secret keys** section, reveal and copy the default key, starts with `sb_secret_`. If there is none, click to create one.
  - Keep the secret key private: never paste it into chat, GitHub, or screenshots.

*What this does: the SQL creates your tables and switches on row-level security with no public policies, so only your server (using the secret key) can touch data.*

## Part 3: Local environment keys and a first run

- [ ] In the VS Code terminal run: `Copy-Item .env.example .env.local`
- [ ] Open `.env.local` and fill in:

| Variable | Value |
|---|---|
| `SUPABASE_URL` | Project URL from Part 2 |
| `SUPABASE_PUBLISHABLE_KEY` | the `sb_publishable_...` key |
| `SUPABASE_SECRET_KEY` | the `sb_secret_...` key |
| `SESSION_SECRET` | run `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` in the terminal and paste the 64-character result |

- [ ] Save the file (Ctrl+S). Run `npm run dev`, then open http://localhost:3000.
- [ ] Create an account, create a class, and check the invite code appears. Stop the server with **Ctrl+C** in the terminal.

*`.env.local` is ignored by Git, so your keys never reach GitHub.*

## Part 4: GitHub upload

- [ ] github.com > click **+** (top right) > **New repository**. Name: `sorted`. Choose **Private**. Do **not** tick "Add a README", ".gitignore" or "license". Click **Create repository**.
- [ ] In the VS Code terminal run these one at a time (replace `YOUR-USERNAME`):

```
git init
git add .
git status
```

- [ ] Look at the `git status` list: it must **not** show `.env.local` or `node_modules`. If either appears, stop and tell me.

```
git commit -m "Steps 1-2: scaffold, design system, schema, login, class spaces"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/sorted.git
git push -u origin main
```

- [ ] If Git says "Please tell me who you are", run `git config --global user.name "Your Name"` and `git config --global user.email "you@example.com"` (use your GitHub email), then repeat the commit.
- [ ] A browser window may open asking you to sign in to GitHub: approve it.
- [ ] Refresh the GitHub repository page: you should see the project files, with `.env.example` present and `.env.local` absent.

## Part 5: Vercel (hosting) and environment keys

- [ ] vercel.com > **Sign Up** > **Continue with GitHub** (choose the free **Hobby** plan, personal use).
- [ ] **Add New... > Project**. Under **Import Git Repository** find `sorted` and click **Import**. If it's not listed, click **Adjust GitHub App Permissions**, give Vercel access to the `sorted` repository, and come back.
- [ ] On the configure page leave **Framework Preset = Next.js** and everything else as is.
- [ ] Open **Environment Variables** and add the same 4 variables as Part 3, name and value each (you can paste the whole `.env.local` contents into the first "Key" box and Vercel fills them in). Use the same values.
- [ ] Click **Deploy** and wait 1-2 minutes. When you see the congratulations screen, click **Continue to Dashboard**, then **Visit**.
- [ ] Check the Node version: project > **Settings > Build and Deployment > Node.js Version**. It should show 26.x (your `package.json` already requests it).
- [ ] Open `https://YOUR-APP.vercel.app/api/health`. You should see `{"ok":true}`.

*From now on, every `git push` to `main` redeploys automatically.*

## Part 6: Smoke test on the live site

- [ ] Sign up and create a class. The invite code appears as `XXXX-XXXX`.
- [ ] Open a **private/incognito window**, sign up as a second person, and join using the code on the "Your classes" page.
- [ ] Log out, open the invite link (the **Copy link** button) in the incognito window: it should ask you to log in, then show "Join ...?".
- [ ] Check the class page now lists 2 members, and that a person who is not in the class gets "We can't find that page" for its address.
- [ ] Tab bar works: Courses, Timeline and Workload show "Not built yet" (expected for this step).

## If something goes wrong

| Symptom | Likely cause and fix |
|---|---|
| "Missing environment variable ..." | A key is missing in `.env.local` (local) or Vercel > Settings > Environment Variables (live). After adding on Vercel, click **Redeploy**. |
| `/api/health` shows `{"ok":false}` | SQL not run, or wrong URL/secret key. Check Vercel > project > **Logs** for the message. |
| "relation ... does not exist" in logs | Part 2 SQL was not run (or the wrong project). Run it again. |
| Logged out immediately after login | `SESSION_SECRET` missing, or shorter than 32 characters. |
| "Invalid API key" | A key was pasted into the wrong variable (publishable vs secret). |
| `git push` rejected or asks for a password | Sign in through the browser window Git opens, or run `git remote -v` and check the repository address. |

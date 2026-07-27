# LA Marathon 2027 Training Dashboard

A zero-cost, static training dashboard hosted on GitHub Pages that tracks your
31-week LA Marathon plan against your actual Strava activities.

## How it works

1. A GitHub Actions workflow (`.github/workflows/update-data.yml`) runs daily,
   pulls your latest activities from the Strava API, and commits the result
   to `data/activities.json`.
2. `data/plan.json` contains your full 31-week training plan (target long run,
   weekly volume, phase, and session notes per week).
3. `index.html` + `app.js` (loaded via GitHub Pages) read both JSON files
   client-side and render:
   - Countdown to race day
   - Planned vs actual weekly mileage (bar chart)
   - Planned vs actual long run progression (line chart)
   - This week's target session
   - A table of your 15 most recent Strava activities

No servers, no paid hosting, no database. Everything is static files + a
scheduled GitHub Action.

---

## Setup Instructions

### 1. Create the GitHub repository

1. Create a **public** repository on GitHub (public is required for GitHub
   Pages to work on the free tier without GitHub Pro/Enterprise).
2. Push this entire folder's contents to the root of that repository.

```bash
git init
git add .
git commit -m "Initial dashboard setup"
git branch -M main
git remote add origin https://github.com/<your-username>/<repo-name>.git
git push -u origin main
```

### 2. Register a Strava API application

1. Go to https://www.strava.com/settings/api and create an application.
   - Application Name: anything, e.g. "LA Marathon Dashboard"
   - Website: your GitHub Pages URL (can be a placeholder for now)
   - Authorization Callback Domain: `localhost` (only needed for the one-time
     manual authorization step below)
2. Note your **Client ID** and **Client Secret** from that page.

### 3. Get your Strava refresh token (one-time manual step)

Strava requires a one-time browser authorization to generate a refresh token.
This token is what your GitHub Action will use forever afterward (it does not
expire unless revoked).

1. Build this URL, replacing `YOUR_CLIENT_ID`:

```
https://www.strava.com/oauth/authorize?client_id=YOUR_CLIENT_ID&response_type=code&redirect_uri=http://localhost/exchange_token&approval_prompt=force&scope=activity:read_all
```

2. Open it in your browser, log in, and click "Authorize."
3. You'll be redirected to a `localhost` URL that fails to load (that's
   expected) — copy the `code=` value from the browser's address bar.
4. Exchange that code for tokens by running this in your terminal (needs
   `curl`, available by default on Mac):

```bash
curl -X POST https://www.strava.com/oauth/token \
  -d client_id=YOUR_CLIENT_ID \
  -d client_secret=YOUR_CLIENT_SECRET \
  -d code=YOUR_CODE_FROM_STEP_3 \
  -d grant_type=authorization_code
```

5. The JSON response includes `refresh_token` — save this value.

### 4. Add secrets to your GitHub repository

In your repo: **Settings > Secrets and variables > Actions > New repository secret**.
Add all three:

| Secret name | Value |
|---|---|
| `STRAVA_CLIENT_ID` | Your Client ID from step 2 |
| `STRAVA_CLIENT_SECRET` | Your Client Secret from step 2 |
| `STRAVA_REFRESH_TOKEN` | The refresh_token from step 3 |

These are encrypted and never visible in logs or to anyone browsing your
public repo — this is what makes it safe to keep the repo public.

### 5. Enable GitHub Pages

1. In your repo: **Settings > Pages**.
2. Under "Build and deployment," set Source to **Deploy from a branch**.
3. Select branch `main`, folder `/ (root)`, then Save.
4. GitHub will give you a URL like:
   `https://<your-username>.github.io/<repo-name>/`

### 6. Run the workflow for the first time

1. Go to the **Actions** tab in your repo.
2. Select "Update Strava Data" on the left.
3. Click **Run workflow** (manual trigger) to test it immediately instead of
   waiting for the daily 06:00 UTC schedule.
4. Check that `data/activities.json` gets updated and committed automatically.

### 7. Visit your dashboard

Open your GitHub Pages URL. It should show your countdown, planned vs actual
mileage charts, current week's target session, and recent activities.

---

## Ongoing maintenance

- The workflow runs automatically every day at 06:00 UTC — no action needed
  from you.
- If you ever change your training plan, edit `data/plan.json` directly and
  push the change; the dashboard picks it up on next page load.
- Strava refresh tokens don't expire unless you revoke app access, so this
  should run indefinitely at zero cost.

## Cost breakdown (all $0)

- GitHub public repo: free
- GitHub Pages hosting: free
- GitHub Actions: free tier includes 2,000 minutes/month for public repos,
  this workflow uses under 1 minute/run
- Strava API: free for personal use within rate limits (100 req/15min,
  1,000 req/day)

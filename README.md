# LIFE OS — free personal life manager

A responsive, installable PWA starter. It runs locally in the browser and can optionally sync records to Google Sheets and create events in Google Calendar.

## Important honesty about the "AI"
This version does **not** call a paid AI API. Its built-in assistant is a transparent rule-based manager that ranks tasks, surfaces overdue work and creates a coaching prompt you can paste into ChatGPT. It is not a background autonomous language model.

## Files
- `index.html` — responsive dark interface
- `app.js` — task/goal logic, planner, analytics, Google Sheets + Calendar API integration
- `manifest.webmanifest`, `sw.js`, `icon.svg` — PWA install/offline shell

## Run locally
A PWA requires HTTPS or localhost. For a quick local test, use VS Code Live Server or:
`python -m http.server 8000`
Then open `http://localhost:8000` (service worker works on localhost).

## Publish free with GitHub Pages
1. Create a GitHub repository named `life-os`.
2. Upload all files from this folder to the repository root.
3. In repository Settings → Pages, deploy from `main` / root.
4. Open the published HTTPS URL on your phone.
5. In Chrome menu choose **Install app** or **Add to Home screen**.

## Google Sheets + Calendar setup (free quotas)
You need a Google account and a Google Cloud project. No paid API key or client secret is placed in this frontend.

1. Open https://console.cloud.google.com/
2. Create a project, e.g. `LIFE OS`.
3. Enable **Google Sheets API** and **Google Calendar API**.
4. Configure OAuth consent screen / Google Auth Platform. Add yourself as a test user if the app remains in testing.
5. Create an OAuth Client ID of type **Web application**.
6. Add your exact GitHub Pages origin to **Authorized JavaScript origins** (e.g. `https://YOURNAME.github.io`). Do not add a path.
7. Copy the OAuth Client ID.
8. Create a Google Sheet. Copy its ID from the URL:
   `https://docs.google.com/spreadsheets/d/SPREADSHEET_ID/edit`
9. In LIFE OS → Settings, paste the OAuth Client ID and Spreadsheet ID, then click **Save & connect Google**.
10. Complete Google consent. The app creates `Goals`, `Tasks`, and `Plans` tabs and syncs records.

### OAuth and privacy
- The browser requests Sheets and Calendar scopes only.
- Access tokens are held in memory and are not written to local storage.
- The OAuth Client ID is public by design; never put a client secret in frontend code.
- Your Google Sheet and Calendar are accessed under your own Google account.
- You can disconnect from Settings. Disconnecting does not revoke the Google grant; remove app access from your Google Account security settings if you want to revoke it fully.

## Current scheduling behaviour
- Routine: wake 05:30, workout 05:45–06:30, fixed weekday commitment 09:00–16:00, evening review, sleep preparation.
- Weekends omit the fixed weekday commitment and use flexible daytime work windows.
- Up to four highest-ranked tasks are placed into available windows.
- Ranking combines user-entered importance, urgency, deadline proximity and priority label.
- Existing Calendar events are **not yet read and collision-checked by this first build**. Review the generated schedule before relying on it; avoid using auto-plan on a day with unusual appointments until that is added.
- Calendar events are created for today's plan only. Re-running sync does not create duplicates for rows with stored event IDs.
- The browser app does not run a background daily trigger while closed. For fully automatic morning planning, a later Apps Script time trigger is needed.

## Backups
Use Settings → Export backup regularly. Data stored locally is specific to the browser/device until Google sync is connected.

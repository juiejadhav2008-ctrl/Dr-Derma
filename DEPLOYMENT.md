# Deploying to Vercel

The frontend and backend deploy together as one Vercel project, using `vercel.json`. This relies on Vercel Services, which is in beta and available on all plans.

## 1. Put the code on GitHub

Use a repository on the GitHub account you will connect to Vercel. Check that `.env`, `dermavision.db` and `backend/uploads/` are **not** in it.

## 2. Import the project

1. Sign in at [vercel.com](https://vercel.com) with GitHub.
2. Choose **Add New > Project** and pick the repository.
3. Keep the root directory as the top folder. Vercel reads `vercel.json` for the rest.
4. The first deployment fails until steps 3 and 4 are done. That is expected.

## 3. Add a database

In the project, open **Storage**, create a **Neon** Postgres database and connect it. This adds `DATABASE_URL`. Accounts, scans and photos are all stored there, and tables are created on first start.

Choose the **Singapore** region and the free plan. The backend runs in Singapore too (`regions` in `vercel.json`), and keeping them together makes the app faster. If you pick another database region, change `vercel.json` to match.

## 4. Add environment variables

In **Settings > Environment Variables**:

| Name | Needed? | Value |
|---|---|---|
| `JWT_SECRET_KEY` | Yes | A new random value: `python -c "import secrets; print(secrets.token_urlsafe(48))"` |
| `GROQ_API_KEY` | Optional | From [console.groq.com](https://console.groq.com). Without it, the chatbot uses built-in answers |
| `SMTP_HOST`, `SMTP_USERNAME`, `SMTP_PASSWORD` | Optional | Turns on "Forgot Password". For Gmail: `smtp.gmail.com`, the address, and an [App Password](https://myaccount.google.com/apppasswords) |

Do not set `MEDIA_BACKEND`, `ENVIRONMENT` or `CORS_ORIGINS`. The defaults are right for Vercel.

## 5. Deploy and check

Redeploy from the **Deployments** tab, then:

1. Open `/api/health`. It should say `healthy`.
2. Sign up, run a scan with real photos, refresh the page and check the photos still load.
3. Open the report, the routine and the chatbot.
4. If email is set up, try "Forgot Password".

## 6. Make yourself an admin

Sign up on the live site. Then, on your computer, with `DATABASE_URL` copied from Vercel:

```powershell
$env:DATABASE_URL = "postgres://..."
.\.venv\Scripts\python.exe scripts\create_admin.py you@example.com
Remove-Item Env:DATABASE_URL
```

## If something goes wrong

Open the deployment's **Logs** tab.

| Message | Fix |
|---|---|
| `DATABASE_URL is required in production` | Connect the database (step 3), then redeploy |
| `JWT_SECRET_KEY is missing, a placeholder, or shorter...` | Add it (step 4), then redeploy |
| `Password reset email failed` | Check the SMTP values. Gmail needs an App Password |

## Good to know

- **Photo storage:** a scan with five photos takes very roughly 1 to 2 MB, so a small free database holds a few hundred. Keep an eye on usage in Neon.
- **Request limits:** the app limits requests per visitor, but each Vercel instance counts separately. For stricter limits, add rate-limit rules in Vercel's **Firewall**.
- **First request:** after a quiet period, the first request takes longer while the backend starts.
- **Backups:** `scripts/backup_data.py` only covers local SQLite data. Use Neon's restore features for the live database.

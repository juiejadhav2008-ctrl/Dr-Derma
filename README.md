# Dr.Derma / DermaVision AI

Dr.Derma analyses photos of the face and scalp, gives skin and hair health scores, and suggests a care routine. It also has progress tracking, printable reports and a skincare chatbot.

> **Not a medical device.** No trained AI model is included. Scores come from rule-based image processing (OpenCV) guided by MediaPipe face landmarks. They are estimates, not a diagnosis.

## How it is built

| Part | Technology |
|---|---|
| Frontend | React 18, TypeScript, Vite, Tailwind CSS |
| Backend | Python 3.12, FastAPI, SQLAlchemy |
| Image analysis | OpenCV, MediaPipe Face Landmarker |
| Database | SQLite on your computer, Postgres in production |
| Chatbot | Groq, with a built-in offline knowledge base as fallback |

```
backend/app/        API: routers/, services/, models/, schemas/, ml/
backend/test_*.py   Automated tests
frontend/src/       Web app: views/, components/, api.ts
scripts/            Create an admin, back up and restore local data
vercel.json         Vercel setup for both parts
```

## Run it on your computer (Windows)

You need Python 3.12 and Node.js 22.12 or newer.

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt
cd frontend; npm install; cd ..
copy .env.example .env
python -c "import secrets; print(secrets.token_urlsafe(48))"
```

Paste the printed value into `.env` as `JWT_SECRET_KEY`, then start everything with `.\run_all.bat` and open http://localhost:5173. API docs are at http://127.0.0.1:8000/docs.

To use Docker instead, create `.env` the same way and run `docker compose up --build`.

## Tests

Run `.\test_backend.bat`, or:

```powershell
.\.venv\Scripts\python.exe -m pip install -r backend\requirements-dev.txt
cd backend
..\.venv\Scripts\python.exe -m pytest test_production.py
..\.venv\Scripts\python.exe test_suite.py
```

## Put it online

See [DEPLOYMENT.md](DEPLOYMENT.md) for the Vercel steps.

## Make someone an admin

Sign up in the app first, then run:

```powershell
.\.venv\Scripts\python.exe scripts\create_admin.py someone@example.com
```

## Privacy

- Scan photos open only for their owner or an admin, through links that expire.
- Deleting a scan or an account also deletes its photos.
- When `GROQ_API_KEY` is set, chat messages go to Groq together with the user's age, gender, skin and hair type and latest scores. The question is also sent to DuckDuckGo for background information. Usernames, emails and photos are not sent.
- Never commit `.env`, databases or photos. `.gitignore` already excludes them.

## Adding a trained model

See [ML_MODEL_INTEGRATION_GUIDE.md](ML_MODEL_INTEGRATION_GUIDE.md).

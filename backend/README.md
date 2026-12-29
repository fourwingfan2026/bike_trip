# Backend

FastAPI backend for the bike trip app. Uses Python 3.12 and [uv](https://docs.astral.sh/uv/).

Run all commands from this folder.

## Setup

```powershell
uv sync
```

This creates `.venv` and installs the exact versions in `uv.lock`.

## Run

```powershell
uv run fastapi dev app/main.py
```

- API docs: http://127.0.0.1:8000/docs
- Health check: http://127.0.0.1:8000/health

## Accounts

| Endpoint | Job |
| --- | --- |
| `POST /auth/signup` | Create an account |
| `POST /auth/login` | Check email and password, return a token |
| `GET /auth/me` | Return the logged-in user |
| `POST /auth/logout` | Cancel the token |
| `POST /auth/otp/request` | Text a one-time code to a phone number |
| `POST /auth/otp/verify` | Check the code, create the account if new, return a token |
| `POST /auth/google` | Check a Google ID token, return a token |
| `POST /auth/apple` | Check an Apple identity token, return a token |

Send the token as `Authorization: Bearer <token>`. In `/docs`, click **Authorize** and paste it.

A login ends on logout or after 30 days without use. To make an endpoint need login, add a `user: CurrentUser` parameter (from `app/dependencies.py`).

## One-time codes, Google and Apple

Copy `.env.example` to `.env`, fill it in, and start the server with it:

```powershell
uv run --env-file .env fastapi dev app/main.py
```

A sign-in method that has no settings replies with 503.

- A code lasts 5 minutes, works once, and allows 5 guesses.
- A number can get one code every 30 seconds and 5 an hour. One IP address can get 20 an hour.
- Phone, Google and Apple sign-ins are separate accounts from each other and from password accounts. None are linked automatically. If a Google or Apple email already belongs to an account, the reply is 409.

Before going live: serve over HTTPS; if there is a proxy in front, configure it so the server sees each caller's IP address; and set spending limits in Twilio. An Apple or Google token can be reused until it expires, so it must never be logged.

## Test

```powershell
uv run pytest
```

Tests use a temporary database, not the real one.

## Add a package

```powershell
uv add <package>
```

## Database

SQLite, stored at `C:\dev\bike_data\bike_trip.db`. The file and tables are created when the server starts.

To use a different database, set `DATABASE_URL` before starting the server:

```powershell
$env:DATABASE_URL = "sqlite:///C:/some/folder/bike_trip.db"
```

Missing tables are created automatically. An older SQLite `users` table is upgraded at startup so that email, phone and password can be empty; back up the database first. Other changes to existing tables are not applied.

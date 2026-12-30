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

To let a phone on the same Wi-Fi connect, add `--host 0.0.0.0`.

- API docs: http://127.0.0.1:8000/docs
- Health check: http://127.0.0.1:8000/health

## Accounts

| Endpoint | Job |
| --- | --- |
| `POST /auth/signup` | Create an account |
| `POST /auth/login` | Check email and password, return a token |
| `GET /auth/me` | Return the logged-in user |
| `POST /auth/logout` | Cancel the token |

Send the token as `Authorization: Bearer <token>`. In `/docs`, click **Authorize** and paste it.

A login ends on logout or after 30 days without use. To make an endpoint need login, add a `user: CurrentUser` parameter (from `app/dependencies.py`).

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

Missing tables are created automatically, but changes to existing tables are not applied.

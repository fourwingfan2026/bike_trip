# Backend

FastAPI backend for the bike trip app. Uses Python 3.12.

Run all commands from this folder, in PowerShell.

## Setup

```powershell
py -3.12 -m venv .venv
.venv\Scripts\python -m pip install -r requirements-dev.txt
```

## Run

```powershell
.venv\Scripts\python -m fastapi dev app/main.py
```

- Health check: http://127.0.0.1:8000/health
- API docs: http://127.0.0.1:8000/docs

## Test

```powershell
.venv\Scripts\python -m pytest
```

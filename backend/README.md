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

## Vehicles and services

Bikes and cars share the same endpoints. All of them need login, and users only see their own vehicles.

| Endpoint | Job |
| --- | --- |
| `POST /vehicles`, `GET /vehicles` | Add a vehicle, list mine with service status |
| `GET`, `PATCH`, `DELETE /vehicles/{id}` | View, edit (including km) or delete a vehicle |
| `POST /vehicles/{id}/services`, `GET /vehicles/{id}/services` | Add a service, see the history |
| `PATCH`, `DELETE /vehicles/{id}/services/{service_id}` | Correct or delete a service |

A service is due by km or by days, whichever comes first, counted from the latest service. The rules are in `app/service_schedule.py`. Dates use Indian time, and costs are in whole rupees.

## Trips

People join a trip with its invite code. Each member brings a vehicle or is a passenger.

| Endpoint | Job | Who |
| --- | --- | --- |
| `POST /trips`, `GET /trips` | Create a trip, list mine | Anyone logged in |
| `POST /trips/join` | Join with an invite code | Anyone logged in |
| `GET /trips/{id}` | See the trip and its members | Members |
| `PATCH /trips/{id}` | Edit | Organiser |
| `POST /trips/{id}/cancel` | Cancel | Organiser |
| `DELETE /trips/{id}/members/{user_id}` | Remove someone, who then can't rejoin | Organiser |
| `POST /trips/{id}/leave` | Leave | Members, not the organiser |
| `PUT /trips/{id}/my-ride` | Choose a vehicle and seats to offer, or become a passenger | Members |
| `PUT`, `DELETE /trips/{id}/my-seat` | Take or give up a free seat | Passengers |
| `DELETE /trips/{id}/my-passengers/{user_id}` | Free a seat in my vehicle | Riders |

A bike can offer 1 seat and a car up to 4, so 5 people including the driver.

Each member's `ride_status` is `solo`, `seats_free`, `seats_full`, `passenger` or `needs_seat`.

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

from datetime import date, timedelta

import pytest
from sqlalchemy import select

from app.models import ServiceRecord, Vehicle
from app.service_schedule import get_service_status, today_in_india

KTM = {
    "vehicle_type": "bike",
    "brand": "KTM",
    "model": "390 Duke",
    "current_km": 12_400,
}


def log_in(client, email: str) -> dict[str, str]:
    """Create an account and return the header that proves its login."""
    details = {"email": email, "password": "correct-horse"}
    client.post(
        "/auth/signup",
        json=details | {"full_name": "Test Rider", "phone": "9876543210"},
    )
    token = client.post("/auth/login", json=details).json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture
def ravi(client):
    """The client, logged in as Ravi."""
    client.headers.update(log_in(client, "ravi@example.com"))
    return client


def days_ago(days: int) -> str:
    return (today_in_india() - timedelta(days=days)).isoformat()


def add(client, **changes) -> dict:
    response = client.post("/vehicles", json=KTM | changes)
    assert response.status_code == 201, response.text
    return response.json()


def add_service(client, vehicle_id: int, **changes) -> dict:
    details = {"service_date": days_ago(0), "km": 12_400, "work_done": "Oil change"}
    response = client.post(f"/vehicles/{vehicle_id}/services", json=details | changes)
    assert response.status_code == 201, response.text
    return response.json()


@pytest.mark.parametrize(
    ("current_km", "today", "state"),
    [
        (14_499, date(2027, 1, 1), "ok"),
        (14_500, date(2027, 1, 1), "due_soon"),
        (15_000, date(2027, 1, 1), "due_soon"),
        (15_001, date(2027, 1, 1), "overdue"),
        (12_000, date(2027, 3, 31), "ok"),
        (12_000, date(2027, 4, 1), "due_soon"),
        (12_000, date(2027, 4, 8), "due_soon"),
        (12_000, date(2027, 4, 9), "overdue"),
    ],
)
def test_service_is_due_by_km_or_days(current_km, today, state) -> None:
    vehicle = Vehicle(
        current_km=current_km,
        service_every_km=5_000,
        service_every_days=180,
        start_km=0,
        start_date=date(2020, 1, 1),
        services=[
            ServiceRecord(service_date=date(2026, 10, 10), km=10_000),
            ServiceRecord(service_date=date(2026, 4, 1), km=5_000),
        ],
    )

    status = get_service_status(vehicle, today)

    assert status.state == state
    assert (status.due_km, status.due_date) == (15_000, date(2027, 4, 8))


def test_bikes_and_cars_get_their_own_defaults(ravi) -> None:
    bike = add(ravi, registration_number="ts 09-ab 1234")
    add(ravi, vehicle_type="car", brand="Tata", model="Nexon")

    assert bike["registration_number"] == "TS09AB1234"
    vehicles = ravi.get("/vehicles").json()
    assert [
        (v["vehicle_type"], v["service_every_km"], v["service_every_days"])
        for v in vehicles
    ] == [("bike", 5_000, 180), ("car", 10_000, 365)]


def test_unknown_last_service_counts_from_today(ravi) -> None:
    status = add(ravi)["service_status"]

    assert status["state"] == "ok"
    assert (status["km_left"], status["days_left"]) == (5_000, 180)


def test_last_service_starts_the_history(ravi) -> None:
    vehicle = add(ravi, last_service={"service_date": days_ago(30), "km": 7_200})

    assert vehicle["service_status"]["state"] == "overdue"
    assert vehicle["service_status"]["km_left"] == -200
    history = ravi.get(f"/vehicles/{vehicle['id']}/services").json()
    assert [s["work_done"] for s in history] == ["General service"]


def test_new_service_restarts_the_count_and_raises_km(ravi) -> None:
    vehicle = add(ravi, last_service={"service_date": days_ago(200), "km": 7_000})
    add_service(ravi, vehicle["id"], km=12_600, cost=2500)

    vehicle = ravi.get(f"/vehicles/{vehicle['id']}").json()
    assert vehicle["current_km"] == 12_600
    assert vehicle["service_status"]["state"] == "ok"
    assert vehicle["service_status"]["due_km"] == 17_600


def test_history_is_latest_first(ravi) -> None:
    vehicle_id = add(ravi)["id"]
    for days, km in [(100, 9_000), (10, 12_000), (300, 4_000)]:
        add_service(ravi, vehicle_id, service_date=days_ago(days), km=km)

    history = ravi.get(f"/vehicles/{vehicle_id}/services").json()
    assert [s["km"] for s in history] == [12_000, 9_000, 4_000]


def test_edit_vehicle_changes_only_what_is_sent(ravi) -> None:
    vehicle = add(ravi, year=2023)
    url = f"/vehicles/{vehicle['id']}"

    updated = ravi.patch(url, json={"current_km": 17_000}).json()
    assert updated["service_status"]["state"] == "due_soon"
    assert (updated["brand"], updated["year"]) == ("KTM", 2023)

    assert ravi.patch(url, json={"year": None}).json()["year"] is None
    assert ravi.patch(url, json={"brand": None}).status_code == 422


def test_correcting_km_typed_too_high_corrects_the_reminder(ravi) -> None:
    vehicle = add(ravi, current_km=124_000)

    updated = ravi.patch(f"/vehicles/{vehicle['id']}", json={"current_km": 12_400})

    assert updated.json()["service_status"]["due_km"] == 17_400


def test_km_cannot_be_below_a_recorded_service(ravi) -> None:
    last_service = {"service_date": days_ago(1), "km": 12_401}
    response = ravi.post("/vehicles", json=KTM | {"last_service": last_service})
    assert response.status_code == 422
    assert ravi.get("/vehicles").json() == []

    vehicle = add(ravi, last_service=last_service | {"km": 12_000})
    url = f"/vehicles/{vehicle['id']}"
    assert ravi.patch(url, json={"current_km": 11_999}).status_code == 422
    assert ravi.get(url).json()["current_km"] == 12_400


def test_edit_and_delete_service(ravi) -> None:
    vehicle_id = add(ravi)["id"]
    service = add_service(ravi, vehicle_id, workshop="KTM Gachibowli")
    url = f"/vehicles/{vehicle_id}/services/{service['id']}"

    updated = ravi.patch(url, json={"km": 12_000, "workshop": None}).json()
    assert updated == service | {"km": 12_000, "workshop": None}

    assert ravi.delete(url).status_code == 204
    assert ravi.get(f"/vehicles/{vehicle_id}/services").json() == []


def test_deleting_a_vehicle_deletes_its_history(ravi, db) -> None:
    vehicle_id = add(ravi)["id"]
    add_service(ravi, vehicle_id)

    assert ravi.delete(f"/vehicles/{vehicle_id}").status_code == 204
    assert ravi.get(f"/vehicles/{vehicle_id}").status_code == 404
    assert db.scalars(select(ServiceRecord)).all() == []


@pytest.mark.parametrize(
    "bad",
    [
        {"vehicle_type": "boat"},
        {"brand": "  "},
        {"current_km": -1},
        {"service_every_km": 0},
        {"last_service": {"service_date": days_ago(-1), "km": 100}},
    ],
)
def test_bad_vehicle_details_are_rejected(ravi, bad) -> None:
    assert ravi.post("/vehicles", json=KTM | bad).status_code == 422


def test_other_users_cannot_see_or_change_a_vehicle(ravi) -> None:
    vehicle_id = add(ravi)["id"]
    service_id = add_service(ravi, vehicle_id)["id"]
    vehicle_url = f"/vehicles/{vehicle_id}"
    service_url = f"{vehicle_url}/services/{service_id}"
    new_service = {"service_date": days_ago(0), "km": 1, "work_done": "x"}
    sita = log_in(ravi, "sita@example.com")

    assert ravi.get("/vehicles", headers=sita).json() == []
    for method, url, body in [
        ("GET", vehicle_url, None),
        ("PATCH", vehicle_url, {"brand": "x"}),
        ("DELETE", vehicle_url, None),
        ("GET", f"{vehicle_url}/services", None),
        ("POST", f"{vehicle_url}/services", new_service),
        ("PATCH", service_url, {"km": 1}),
        ("DELETE", service_url, None),
    ]:
        response = ravi.request(method, url, json=body, headers=sita)
        assert response.status_code == 404, (method, url)

    # Nor through a vehicle of their own.
    own_id = ravi.post("/vehicles", json=KTM, headers=sita).json()["id"]
    own_url = f"/vehicles/{own_id}/services/{service_id}"
    assert ravi.delete(own_url, headers=sita).status_code == 404


def test_login_is_required(client) -> None:
    assert client.get("/vehicles").status_code == 401
    assert client.post("/vehicles", json=KTM).status_code == 401

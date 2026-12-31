from datetime import UTC, datetime, timedelta

import pytest
from sqlalchemy import select

from app.models import Trip, TripMember
from app.service_schedule import today_in_india


def hours_from_now(hours: float) -> str:
    return (datetime.now(UTC) + timedelta(hours=hours)).isoformat()


def details(**changes) -> dict:
    return {
        "name": "Goa Ride",
        "start_place": "Hyderabad",
        "destination": "Goa",
        "meeting_point": "Gachibowli",
        "starts_at": hours_from_now(48),
        "ends_at": hours_from_now(96),
    } | changes


class Person:
    """Someone with an account, making requests with their own login."""

    def __init__(self, client, name: str, phone: str) -> None:
        self.client = client
        login = {"email": f"{name}@example.com", "password": "correct-horse"}
        user = client.post(
            "/auth/signup", json=login | {"full_name": name, "phone": phone}
        ).json()
        self.id = user["id"]
        token = client.post("/auth/login", json=login).json()["access_token"]
        self.headers = {"Authorization": f"Bearer {token}"}

    def send(self, method: str, url: str, body=None, expect: int = 200):
        response = self.client.request(method, url, json=body, headers=self.headers)
        assert response.status_code == expect, response.text
        return response.json() if response.content else None

    def add_vehicle(self, **changes) -> int:
        vehicle = {
            "vehicle_type": "bike",
            "brand": "KTM",
            "model": "390 Duke",
            "current_km": 1000,
        }
        return self.send("POST", "/vehicles", vehicle | changes, 201)["id"]

    def join(self, trip: dict, expect: int = 201, **ride):
        body = {"invite_code": trip["invite_code"], "my_ride": ride}
        return self.send("POST", "/trips/join", body, expect)


@pytest.fixture
def ravi(client) -> Person:
    return Person(client, "ravi", "9000000001")


@pytest.fixture
def sita(client) -> Person:
    return Person(client, "sita", "9000000002")


@pytest.fixture
def arjun(client) -> Person:
    return Person(client, "arjun", "9000000003")


@pytest.fixture
def trip(ravi) -> dict:
    """A trip that Ravi organises, riding solo."""
    ride = {"vehicle_id": ravi.add_vehicle()}
    return ravi.send("POST", "/trips", details(my_ride=ride), 201)


def member(trip: dict, person: Person) -> dict:
    return next(m for m in trip["members"] if m["user_id"] == person.id)


def rides(trip: dict) -> list[str]:
    return [m["ride_status"] for m in trip["members"]]


def test_create_trip_makes_organiser_a_member(ravi, trip) -> None:
    assert len(trip["invite_code"]) == 6
    assert (trip["status"], trip["is_organiser"]) == ("upcoming", True)
    assert rides(trip) == ["solo"]
    assert [t["name"] for t in ravi.send("GET", "/trips")] == ["Goa Ride"]


def test_times_keep_their_moment_in_any_timezone(ravi) -> None:
    trip = ravi.send(
        "POST",
        "/trips",
        details(
            starts_at="2090-01-10T05:30:00+05:30", ends_at="2090-01-14T20:00:00+05:30"
        ),
        201,
    )
    trip = ravi.send("GET", f"/trips/{trip['id']}")
    assert trip["starts_at"] == "2090-01-10T00:00:00Z"
    assert trip["ends_at"] == "2090-01-14T14:30:00Z"


@pytest.mark.parametrize(
    "bad",
    [
        {"ends_at": hours_from_now(1)},
        {"starts_at": hours_from_now(-5), "ends_at": hours_from_now(-1)},
        {"starts_at": "2090-01-10T05:30:00"},
        {"name": " "},
        {"max_members": 1},
        {"my_ride": {"seats_offered": 1}},
    ],
)
def test_bad_trip_details_are_rejected(ravi, bad) -> None:
    ravi.send("POST", "/trips", details(**bad), 422)


def test_join_with_code_in_any_case(sita, trip) -> None:
    joined = sita.join(trip | {"invite_code": f" {trip['invite_code'].lower()} "})
    assert joined["is_organiser"] is False
    assert rides(joined) == ["solo", "needs_seat"]
    sita.join(trip, 409)
    sita.join({"invite_code": "WRONG1"}, 404)


def test_phones_and_code_are_only_shown_to_the_right_people(
    ravi, sita, arjun, trip
) -> None:
    sita.join(trip)
    seen_by_arjun = arjun.join(trip)
    assert member(seen_by_arjun, ravi)["phone"] == "9000000001"
    assert member(seen_by_arjun, sita)["phone"] is None
    assert member(seen_by_arjun, arjun)["phone"] == "9000000003"
    assert seen_by_arjun["invite_code"] is None

    seen_by_ravi = ravi.send("GET", f"/trips/{trip['id']}")
    assert member(seen_by_ravi, sita)["phone"] == "9000000002"
    assert "example.com" not in str(seen_by_ravi)


def test_passenger_has_no_seat_while_everyone_rides_solo(ravi, sita, trip) -> None:
    sita.join(trip)
    seat = {"driver_user_id": ravi.id}
    sita.send("PUT", f"/trips/{trip['id']}/my-seat", seat, 409)


def test_one_seat_goes_to_one_passenger(ravi, sita, arjun, trip) -> None:
    url = f"/trips/{trip['id']}"
    ride = {"vehicle_id": ravi.send("GET", "/vehicles")[0]["id"], "seats_offered": 1}
    assert rides(ravi.send("PUT", f"{url}/my-ride", ride)) == ["seats_free"]
    sita.join(trip)
    arjun.join(trip)
    seat = {"driver_user_id": ravi.id}

    taken = sita.send("PUT", f"{url}/my-seat", seat)
    assert rides(taken) == ["seats_full", "passenger", "needs_seat"]
    assert member(taken, sita)["riding_with_user_id"] == ravi.id
    sita.send("PUT", f"{url}/my-seat", seat)
    arjun.send("PUT", f"{url}/my-seat", seat, 409)

    # Ravi can't go solo with Sita on board, but can free the seat first.
    ravi.send("PUT", f"{url}/my-ride", ride | {"seats_offered": 0}, 409)
    ravi.send("DELETE", f"{url}/my-passengers/{arjun.id}", expect=404)
    freed = ravi.send("DELETE", f"{url}/my-passengers/{sita.id}")
    assert rides(freed) == ["seats_free", "needs_seat", "needs_seat"]
    arjun.send("PUT", f"{url}/my-seat", seat)
    assert rides(arjun.send("DELETE", f"{url}/my-seat"))[0] == "seats_free"


def test_seat_limits_depend_on_the_vehicle(sita, arjun, trip) -> None:
    bike = sita.add_vehicle()
    sita.join(trip, 422, vehicle_id=bike, seats_offered=2)
    car = arjun.add_vehicle(vehicle_type="car", brand="Tata", model="Nexon")
    arjun.join(trip, 422, vehicle_id=car, seats_offered=5)
    joined = arjun.join(trip, vehicle_id=car, seats_offered=4)
    assert joined["my_vehicle_id"] == car
    assert member(joined, arjun)["seats_free"] == 4
    assert member(joined, arjun)["vehicle"] == {
        "vehicle_type": "car",
        "brand": "Tata",
        "model": "Nexon",
    }


def test_cannot_bring_someone_elses_vehicle(ravi, sita, trip) -> None:
    sita.join(trip, 404, vehicle_id=ravi.add_vehicle())
    sita.send("GET", f"/trips/{trip['id']}", expect=404)


def test_bringing_a_vehicle_gives_up_the_seat(ravi, sita, trip) -> None:
    url = f"/trips/{trip['id']}"
    ride = {"vehicle_id": ravi.add_vehicle(), "seats_offered": 1}
    ravi.send("PUT", f"{url}/my-ride", ride)
    sita.join(trip)
    sita.send("PUT", f"{url}/my-seat", {"driver_user_id": ravi.id})

    changed = sita.send("PUT", f"{url}/my-ride", {"vehicle_id": sita.add_vehicle()})
    assert rides(changed) == ["seats_free", "solo"]
    sita.send("PUT", f"{url}/my-seat", {"driver_user_id": ravi.id}, 409)


@pytest.mark.parametrize("how", ["leaves", "removed", "deletes vehicle"])
def test_passenger_needs_a_seat_when_the_driver_goes(
    ravi, sita, arjun, trip, how
) -> None:
    url = f"/trips/{trip['id']}"
    bike = sita.add_vehicle()
    sita.join(trip, vehicle_id=bike, seats_offered=1)
    arjun.join(trip)
    arjun.send("PUT", f"{url}/my-seat", {"driver_user_id": sita.id})

    if how == "leaves":
        sita.send("POST", f"{url}/leave", expect=204)
    elif how == "removed":
        ravi.send("DELETE", f"{url}/members/{sita.id}")
    else:
        sita.send("DELETE", f"/vehicles/{bike}", expect=204)

    after = arjun.send("GET", url)
    assert member(after, arjun)["ride_status"] == "needs_seat"
    if how == "deletes vehicle":
        assert member(after, sita)["ride_status"] == "needs_seat"
    else:
        assert len(after["members"]) == 2


def test_can_rejoin_after_leaving_but_not_after_removal(ravi, sita, trip) -> None:
    url = f"/trips/{trip['id']}"
    sita.join(trip)
    sita.send("POST", f"{url}/leave", expect=204)
    sita.send("GET", url, expect=404)
    sita.join(trip)

    ravi.send("DELETE", f"{url}/members/{sita.id}")
    sita.send("GET", url, expect=404)
    assert sita.send("GET", "/trips") == []
    sita.join(trip, 409)
    ravi.send("DELETE", f"{url}/members/{sita.id}", expect=404)


def test_full_trip_cannot_be_joined(ravi, sita, arjun, trip) -> None:
    url = f"/trips/{trip['id']}"
    ravi.send("PATCH", url, {"max_members": 2})
    sita.join(trip)
    arjun.join(trip, 409)
    ravi.send("PATCH", url, {"max_members": 3})
    arjun.join(trip)
    ravi.send("PATCH", url, {"max_members": 2}, 409)
    assert ravi.send("GET", url)["max_members"] == 3


def test_edit_changes_only_what_is_sent(ravi, trip) -> None:
    url = f"/trips/{trip['id']}"
    edited = ravi.send("PATCH", url, {"notes": "Carry rain gear"})
    assert (edited["notes"], edited["name"]) == ("Carry rain gear", "Goa Ride")
    assert ravi.send("PATCH", url, {"notes": None})["notes"] is None
    ravi.send("PATCH", url, {"name": None}, 422)
    ravi.send("PATCH", url, {"ends_at": hours_from_now(47)}, 422)


def test_cancelled_trip_stays_visible_but_closed(ravi, sita, arjun, trip) -> None:
    url = f"/trips/{trip['id']}"
    sita.join(trip)
    ravi.send("POST", f"{url}/cancel")

    assert sita.send("GET", "/trips")[0]["status"] == "cancelled"
    arjun.join(trip, 409)
    ravi.send("PATCH", url, {"name": "x"}, 409)
    sita.send("PUT", f"{url}/my-ride", {"vehicle_id": sita.add_vehicle()}, 409)
    ravi.send("POST", f"{url}/cancel", expect=409)


def test_finished_trip_cannot_be_joined(sita, trip, db) -> None:
    db.scalars(select(Trip)).one().ends_at = datetime.now(UTC) - timedelta(minutes=1)
    db.commit()
    sita.join(trip, 409)


def test_organiser_cannot_leave_or_be_removed(ravi, trip) -> None:
    ravi.send("POST", f"/trips/{trip['id']}/leave", expect=409)
    ravi.send("DELETE", f"/trips/{trip['id']}/members/{ravi.id}", expect=409)


ACTIONS = [
    ("PATCH", "", {"name": "x"}),
    ("POST", "/cancel", None),
    ("DELETE", "/members/1", None),
    ("GET", "", None),
    ("POST", "/leave", None),
    ("PUT", "/my-ride", {}),
    ("PUT", "/my-seat", {"driver_user_id": 1}),
    ("DELETE", "/my-seat", None),
    ("DELETE", "/my-passengers/1", None),
]


def test_outsiders_cannot_tell_the_trip_exists(sita, trip, client) -> None:
    for method, path, body in ACTIONS:
        sita.send(method, f"/trips/{trip['id']}{path}", body, 404)
        response = client.request(method, f"/trips/{trip['id']}{path}", json=body)
        assert response.status_code == 401


def test_members_cannot_do_the_organisers_jobs(sita, trip) -> None:
    sita.join(trip)
    for method, path, body in ACTIONS[:3]:
        sita.send(method, f"/trips/{trip['id']}{path}", body, 403)


def test_service_warning_is_only_for_the_owner(ravi, sita, trip) -> None:
    def bike_due_in(days: int) -> int:
        last = today_in_india() - timedelta(days=180 - days)
        service = {"service_date": last.isoformat(), "km": 1000}
        return sita.add_vehicle(last_service=service)

    # The trip ends in 4 days, and 7 days or fewer always counts as due soon.
    joined = sita.join(trip, vehicle_id=bike_due_in(3))
    assert joined["my_service_warning"]["days_left"] == 3
    url = f"/trips/{trip['id']}"
    assert ravi.send("GET", url)["my_service_warning"] is None

    ride = {"vehicle_id": bike_due_in(20)}
    changed = sita.send("PUT", f"{url}/my-ride", ride)
    assert changed["my_service_warning"] is None
    ravi.send("PATCH", url, {"ends_at": hours_from_now(24 * 25)})
    assert sita.send("GET", url)["my_service_warning"]["state"] == "ok"


def test_removed_member_keeps_no_ride(ravi, sita, trip, db) -> None:
    sita.join(trip, vehicle_id=sita.add_vehicle(), seats_offered=1)
    ravi.send("DELETE", f"/trips/{trip['id']}/members/{sita.id}")
    row = db.scalar(select(TripMember).where(TripMember.user_id == sita.id))
    assert (row.vehicle_id, row.seats_offered) == (None, 0)

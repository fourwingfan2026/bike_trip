import secrets
from datetime import UTC, datetime
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select, update
from sqlalchemy.orm import selectinload

from app.dependencies import CurrentUser, DbSession
from app.models import Trip, TripMember, Vehicle
from app.trip_rides import (
    active_members,
    free_passengers,
    get_trip_status,
    passengers_of,
    to_summary,
    to_trip_response,
)
from app.trip_schemas import (
    JoinRequest,
    Ride,
    SeatRequest,
    TripCreate,
    TripResponse,
    TripSummary,
    TripUpdate,
)

router = APIRouter(prefix="/trips", tags=["trips"])

# Leaves out characters that are easy to mix up: 0 and O, 1, I and L.
CODE_CHARACTERS = "23456789ABCDEFGHJKMNPQRSTUVWXYZ"
CODE_LENGTH = 6
# Seats for passengers: 2 people on a bike and 5 in a car, including the driver.
MAX_SEATS = {"bike": 1, "car": 4}


def conflict(message: str) -> HTTPException:
    return HTTPException(status.HTTP_409_CONFLICT, message)


def invalid(message: str) -> HTTPException:
    return HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, message)


def lock_trip(db: DbSession, trip_id: int) -> None:
    """Make other changes to this trip wait until this request is finished.

    Without this, two people could take the last seat at the same moment.
    """
    db.execute(
        update(Trip)
        .where(Trip.id == trip_id)
        .values(name=Trip.name)
        .execution_options(synchronize_session=False)
    )
    db.expire_all()


def find_member(db: DbSession, trip_id: int, user_id: int) -> TripMember | None:
    return db.scalar(
        select(TripMember).where(
            TripMember.trip_id == trip_id, TripMember.user_id == user_id
        )
    )


def get_viewer(trip_id: int, user: CurrentUser, db: DbSession) -> TripMember:
    """The logged-in user's place in the trip. Outsiders can't tell it exists."""
    member = find_member(db, trip_id, user.id)
    if member is None or member.removed_at:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Trip not found")
    return member


Viewer = Annotated[TripMember, Depends(get_viewer)]


def get_editor(trip_id: int, user: CurrentUser, db: DbSession) -> TripMember:
    """Like `get_viewer`, but for changes: holds the trip while they are made."""
    lock_trip(db, trip_id)
    return get_viewer(trip_id, user, db)


Editor = Annotated[TripMember, Depends(get_editor)]


def get_organiser(member: Editor) -> TripMember:
    if member.user_id != member.trip.organiser_id:
        raise HTTPException(
            status.HTTP_403_FORBIDDEN, "Only the organiser can do this"
        )
    return member


Organiser = Annotated[TripMember, Depends(get_organiser)]


def check_open(trip: Trip) -> None:
    trip_status = get_trip_status(trip)
    if trip_status in ("cancelled", "finished"):
        raise conflict(f"This trip is {trip_status}")


def check_dates(trip: Trip) -> None:
    if trip.ends_at <= trip.starts_at:
        raise invalid("The trip must end after it starts")
    if trip.ends_at <= datetime.now(UTC):
        raise invalid("The trip must end in the future")


def set_ride(db: DbSession, member: TripMember, ride: Ride) -> None:
    """Set the vehicle and seats. The caller handles any passengers."""
    if ride.vehicle_id is not None:
        vehicle = db.get(Vehicle, ride.vehicle_id)
        if vehicle is None or vehicle.user_id != member.user_id:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Vehicle not found")
        limit = MAX_SEATS[vehicle.vehicle_type]
        if ride.seats_offered > limit:
            seats = "seat" if limit == 1 else "seats"
            raise invalid(f"A {vehicle.vehicle_type} can offer {limit} {seats} at most")
        # Someone bringing a vehicle no longer needs a seat.
        member.riding_with_user_id = None
    member.vehicle_id = ride.vehicle_id
    member.seats_offered = ride.seats_offered


def create_invite_code(db: DbSession) -> str:
    while True:
        code = "".join(secrets.choice(CODE_CHARACTERS) for _ in range(CODE_LENGTH))
        if db.scalar(select(Trip.id).where(Trip.invite_code == code)) is None:
            return code


def save(db: DbSession, member: TripMember) -> TripResponse:
    db.commit()
    return to_trip_response(member.trip, member)


@router.post("", status_code=status.HTTP_201_CREATED)
def create_trip(details: TripCreate, user: CurrentUser, db: DbSession) -> TripResponse:
    trip = Trip(
        organiser_id=user.id,
        invite_code=create_invite_code(db),
        **details.model_dump(exclude={"my_ride"}),
    )
    check_dates(trip)
    member = TripMember(user_id=user.id)
    set_ride(db, member, details.my_ride)
    trip.members.append(member)
    db.add(trip)
    return save(db, member)


@router.get("")
def list_trips(user: CurrentUser, db: DbSession) -> list[TripSummary]:
    """The trips I'm in, earliest first."""
    members = db.scalars(
        select(TripMember)
        .join(TripMember.trip)
        .where(TripMember.user_id == user.id, TripMember.removed_at.is_(None))
        .order_by(Trip.starts_at, Trip.id)
        .options(selectinload(TripMember.trip).selectinload(Trip.members))
    )
    return [to_summary(member.trip, member) for member in members]


@router.post("/join", status_code=status.HTTP_201_CREATED)
def join_trip(details: JoinRequest, user: CurrentUser, db: DbSession) -> TripResponse:
    trip_id = db.scalar(select(Trip.id).where(Trip.invite_code == details.invite_code))
    if trip_id is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "No trip has this code")
    lock_trip(db, trip_id)
    trip = db.get_one(Trip, trip_id)

    member = find_member(db, trip_id, user.id)
    if member:
        raise conflict(
            "The organiser removed you from this trip"
            if member.removed_at
            else "You are already in this trip"
        )
    check_open(trip)
    if trip.max_members and len(active_members(trip)) >= trip.max_members:
        raise conflict("This trip is full")

    member = TripMember(user_id=user.id)
    set_ride(db, member, details.my_ride)
    trip.members.append(member)
    return save(db, member)


@router.get("/{trip_id}")
def get_trip(viewer: Viewer) -> TripResponse:
    return to_trip_response(viewer.trip, viewer)


@router.patch("/{trip_id}")
def update_trip(
    changes: TripUpdate, organiser: Organiser, db: DbSession
) -> TripResponse:
    trip = organiser.trip
    if trip.cancelled_at:
        raise conflict("This trip is cancelled")
    for field, value in changes.model_dump(exclude_unset=True).items():
        setattr(trip, field, value)
    if changes.model_fields_set & {"starts_at", "ends_at"}:
        check_dates(trip)
    if trip.max_members and len(active_members(trip)) > trip.max_members:
        raise conflict("More people than that have already joined")
    return save(db, organiser)


@router.post("/{trip_id}/cancel")
def cancel_trip(organiser: Organiser, db: DbSession) -> TripResponse:
    check_open(organiser.trip)
    organiser.trip.cancelled_at = datetime.now(UTC)
    return save(db, organiser)


@router.post("/{trip_id}/leave", status_code=status.HTTP_204_NO_CONTENT)
def leave_trip(member: Editor, db: DbSession) -> None:
    if member.user_id == member.trip.organiser_id:
        raise conflict("The organiser can't leave. Cancel the trip instead")
    free_passengers(db, member.trip_id, member.user_id)
    db.delete(member)
    db.commit()


@router.delete("/{trip_id}/members/{user_id}")
def remove_member(user_id: int, organiser: Organiser, db: DbSession) -> TripResponse:
    """Remove someone from the trip. They can't join it again."""
    if user_id == organiser.user_id:
        raise conflict("The organiser can't be removed. Cancel the trip instead")
    member = find_member(db, organiser.trip_id, user_id)
    if member is None or member.removed_at:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Member not found")
    free_passengers(db, member.trip_id, user_id)
    member.removed_at = datetime.now(UTC)
    member.vehicle_id = None
    member.seats_offered = 0
    member.riding_with_user_id = None
    return save(db, organiser)


@router.put("/{trip_id}/my-ride")
def change_my_ride(ride: Ride, member: Editor, db: DbSession) -> TripResponse:
    """Choose a vehicle and how many seats to offer, or become a passenger."""
    check_open(member.trip)
    if ride.seats_offered < len(passengers_of(member.trip, member)):
        raise conflict("Someone has your seat. Free it first")
    set_ride(db, member, ride)
    return save(db, member)


@router.put("/{trip_id}/my-seat")
def take_seat(seat: SeatRequest, member: Editor, db: DbSession) -> TripResponse:
    """Ride with someone who has a free seat."""
    trip = member.trip
    check_open(trip)
    if member.vehicle_id is not None:
        raise conflict("You are bringing a vehicle. Change your ride first")
    driver = find_member(db, trip.id, seat.driver_user_id)
    if driver is None or driver.removed_at:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Member not found")
    others = [p for p in passengers_of(trip, driver) if p.user_id != member.user_id]
    if len(others) >= driver.seats_offered:
        raise conflict("No free seat with this person")
    member.riding_with_user_id = driver.user_id
    return save(db, member)


@router.delete("/{trip_id}/my-seat")
def give_up_seat(member: Editor, db: DbSession) -> TripResponse:
    check_open(member.trip)
    member.riding_with_user_id = None
    return save(db, member)


@router.delete("/{trip_id}/my-passengers/{user_id}")
def free_my_seat(user_id: int, member: Editor, db: DbSession) -> TripResponse:
    """Take a passenger out of your vehicle. They stay in the trip."""
    check_open(member.trip)
    passenger = find_member(db, member.trip_id, user_id)
    if passenger is None or passenger.riding_with_user_id != member.user_id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Passenger not found")
    passenger.riding_with_user_id = None
    return save(db, member)

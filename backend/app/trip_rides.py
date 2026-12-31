"""Who travels with whom, and what each member may see of a trip."""

from datetime import UTC, datetime

from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.models import Trip, TripMember, Vehicle
from app.service_schedule import (
    INDIA,
    ServiceStatus,
    get_service_status,
    today_in_india,
)
from app.trip_schemas import (
    MemberResponse,
    RideStatus,
    TripResponse,
    TripStatus,
    TripSummary,
    TripVehicle,
)


def free_passengers(db: Session, trip_id: int, driver_user_id: int) -> None:
    """Take everyone riding with a driver out of their seats."""
    db.execute(
        update(TripMember)
        .where(
            TripMember.trip_id == trip_id,
            TripMember.riding_with_user_id == driver_user_id,
        )
        .values(riding_with_user_id=None)
    )


def remove_vehicle_from_trips(db: Session, vehicle: Vehicle) -> None:
    """Before a vehicle is deleted, turn its riders into passengers."""
    members = db.scalars(select(TripMember).where(TripMember.vehicle_id == vehicle.id))
    for member in members.all():
        free_passengers(db, member.trip_id, member.user_id)
        member.vehicle_id = None
        member.seats_offered = 0


def active_members(trip: Trip) -> list[TripMember]:
    return [member for member in trip.members if member.removed_at is None]


def passengers_of(trip: Trip, driver: TripMember) -> list[TripMember]:
    return [
        member
        for member in active_members(trip)
        if member.riding_with_user_id == driver.user_id
    ]


def get_trip_status(trip: Trip) -> TripStatus:
    now = datetime.now(UTC)
    if trip.cancelled_at:
        return "cancelled"
    if trip.ends_at <= now:
        return "finished"
    return "ongoing" if trip.starts_at <= now else "upcoming"


def get_service_warning(trip: Trip, viewer: TripMember) -> ServiceStatus | None:
    if viewer.vehicle is None or get_trip_status(trip) in ("cancelled", "finished"):
        return None
    status = get_service_status(viewer.vehicle, today_in_india())
    due_before_end = status.due_date <= trip.ends_at.astimezone(INDIA).date()
    return status if status.state != "ok" or due_before_end else None


def to_member_response(
    trip: Trip, member: TripMember, viewer: TripMember
) -> MemberResponse:
    seats_free = member.seats_offered - len(passengers_of(trip, member))
    ride_status: RideStatus
    if member.vehicle:
        if member.seats_offered == 0:
            ride_status = "solo"
        else:
            ride_status = "seats_free" if seats_free > 0 else "seats_full"
    else:
        ride_status = "passenger" if member.riding_with_user_id else "needs_seat"

    is_organiser = member.user_id == trip.organiser_id
    may_see_phone = (
        is_organiser
        or viewer.user_id == trip.organiser_id
        or viewer.user_id == member.user_id
    )
    return MemberResponse(
        user_id=member.user_id,
        full_name=member.user.full_name,
        is_organiser=is_organiser,
        phone=member.user.phone if may_see_phone else None,
        ride_status=ride_status,
        vehicle=TripVehicle.model_validate(member.vehicle) if member.vehicle else None,
        seats_offered=member.seats_offered,
        seats_free=seats_free,
        riding_with_user_id=member.riding_with_user_id,
    )


def to_summary(trip: Trip, viewer: TripMember) -> TripSummary:
    return TripSummary(
        id=trip.id,
        name=trip.name,
        start_place=trip.start_place,
        destination=trip.destination,
        starts_at=trip.starts_at,
        ends_at=trip.ends_at,
        status=get_trip_status(trip),
        is_organiser=viewer.user_id == trip.organiser_id,
        member_count=len(active_members(trip)),
    )


def to_trip_response(trip: Trip, viewer: TripMember) -> TripResponse:
    summary = to_summary(trip, viewer)
    return TripResponse(
        **summary.model_dump(),
        meeting_point=trip.meeting_point,
        notes=trip.notes,
        max_members=trip.max_members,
        invite_code=trip.invite_code if summary.is_organiser else None,
        members=[
            to_member_response(trip, member, viewer) for member in active_members(trip)
        ],
        my_vehicle_id=viewer.vehicle_id,
        my_service_warning=get_service_warning(trip, viewer),
    )

from datetime import UTC, date, datetime

from sqlalchemy import DateTime, ForeignKey, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.types import TypeDecorator

from app.database import Base


class UtcDateTime(TypeDecorator):
    """Stores datetimes as UTC, because SQLite drops the timezone."""

    impl = DateTime(timezone=True)
    cache_ok = True

    def process_bind_param(self, value, dialect):
        return value.astimezone(UTC) if value is not None else None

    def process_result_value(self, value, dialect):
        if value is not None and value.tzinfo is None:
            return value.replace(tzinfo=UTC)
        return value


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True)
    full_name: Mapped[str] = mapped_column(String(100))
    email: Mapped[str] = mapped_column(String(254), unique=True)
    phone: Mapped[str] = mapped_column(String(16))
    password_hash: Mapped[str] = mapped_column(String(255))
    created_at: Mapped[datetime] = mapped_column(
        UtcDateTime, default=lambda: datetime.now(UTC)
    )


class UserSession(Base):
    """One login on one device."""

    __tablename__ = "sessions"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    token_hash: Mapped[str] = mapped_column(String(64), unique=True)
    created_at: Mapped[datetime] = mapped_column(
        UtcDateTime, default=lambda: datetime.now(UTC)
    )
    expires_at: Mapped[datetime] = mapped_column(UtcDateTime)

    user: Mapped[User] = relationship()


class Vehicle(Base):
    __tablename__ = "vehicles"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    vehicle_type: Mapped[str] = mapped_column(String(10))
    brand: Mapped[str] = mapped_column(String(50))
    model: Mapped[str] = mapped_column(String(50))
    year: Mapped[int | None]
    registration_number: Mapped[str | None] = mapped_column(String(15))
    current_km: Mapped[int]
    service_every_km: Mapped[int]
    service_every_days: Mapped[int]
    # Where the reminder counts from until the first service is recorded.
    start_km: Mapped[int]
    start_date: Mapped[date]
    created_at: Mapped[datetime] = mapped_column(
        UtcDateTime, default=lambda: datetime.now(UTC)
    )

    services: Mapped[list["ServiceRecord"]] = relationship(
        cascade="all, delete-orphan",
        order_by="(ServiceRecord.service_date.desc(), ServiceRecord.km.desc())",
    )


class ServiceRecord(Base):
    __tablename__ = "service_records"

    id: Mapped[int] = mapped_column(primary_key=True)
    vehicle_id: Mapped[int] = mapped_column(ForeignKey("vehicles.id"), index=True)
    service_date: Mapped[date]
    km: Mapped[int]
    work_done: Mapped[str] = mapped_column(String(1000))
    workshop: Mapped[str | None] = mapped_column(String(100))
    cost: Mapped[int | None]
    created_at: Mapped[datetime] = mapped_column(
        UtcDateTime, default=lambda: datetime.now(UTC)
    )


class Trip(Base):
    __tablename__ = "trips"

    id: Mapped[int] = mapped_column(primary_key=True)
    organiser_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    name: Mapped[str] = mapped_column(String(100))
    start_place: Mapped[str] = mapped_column(String(200))
    destination: Mapped[str] = mapped_column(String(200))
    meeting_point: Mapped[str] = mapped_column(String(200))
    starts_at: Mapped[datetime] = mapped_column(UtcDateTime)
    ends_at: Mapped[datetime] = mapped_column(UtcDateTime)
    notes: Mapped[str | None] = mapped_column(String(2000))
    # Counts everyone, including the organiser and passengers.
    max_members: Mapped[int | None]
    invite_code: Mapped[str] = mapped_column(String(10), unique=True)
    cancelled_at: Mapped[datetime | None] = mapped_column(UtcDateTime)
    created_at: Mapped[datetime] = mapped_column(
        UtcDateTime, default=lambda: datetime.now(UTC)
    )

    members: Mapped[list["TripMember"]] = relationship(
        back_populates="trip", order_by="TripMember.id"
    )


class TripMember(Base):
    __tablename__ = "trip_members"
    __table_args__ = (UniqueConstraint("trip_id", "user_id"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    trip_id: Mapped[int] = mapped_column(ForeignKey("trips.id"))
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    # Empty for a passenger.
    vehicle_id: Mapped[int | None] = mapped_column(
        ForeignKey("vehicles.id"), index=True
    )
    seats_offered: Mapped[int] = mapped_column(default=0)
    # The driver whose seat a passenger has taken.
    riding_with_user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"))
    joined_at: Mapped[datetime] = mapped_column(
        UtcDateTime, default=lambda: datetime.now(UTC)
    )
    # Kept after the organiser removes someone, so they can't join again.
    removed_at: Mapped[datetime | None] = mapped_column(UtcDateTime)

    trip: Mapped[Trip] = relationship(back_populates="members")
    user: Mapped[User] = relationship(foreign_keys=[user_id])
    vehicle: Mapped[Vehicle | None] = relationship()

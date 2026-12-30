"""Works out when a vehicle's next service is due."""

from dataclasses import dataclass
from datetime import date, datetime, timedelta, timezone
from typing import Literal

from app.models import Vehicle

INDIA = timezone(timedelta(hours=5, minutes=30))

DUE_SOON_KM = 500
DUE_SOON_DAYS = 7

ServiceState = Literal["ok", "due_soon", "overdue"]


@dataclass
class ServiceStatus:
    state: ServiceState
    due_km: int
    due_date: date
    # Negative once the service is overdue.
    km_left: int
    days_left: int


def today_in_india() -> date:
    return datetime.now(INDIA).date()


def get_service_status(vehicle: Vehicle, today: date) -> ServiceStatus:
    last_service = max(
        vehicle.services, key=lambda s: (s.service_date, s.km), default=None
    )
    if last_service:
        from_km, from_date = last_service.km, last_service.service_date
    else:
        from_km, from_date = vehicle.start_km, vehicle.start_date

    due_km = from_km + vehicle.service_every_km
    due_date = from_date + timedelta(days=vehicle.service_every_days)
    km_left = due_km - vehicle.current_km
    days_left = (due_date - today).days

    state: ServiceState = "ok"
    if km_left < 0 or days_left < 0:
        state = "overdue"
    elif km_left <= DUE_SOON_KM or days_left <= DUE_SOON_DAYS:
        state = "due_soon"
    return ServiceStatus(state, due_km, due_date, km_left, days_left)

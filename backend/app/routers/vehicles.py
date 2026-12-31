from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import selectinload

from app.dependencies import CurrentUser, DbSession
from app.models import ServiceRecord, Vehicle
from app.service_schedule import get_service_status, today_in_india
from app.trip_rides import remove_vehicle_from_trips
from app.vehicle_schemas import (
    ServiceCreate,
    ServiceResponse,
    ServiceUpdate,
    VehicleCreate,
    VehicleResponse,
    VehicleUpdate,
)

router = APIRouter(prefix="/vehicles", tags=["vehicles"])

# Starting values only: the right ones are in each vehicle's owner's manual.
DEFAULT_SERVICE_KM = {"bike": 5_000, "car": 10_000}
DEFAULT_SERVICE_DAYS = {"bike": 180, "car": 365}


def get_own_vehicle(vehicle_id: int, user: CurrentUser, db: DbSession) -> Vehicle:
    vehicle = db.get(Vehicle, vehicle_id)
    if vehicle is None or vehicle.user_id != user.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Vehicle not found")
    return vehicle


OwnVehicle = Annotated[Vehicle, Depends(get_own_vehicle)]


def get_own_service(
    service_id: int, vehicle: OwnVehicle, db: DbSession
) -> ServiceRecord:
    service = db.get(ServiceRecord, service_id)
    if service is None or service.vehicle_id != vehicle.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Service not found")
    return service


OwnService = Annotated[ServiceRecord, Depends(get_own_service)]


def to_response(vehicle: Vehicle) -> VehicleResponse:
    vehicle.service_status = get_service_status(vehicle, today_in_india())
    return VehicleResponse.model_validate(vehicle)


def check_km_covers_services(vehicle: Vehicle) -> None:
    if any(service.km > vehicle.current_km for service in vehicle.services):
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_CONTENT,
            "Current km can't be less than the km at a recorded service",
        )


@router.post("", status_code=status.HTTP_201_CREATED)
def add_vehicle(
    details: VehicleCreate, user: CurrentUser, db: DbSession
) -> VehicleResponse:
    kind = details.vehicle_type
    vehicle = Vehicle(
        user_id=user.id,
        vehicle_type=kind,
        brand=details.brand,
        model=details.model,
        year=details.year,
        registration_number=details.registration_number,
        current_km=details.current_km,
        service_every_km=details.service_every_km or DEFAULT_SERVICE_KM[kind],
        service_every_days=details.service_every_days or DEFAULT_SERVICE_DAYS[kind],
        start_km=details.current_km,
        start_date=today_in_india(),
    )
    if details.last_service:
        vehicle.services.append(ServiceRecord(**details.last_service.model_dump()))
    check_km_covers_services(vehicle)
    db.add(vehicle)
    db.commit()
    return to_response(vehicle)


@router.get("")
def list_vehicles(user: CurrentUser, db: DbSession) -> list[VehicleResponse]:
    vehicles = db.scalars(
        select(Vehicle)
        .where(Vehicle.user_id == user.id)
        .order_by(Vehicle.id)
        .options(selectinload(Vehicle.services))
    )
    return [to_response(vehicle) for vehicle in vehicles]


@router.get("/{vehicle_id}")
def get_vehicle(vehicle: OwnVehicle) -> VehicleResponse:
    return to_response(vehicle)


@router.patch("/{vehicle_id}")
def update_vehicle(
    changes: VehicleUpdate, vehicle: OwnVehicle, db: DbSession
) -> VehicleResponse:
    for field, value in changes.model_dump(exclude_unset=True).items():
        setattr(vehicle, field, value)
    if "current_km" in changes.model_fields_set:
        check_km_covers_services(vehicle)
        # Correcting a km typed too high must not leave the count starting there.
        vehicle.start_km = min(vehicle.start_km, vehicle.current_km)
    db.commit()
    return to_response(vehicle)


@router.delete("/{vehicle_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_vehicle(vehicle: OwnVehicle, db: DbSession) -> None:
    """Delete a vehicle and its whole service history."""
    remove_vehicle_from_trips(db, vehicle)
    db.delete(vehicle)
    db.commit()


@router.post("/{vehicle_id}/services", status_code=status.HTTP_201_CREATED)
def add_service(
    details: ServiceCreate, vehicle: OwnVehicle, db: DbSession
) -> ServiceResponse:
    service = ServiceRecord(**details.model_dump())
    vehicle.services.append(service)
    vehicle.current_km = max(vehicle.current_km, service.km)
    db.commit()
    return ServiceResponse.model_validate(service)


@router.get("/{vehicle_id}/services")
def list_services(vehicle: OwnVehicle) -> list[ServiceResponse]:
    """The service history, latest first."""
    return [ServiceResponse.model_validate(service) for service in vehicle.services]


@router.patch("/{vehicle_id}/services/{service_id}")
def update_service(
    changes: ServiceUpdate, service: OwnService, vehicle: OwnVehicle, db: DbSession
) -> ServiceResponse:
    for field, value in changes.model_dump(exclude_unset=True).items():
        setattr(service, field, value)
    vehicle.current_km = max(vehicle.current_km, service.km)
    db.commit()
    return ServiceResponse.model_validate(service)


@router.delete(
    "/{vehicle_id}/services/{service_id}", status_code=status.HTTP_204_NO_CONTENT
)
def delete_service(service: OwnService, db: DbSession) -> None:
    db.delete(service)
    db.commit()

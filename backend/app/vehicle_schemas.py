import re
from datetime import date, datetime
from typing import Annotated, Literal

from pydantic import AfterValidator, BaseModel, ConfigDict, Field, StringConstraints

from app.service_schedule import ServiceState, today_in_india


def clean_registration(value: str) -> str:
    return re.sub(r"[\s-]", "", value).upper()


def check_not_in_future(value: date) -> date:
    if value > today_in_india():
        raise ValueError("The date can't be in the future")
    return value


def text(max_length: int) -> StringConstraints:
    return StringConstraints(
        strip_whitespace=True, min_length=1, max_length=max_length
    )


VehicleType = Literal["bike", "car"]
Name = Annotated[str, text(50)]
Year = Annotated[int, Field(ge=1900, le=2100)]
Registration = Annotated[str, text(15), AfterValidator(clean_registration)]
Km = Annotated[int, Field(ge=0, le=2_000_000)]
ServiceEveryKm = Annotated[int, Field(ge=500, le=100_000)]
ServiceEveryDays = Annotated[int, Field(ge=15, le=1825)]
ServiceDate = Annotated[
    date, Field(ge=date(1900, 1, 1)), AfterValidator(check_not_in_future)
]
WorkDone = Annotated[str, text(1000)]
Workshop = Annotated[str, text(100)]
Cost = Annotated[int, Field(ge=0, le=100_000_000, description="Whole rupees")]


class ServiceCreate(BaseModel):
    service_date: ServiceDate
    km: Km = Field(examples=[10000])
    work_done: WorkDone = Field(examples=["Oil change, chain cleaned"])
    workshop: Workshop | None = Field(None, examples=["KTM Gachibowli"])
    cost: Cost | None = Field(None, examples=[2500])


class LastService(ServiceCreate):
    """The latest service before the vehicle was added to the app."""

    work_done: WorkDone = "General service"


# In the update schemas, a None default means "not sent". Sending null is only
# allowed for the optional details, where it clears the value.


class ServiceUpdate(BaseModel):
    service_date: ServiceDate = None
    km: Km = None
    work_done: WorkDone = None
    workshop: Workshop | None = None
    cost: Cost | None = None


class ServiceResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    service_date: date
    km: int
    work_done: str
    workshop: str | None
    cost: int | None


class VehicleCreate(BaseModel):
    vehicle_type: VehicleType
    brand: Name = Field(examples=["KTM"])
    model: Name = Field(examples=["390 Duke"])
    year: Year | None = Field(None, examples=[2023])
    registration_number: Registration | None = Field(None, examples=["TS09AB1234"])
    current_km: Km = Field(examples=[12400])
    service_every_km: ServiceEveryKm | None = Field(
        None, description="Leave out to use the default for the vehicle type"
    )
    service_every_days: ServiceEveryDays | None = Field(
        None, description="Leave out to use the default for the vehicle type"
    )
    last_service: LastService | None = Field(
        None, description="Leave out if not known: reminders then count from today"
    )


class VehicleUpdate(BaseModel):
    vehicle_type: VehicleType = None
    brand: Name = None
    model: Name = None
    year: Year | None = None
    registration_number: Registration | None = None
    current_km: Km = None
    service_every_km: ServiceEveryKm = None
    service_every_days: ServiceEveryDays = None


class ServiceStatusResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    state: ServiceState
    due_km: int
    due_date: date
    km_left: int = Field(description="Negative when overdue")
    days_left: int = Field(description="Negative when overdue")


class VehicleResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    vehicle_type: VehicleType
    brand: str
    model: str
    year: int | None
    registration_number: str | None
    current_km: int
    service_every_km: int
    service_every_days: int
    created_at: datetime
    service_status: ServiceStatusResponse

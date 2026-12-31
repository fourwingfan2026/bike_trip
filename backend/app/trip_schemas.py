from datetime import datetime
from typing import Annotated, Literal, Self

from pydantic import (
    AwareDatetime,
    BaseModel,
    ConfigDict,
    Field,
    StringConstraints,
    model_validator,
)

from app.vehicle_schemas import ServiceStatusResponse, VehicleType, text

Name = Annotated[str, text(100)]
Place = Annotated[str, text(200)]
Notes = Annotated[str, text(2000)]
MaxMembers = Annotated[int, Field(ge=2, le=500)]
InviteCode = Annotated[
    str, StringConstraints(strip_whitespace=True, to_upper=True, max_length=20)
]

TripStatus = Literal["upcoming", "ongoing", "finished", "cancelled"]
RideStatus = Literal["solo", "seats_free", "seats_full", "passenger", "needs_seat"]


class Ride(BaseModel):
    """How someone travels. Without a vehicle, they are a passenger."""

    vehicle_id: int | None = None
    seats_offered: int = Field(
        0, ge=0, description="Seats for passengers. 0 means riding solo"
    )

    @model_validator(mode="after")
    def check_seats_need_vehicle(self) -> Self:
        if self.seats_offered and self.vehicle_id is None:
            raise ValueError("Choose a vehicle to offer seats")
        return self


class TripCreate(BaseModel):
    name: Name = Field(examples=["Goa Ride"])
    start_place: Place = Field(examples=["Hyderabad"])
    destination: Place = Field(examples=["Goa"])
    meeting_point: Place = Field(examples=["Shell petrol pump, Gachibowli"])
    starts_at: AwareDatetime = Field(examples=["2027-01-10T05:30:00+05:30"])
    ends_at: AwareDatetime = Field(examples=["2027-01-14T20:00:00+05:30"])
    notes: Notes | None = Field(None, examples=["Carry rain gear"])
    max_members: MaxMembers | None = Field(
        None, description="Counts everyone, including the organiser and passengers"
    )
    my_ride: Ride = Ride()


class TripUpdate(BaseModel):
    # A None default means "not sent". Sending null is only allowed for the
    # optional details, where it clears the value.
    name: Name = None
    start_place: Place = None
    destination: Place = None
    meeting_point: Place = None
    starts_at: AwareDatetime = None
    ends_at: AwareDatetime = None
    notes: Notes | None = None
    max_members: MaxMembers | None = None


class JoinRequest(BaseModel):
    invite_code: InviteCode = Field(examples=["GOX7K2"])
    my_ride: Ride = Ride()


class SeatRequest(BaseModel):
    driver_user_id: int


class TripVehicle(BaseModel):
    """What other members see of a vehicle."""

    model_config = ConfigDict(from_attributes=True)

    vehicle_type: VehicleType
    brand: str
    model: str


class MemberResponse(BaseModel):
    user_id: int
    full_name: str
    is_organiser: bool
    phone: str | None = Field(
        description="The organiser sees everyone's. Members see only the organiser's"
    )
    ride_status: RideStatus
    vehicle: TripVehicle | None
    seats_offered: int
    seats_free: int
    riding_with_user_id: int | None


class TripSummary(BaseModel):
    id: int
    name: str
    start_place: str
    destination: str
    starts_at: datetime
    ends_at: datetime
    status: TripStatus
    is_organiser: bool
    member_count: int


class TripResponse(TripSummary):
    meeting_point: str
    notes: str | None
    max_members: int | None
    invite_code: str | None = Field(description="Only shown to the organiser")
    members: list[MemberResponse]
    my_vehicle_id: int | None
    my_service_warning: ServiceStatusResponse | None = Field(
        description="Set when your own vehicle needs a service before the trip ends"
    )

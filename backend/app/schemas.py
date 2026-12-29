import re
from datetime import datetime
from typing import Annotated

from pydantic import (
    AfterValidator,
    BaseModel,
    BeforeValidator,
    ConfigDict,
    EmailStr,
    Field,
    SecretStr,
    StringConstraints,
)


def remove_phone_separators(value: object) -> object:
    return re.sub(r"[\s()-]", "", value) if isinstance(value, str) else value


FullName = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)
]
# Lowercased so that Ravi@example.com and ravi@example.com are the same account.
Email = Annotated[EmailStr, AfterValidator(str.lower)]
Phone = Annotated[
    str,
    StringConstraints(pattern=r"^\+?[0-9]{10,15}$"),
    BeforeValidator(remove_phone_separators),
]


class SignupRequest(BaseModel):
    full_name: FullName = Field(examples=["Ravi Kumar"])
    email: Email = Field(examples=["ravi@example.com"])
    phone: Phone = Field(examples=["+919876543210"])
    password: SecretStr = Field(min_length=8, max_length=128)


class UserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    full_name: str | None
    email: str | None
    phone: str | None
    created_at: datetime


class LoginRequest(BaseModel):
    email: Email = Field(examples=["ravi@example.com"])
    password: SecretStr = Field(max_length=128)


class LoginResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse


# Codes are texted, so the number needs its country code.
VerifiedPhone = Annotated[
    str,
    StringConstraints(pattern=r"^\+[1-9][0-9]{9,14}$"),
    BeforeValidator(remove_phone_separators),
]


class OtpRequest(BaseModel):
    phone: VerifiedPhone = Field(examples=["+919876543210"])


class OtpVerifyRequest(OtpRequest):
    code: str = Field(pattern=r"^[0-9]{6}$", examples=["123456"])


class GoogleLoginRequest(BaseModel):
    id_token: str = Field(max_length=4096)


class AppleLoginRequest(BaseModel):
    identity_token: str = Field(max_length=4096)
    nonce: str = Field(min_length=1, max_length=128)
    full_name: str = Field(default="", max_length=200)

"""The unified API response interface (typed, generic, self-documenting).

    ApiResponse[T] = { success: bool, data: T | None, error: { message: str } | None }

Used as FastAPI `response_model`, so the shape is validated at runtime and shows
up in the OpenAPI schema / Swagger docs.
"""
from __future__ import annotations

from typing import Generic, Optional, TypeVar

from pydantic import BaseModel

T = TypeVar("T")


class ApiResponse(BaseModel, Generic[T]):
    success: bool
    data: Optional[T] = None
    error: Optional[dict] = None  # { "message": str } — derived from ApiError

    @classmethod
    def ok(cls, data: T) -> "ApiResponse[T]":
        return cls(success=True, data=data)

    @classmethod
    def err(cls, error: "ApiError") -> "ApiResponse[T]":
        """The response error is always derived from an ApiError — single source."""
        return cls(success=False, data=None, error={"message": error.message})


class ApiError(Exception):
    """The single error type the app throws.

    Controllers and services never build responses or catch-and-format — they just
    `raise ApiError(...)`. The global handler turns it into the unified envelope.
    """

    def __init__(self, message: str, status_code: int = 400):
        super().__init__(message)
        self.message = message
        self.status_code = status_code

    @classmethod
    def bad_request(cls, message: str) -> "ApiError":
        return cls(message, 400)

    @classmethod
    def unauthorized(cls, message: str = "unauthorized") -> "ApiError":
        return cls(message, 401)

    @classmethod
    def not_found(cls, message: str = "not found") -> "ApiError":
        return cls(message, 404)

    @classmethod
    def upstream(cls, message: str) -> "ApiError":
        """A dependency failed (cognee / Gemini / screenpipe)."""
        return cls(message, 502)

    @classmethod
    def internal(cls, message: str = "internal error") -> "ApiError":
        return cls(message, 500)

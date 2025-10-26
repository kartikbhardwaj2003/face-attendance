# backend/app/api/schemas.py
from pydantic import BaseModel
from typing import Optional, List


class RegisterResponse(BaseModel):
    id: str
    name: str


class InferenceResult(BaseModel):
    id: Optional[str]
    name: Optional[str]
    confidence: float
    status: str


class AttendanceRow(BaseModel):
    student_id: Optional[str]
    student_name: Optional[str]
    timestamp: str
    status: str

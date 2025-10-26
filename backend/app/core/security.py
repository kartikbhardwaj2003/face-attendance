# backend/app/core/security.py
from passlib.context import CryptContext
from datetime import datetime, timedelta
from jose import jwt

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
SECRET_KEY = "change-me-in-prod"
ALGORITHM = "HS256"


def hash_password(password: str) -> str:
    return pwd_context.hash(password)


def verify_password(plain: str, hashed: str) -> bool:
    return pwd_context.verify(plain, hashed)


def create_access_token(subject: str, expires_delta: int = 60 * 60 * 24):
    to_encode = {"sub": subject, "exp": datetime.utcnow() + timedelta(seconds=expires_delta)}
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)

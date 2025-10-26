# backend/app/core/config.py
import os

POSTGRES_HOST = os.getenv("POSTGRES_HOST", "db")
POSTGRES_DB = os.getenv("POSTGRES_DB", "attendance")
POSTGRES_USER = os.getenv("POSTGRES_USER", "attuser")
POSTGRES_PASSWORD = os.getenv("POSTGRES_PASSWORD", "attpass")

MODEL_DIR = os.getenv("MODEL_DIR", "/data/models")
USE_CUDA = os.getenv("USE_CUDA", "0") == "1"

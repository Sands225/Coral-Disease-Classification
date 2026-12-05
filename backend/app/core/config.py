import secrets
from pathlib import Path
from typing import List
from pydantic_settings import BaseSettings, SettingsConfigDict

ROOT_ENV = Path(__file__).resolve().parents[3] / ".env"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(str(ROOT_ENV), ".env"),
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    # Security
    SECRET_KEY: str = secrets.token_urlsafe(32)
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 1440  # 24 hours
    RATE_LIMIT_LOGIN: str = "5/minute"

    # Database
    DATABASE_URL: str = "sqlite:///./coral_bhd.db"

    # CORS
    CORS_ORIGINS: List[str] = ["http://localhost:5173", "http://localhost:3000"]

    # File Storage
    UPLOAD_DIR: str = "uploads"
    MAX_FILE_SIZE: int = 10 * 1024 * 1024  # 10 MB

    # Model
    MODEL_PATH: str = "models/yolo11s_marjan_best.onnx"
    PT_MODEL_PATH: str = "models/yolo11s_marjan_best.pt"
    MODEL_VERSION: str = "yolo11s-onnx-v1"
    MODEL_IMGSZ: int = 640
    MODEL_CONF: float = 0.25
    MODEL_IOU: float = 0.70
    ENABLE_UNDERWATER_ENHANCEMENT: bool = False

    # Admin seeding
    ADMIN_EMAIL: str = ""
    ADMIN_PASSWORD: str = ""


settings = Settings()

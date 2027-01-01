from pydantic import Field, SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")
    cors_origins: list[str] = ["http://localhost:5173"]
    database_url: str
    production: bool = False
    jwt_secret: SecretStr = Field(min_length=32)
    cookie_secure: bool = True


settings = Settings()

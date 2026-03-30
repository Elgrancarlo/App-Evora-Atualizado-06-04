from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, Field, field_validator


class ThreadObj(BaseModel):
    thread_id: str
    created_at: Optional[str] = None
    values: Optional[Dict[str, Any]] = None


class ThreadSearchRequest(BaseModel):
    limit: Optional[int] = Field(default=50, ge=1, le=500)


class MessageInput(BaseModel):
    role: Literal["user", "assistant", "system"]
    content: str


class RunInput(BaseModel):
    messages: List[MessageInput]


class RunConfig(BaseModel):
    configurable: Dict[str, Any] = Field(default_factory=dict)


class RunRequest(BaseModel):
    assistant_id: Optional[str] = None
    input: RunInput
    config: Optional[RunConfig] = None


class RunResult(BaseModel):
    messages: List[Dict[str, Any]]


class RunResponse(BaseModel):
    result: RunResult


class LoginRequest(BaseModel):
    passkey: str
    user_id: Optional[str] = None


class LoginResponse(BaseModel):
    token: str
    expires_at: str

class UserRegister(BaseModel):
    email: str = Field(..., description="Email válido do usuário")
    password: str = Field(..., min_length=8, description="Senha com pelo menos 8 caracteres")
    name: str = Field(..., min_length=2, description="Nome completo do usuário")

    @field_validator('email')
    @classmethod
    def validate_email(cls, v):
        import re
        pattern = r'^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$'
        if not re.match(pattern, v):
            raise ValueError('Email inválido')
        return v.lower()

    @field_validator('password') 
    @classmethod
    def validate_password(cls, v):
        if len(v) < 8:
            raise ValueError('Senha deve ter pelo menos 8 caracteres')
        return v


class UserRegisterResponse(BaseModel):
    message: str
    user_id: str


class LoginEmailRequest(BaseModel):
    email: str
    password: str

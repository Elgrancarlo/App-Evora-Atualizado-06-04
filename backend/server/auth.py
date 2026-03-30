import os
import secrets
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, Tuple

import bcrypt
import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer


bearer_scheme = HTTPBearer(auto_error=False)
ALGORITHM = "HS256"


def get_secret() -> str:
    """Recupera AUTH_SECRET garantindo que exista."""
    secret = os.getenv("AUTH_SECRET")
    if not secret:
        raise HTTPException(status_code=500, detail="AUTH_SECRET não configurado")
    return secret


def get_passkey_sources() -> Tuple[str | None, str | None]:
    """Obtém hash e/ou valor plano configurados via ambiente."""
    hashed = os.getenv("ACCESS_KEY_HASH")
    plain = os.getenv("ACCESS_KEY")
    return hashed, plain


def is_valid_bcrypt_hash(value: str | None) -> bool:
    """Verifica formato mínimo esperado de um hash bcrypt ($2b$, $2y$, etc.)."""
    if not value:
        return False
    return value.startswith("$2a$") or value.startswith("$2b$") or value.startswith("$2y$")


def token_ttl_seconds() -> int:
    """Define a validade do token em segundos (default: 1h)."""
    raw = os.getenv("AUTH_TOKEN_TTL_SECONDS", "3600")
    try:
        ttl = int(raw)
    except ValueError:
        ttl = 3600
    return max(ttl, 60)


def verify_passkey(passkey: str) -> None:
    """Valida a passkey recebida comparando com hash ou valor simples."""
    hashed, plain = get_passkey_sources()
    if hashed and not is_valid_bcrypt_hash(hashed):
        # Ignora hash inválido para evitar travar ambientes com placeholder
        hashed = None
    if hashed:
        try:
            if bcrypt.checkpw(passkey.encode("utf-8"), hashed.encode("utf-8")):
                return
        except (ValueError, TypeError):
            # Hash presente mas inválido → cai para validação plain se existir
            hashed = None
        else:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Passkey inválida")
    if plain:
        if secrets.compare_digest(passkey, plain):
            return
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Passkey inválida")
    raise HTTPException(status_code=500, detail="ACCESS_KEY_HASH ou ACCESS_KEY ausentes")


def issue_token(subject: str = "operator", user_id: str = None) -> Tuple[str, datetime]:
    """Gera JWT simples com expiração e retorna token + timestamp ISO."""
    secret = get_secret()
    expires_at = datetime.now(timezone.utc) + timedelta(seconds=token_ttl_seconds())
    payload = {"sub": subject, "user_id": user_id, "exp": int(expires_at.timestamp())}
    token = jwt.encode(payload, secret, algorithm=ALGORITHM)
    return token, expires_at


def decode_token(token: str) -> Dict[str, Any]:
    """Decodifica e valida o token recebido no header Authorization."""
    secret = get_secret()
    try:
        return jwt.decode(token, secret, algorithms=[ALGORITHM])
    except jwt.ExpiredSignatureError as exc:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Token expirado") from exc
    except jwt.InvalidTokenError as exc:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Token inválido") from exc


async def require_token(credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme)) -> Dict[str, Any]:
    """Dependência usada nas rotas protegidas. Valida token e user_id."""
    if credentials is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Token ausente")

    payload = decode_token(credentials.credentials)

    # Multi-tenancy: Valida se user_id está presente no token
    user_id = payload.get("user_id")
    if not user_id:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token inválido: user_id ausente"
        )

    return payload

def get_user_id_from_token(payload: Dict[str, Any]) -> str | None:
    """Extrai user_id do payload do token JWT."""
    return payload.get("user_id")


def login_with_passkey(passkey: str, user_id: str | None = None) -> Tuple[str, datetime]:
    """DESCONTINUADO: Passkey global não é segura para multi-tenancy."""
    raise HTTPException(
        status_code=400,
        detail="Login com passkey global foi desabilitado. Use email/senha."
    )

def hash_password(password: str) -> str:
    """Gera hash seguro da senha usando bcrypt."""
    salt = bcrypt.gensalt()
    password_hash = bcrypt.hashpw(password.encode('utf-8'), salt)
    return password_hash.decode('utf-8')


def verify_password(password: str, password_hash: str) -> bool:
    """Verifica se a senha corresponde ao hash."""
    return bcrypt.checkpw(password.encode('utf-8'), password_hash.encode('utf-8'))


async def register_user(email: str, password: str, name: str) -> Tuple[str, str]:
    """Processa registro completo do usuário usando database.py."""
    # Import das funções do database.py
    from database import email_exists, create_user

    # Verifica se email já existe
    if await email_exists(email):
        raise HTTPException(status_code=400, detail="Email já cadastrado")

    # Gera hash da senha
    password_hash = hash_password(password)

    # Cria usuário no banco
    user_id = await create_user(email, password_hash, name)

    return user_id, "Usuário criado com sucesso"


# REMOVIDO: get_user_by_email agora está em database.py

def verify_password(password: str, password_hash: str) -> bool:
    """Verifica se a senha confere com o hash."""
    try:
        return bcrypt.checkpw(password.encode('utf-8'), password_hash.encode('utf-8'))
    except Exception:
        return False


async def login_with_email_password(email: str, password: str) -> Tuple[str, datetime]:
    """Processa login com email e senha usando database.py."""
    if not email or not password:
        raise HTTPException(status_code=400, detail="Email e senha são obrigatórios")

    # Import da função do database.py
    from database import get_user_by_email

    # Busca usuário por email
    user = await get_user_by_email(email)
    if not user:
        raise HTTPException(status_code=401, detail="Email ou senha inválidos")

    # Verifica senha
    if not user.get('password_hash'):
        raise HTTPException(status_code=401, detail="Usuário sem senha definida")

    if not verify_password(password, user['password_hash']):
        raise HTTPException(status_code=401, detail="Email ou senha inválidos")

    # Gera token com user_id (str() para garantir serialização de UUID)
    return issue_token(subject=user["email"], user_id=str(user["id"]))


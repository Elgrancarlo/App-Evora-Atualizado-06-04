from fastapi import APIRouter, HTTPException, Depends
from server.auth import require_token, get_user_id_from_token

"""API endpoints para gerenciamento de perfis de usuário.

Contém endpoints REST para criar, ler, atualizar e deletar perfis.
"""

from pydantic import BaseModel, Field
from typing import List, Optional
from database import create_profile, get_profile, update_profile, list_profiles, delete_profile

router = APIRouter(prefix="/api/profiles", tags=["profiles"])

class ProfileCreate(BaseModel):
    """Schema para criação de perfil."""
    name: str = Field(..., min_length=1, max_length=100)
    age: int = Field(..., gt=0, le=120)
    weight: float = Field(..., gt=0, le=500)
    height: float = Field(..., gt=0, le=300)
    sex: str = Field(..., pattern="^(masculino|feminino|outro)$")
    activity_level: str = Field(..., pattern="^(sedentario|leve|moderado|ativo|muito_ativo)$")
    goals: List[str] = Field(default=[])
    dietary_restrictions: List[str] = Field(default=[])
    medical_conditions: List[str] = Field(default=[])

class ProfileUpdate(BaseModel):
    """Schema para atualização de perfil."""
    name: Optional[str] = Field(None, min_length=1, max_length=100)
    age: Optional[int] = Field(None, gt=0, le=120)
    weight: Optional[float] = Field(None, gt=0, le=500)
    height: Optional[float] = Field(None, gt=0, le=300)
    sex: Optional[str] = Field(None, pattern="^(masculino|feminino|outro)$")
    activity_level: Optional[str] = Field(None, pattern="^(sedentario|leve|moderado|ativo|muito_ativo)$")
    goals: Optional[List[str]] = None
    dietary_restrictions: Optional[List[str]] = None
    medical_conditions: Optional[List[str]] = None

class ProfileResponse(BaseModel):
    """Schema para resposta de perfil."""
    id: str
    name: str
    age: int
    weight: float
    height: float
    sex: str
    activity_level: str
    goals: List[str]
    dietary_restrictions: List[str]
    medical_conditions: List[str]
    created_at: str
    updated_at: str

class ProfileListItem(BaseModel):
    """Schema para item da lista de perfis."""
    id: str
    name: str
    age: int
    created_at: str

@router.post("/", response_model=dict)
async def create_user_profile(profile: ProfileCreate, token_claims: dict = Depends(require_token)):
    """Cria um novo perfil de usuário."""
    try:
        user_id = get_user_id_from_token(token_claims)
        if user_id is None:
            raise HTTPException(status_code=401, detail="Token inválido")

        # Multi-tenancy: cria perfil associado ao usuário
        profile_id = await create_profile(profile.dict(), user_id)
        return {"id": profile_id, "message": "Perfil criado com sucesso"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Erro ao criar perfil: {str(e)}")

@router.get("/", response_model=List[ProfileListItem])
async def list_user_profiles(token_claims: dict = Depends(require_token)):
    """Lista perfis do usuário autenticado."""
    try:
        user_id = get_user_id_from_token(token_claims)
        if user_id is None:
            raise HTTPException(status_code=401, detail="Token inválido")
        return await list_profiles(user_id=user_id)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Erro ao listar perfis: {str(e)}")

@router.get("/{profile_id}", response_model=ProfileResponse)
async def get_user_profile(profile_id: str, token_claims: dict = Depends(require_token)):
    """Busca um perfil específico pelo ID."""
    try:
        user_id = get_user_id_from_token(token_claims)
        if user_id is None:
            raise HTTPException(status_code=401, detail="Token inválido")

        # Multi-tenancy: só retorna se o perfil pertence ao usuário
        profile = await get_profile(profile_id, user_id)
        if not profile:
            raise HTTPException(status_code=404, detail="Perfil não encontrado")
        return profile
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Erro ao buscar perfil: {str(e)}")

@router.put("/{profile_id}", response_model=dict)
async def update_user_profile(profile_id: str, profile: ProfileUpdate, token_claims: dict = Depends(require_token)):
    """Atualiza um perfil existente."""
    try:
        user_id = get_user_id_from_token(token_claims)
        if user_id is None:
            raise HTTPException(status_code=401, detail="Token inválido")

        # Remove campos None do dicionário
        update_data = {k: v for k, v in profile.dict().items() if v is not None}

        # Multi-tenancy: só atualiza se o perfil pertence ao usuário
        success = await update_profile(profile_id, update_data, user_id)
        if not success:
            raise HTTPException(status_code=404, detail="Perfil não encontrado")

        return {"message": "Perfil atualizado com sucesso"}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Erro ao atualizar perfil: {str(e)}")

@router.delete("/{profile_id}", response_model=dict)
async def delete_user_profile(profile_id: str, token_claims: dict = Depends(require_token)):
    """Remove um perfil."""
    try:
        user_id = get_user_id_from_token(token_claims)
        if user_id is None:
            raise HTTPException(status_code=401, detail="Token inválido")

        # Multi-tenancy: só deleta se o perfil pertence ao usuário
        success = await delete_profile(profile_id, user_id)
        if not success:
            raise HTTPException(status_code=404, detail="Perfil não encontrado")

        return {"message": "Perfil removido com sucesso"}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Erro ao remover perfil: {str(e)}")

@router.get("/{profile_id}/summary", response_model=dict)
async def get_profile_summary(profile_id: str, token_claims: dict = Depends(require_token)):
    """Retorna um resumo formatado do perfil para uso do agente."""
    try:
        user_id = get_user_id_from_token(token_claims)
        if user_id is None:
            raise HTTPException(status_code=401, detail="Token inválido")

        # Multi-tenancy: só retorna se o perfil pertence ao usuário
        profile = await get_profile(profile_id, user_id)
        if not profile:
            raise HTTPException(status_code=404, detail="Perfil não encontrado")

        # Calcula IMC
        height_m = profile['height'] / 100  # converte cm para metros
        imc = profile['weight'] / (height_m ** 2)

        # Formata resumo
        summary = f"""
PERFIL DO USUÁRIO:

📋 **DADOS PESSOAIS**
- Nome: {profile['name']}
- Idade: {profile['age']} anos
- Peso: {profile['weight']} kg
- Altura: {profile['height']} cm
- Sexo: {profile['sex']}
- IMC: {imc:.1f}

🏃 **ATIVIDADE FÍSICA**
- Nível: {profile['activity_level']}

🎯 **OBJETIVOS**
- {', '.join(profile['goals']) if profile['goals'] else 'Nenhum objetivo definido'}

🚫 **RESTRIÇÕES ALIMENTARES**
- {', '.join(profile['dietary_restrictions']) if profile['dietary_restrictions'] else 'Nenhuma restrição'}

🏥 **CONDIÇÕES MÉDICAS**
- {', '.join(profile['medical_conditions']) if profile['medical_conditions'] else 'Nenhuma condição reportada'}

📅 **PERFIL CRIADO EM**: {profile['created_at'][:10]}
        """.strip()

        return {
            "summary": summary,
            "raw_data": profile
        }
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Erro ao gerar resumo: {str(e)}")

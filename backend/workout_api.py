from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from typing import List, Optional
from server.auth import require_token
from database import create_workout_plan, get_active_workout_plan, delete_workout_plan

router = APIRouter(prefix="/api/workout-plans", tags=["workout-plans"])


class ExerciseCreate(BaseModel):
    name: str
    sets: int = Field(..., gt=0)
    reps: str
    rest_seconds: int = Field(..., ge=0)
    video_url: Optional[str] = None
    order_index: int = Field(default=0)


class WorkoutDayCreate(BaseModel):
    day_of_week: str
    focus: str
    exercises: List[ExerciseCreate]


class WorkoutPlanCreate(BaseModel):
    days: List[WorkoutDayCreate] = Field(..., min_length=1, max_length=5)


class ExerciseResponse(BaseModel):
    id: str
    name: str
    sets: int
    reps: str
    rest_seconds: int
    video_url: Optional[str]
    order_index: int


class WorkoutDayResponse(BaseModel):
    id: str
    day_of_week: str
    focus: str
    exercises: List[ExerciseResponse]


class WorkoutPlanFullResponse(BaseModel):
    id: str
    user_id: str
    created_at: str
    is_active: bool
    days: List[WorkoutDayResponse]


@router.get("/active", response_model=WorkoutPlanFullResponse)
async def get_active_plan(token_claims: dict = Depends(require_token)):
    user_id = token_claims["user_id"]
    plan = await get_active_workout_plan(user_id)
    if not plan:
        raise HTTPException(status_code=404, detail="no_active_plan")
    return plan


@router.post("/", response_model=dict, status_code=201)
async def create_plan(body: WorkoutPlanCreate, token_claims: dict = Depends(require_token)):
    user_id = token_claims["user_id"]
    plan_data = body.model_dump()
    plan_id = await create_workout_plan(user_id, plan_data)
    return {"plan_id": plan_id, "message": "Plano criado com sucesso"}


@router.delete("/{plan_id}", response_model=dict)
async def delete_plan(plan_id: str, token_claims: dict = Depends(require_token)):
    user_id = token_claims["user_id"]
    deleted = await delete_workout_plan(plan_id, user_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Plano não encontrado")
    return {"message": "Plano removido"}

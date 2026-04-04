from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from typing import List, Optional
from server.auth import require_token
from database import create_meal_plan, get_active_meal_plan, delete_meal_plan

router = APIRouter(prefix="/api/meal-plans", tags=["meal-plans"])


class MealItemCreate(BaseModel):
    food_name: str
    quantity: str
    calories: Optional[float] = None
    proteins: Optional[float] = None
    carbs: Optional[float] = None
    fats: Optional[float] = None
    substitutions: Optional[List[str]] = []
    order_index: int = 0


class MealItemResponse(BaseModel):
    id: str
    food_name: str
    quantity: str
    calories: Optional[float]
    proteins: Optional[float]
    carbs: Optional[float]
    fats: Optional[float]
    substitutions: List[str]
    order_index: int


class MealCreate(BaseModel):
    meal_type: str
    meal_time: Optional[str] = None
    order_index: int = 0
    items: List[MealItemCreate]


class MealResponse(BaseModel):
    id: str
    meal_type: str
    meal_time: Optional[str]
    order_index: int
    items: List[MealItemResponse]


class MealDayCreate(BaseModel):
    day_of_week: str
    meals: List[MealCreate]


class MealDayResponse(BaseModel):
    id: str
    day_of_week: str
    meals: List[MealResponse]


class MealPlanCreate(BaseModel):
    days: List[MealDayCreate] = Field(..., min_length=1, max_length=7)


class MealPlanFullResponse(BaseModel):
    id: str
    user_id: str
    created_at: str
    is_active: bool
    days: List[MealDayResponse]


@router.get("/active", response_model=MealPlanFullResponse)
async def get_active_plan(token_claims: dict = Depends(require_token)):
    user_id = token_claims["user_id"]
    plan = await get_active_meal_plan(user_id)
    if not plan:
        raise HTTPException(status_code=404, detail="no_active_plan")
    return plan


@router.post("/", response_model=dict, status_code=201)
async def create_plan(body: MealPlanCreate, token_claims: dict = Depends(require_token)):
    user_id = token_claims["user_id"]
    plan_data = body.model_dump()
    plan_id = await create_meal_plan(user_id, plan_data)
    return {"plan_id": plan_id, "message": "Plano alimentar criado com sucesso"}


@router.delete("/{plan_id}", response_model=dict)
async def delete_plan(plan_id: str, token_claims: dict = Depends(require_token)):
    user_id = token_claims["user_id"]
    deleted = await delete_meal_plan(plan_id, user_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Plano nao encontrado")
    return {"message": "Plano removido"}

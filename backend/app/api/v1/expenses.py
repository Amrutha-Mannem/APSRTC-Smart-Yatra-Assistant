from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import Optional
from datetime import datetime, timezone
import uuid

router = APIRouter()

# In-memory store (replace with DB for production)
_expenses: dict[str, list] = {}


class ExpenseCreate(BaseModel):
    description: str
    amount_inr: float
    category: str = "bus_fare"
    is_estimate: bool = False


class BudgetSet(BaseModel):
    total_inr: float


_budgets: dict[str, float] = {}


@router.get("/expenses")
async def list_expenses(session_id: str = "anonymous"):
    items = _expenses.get(session_id, [])
    total = sum(e["amount_inr"] for e in items)
    budget = _budgets.get(session_id, 500.0)
    return {
        "expenses": items,
        "total_spent": total,
        "budget": budget,
        "remaining": budget - total,
        "over_budget": total > budget,
    }


@router.post("/expenses")
async def create_expense(body: ExpenseCreate, session_id: str = "anonymous"):
    if session_id not in _expenses:
        _expenses[session_id] = []
    expense = {
        "id": str(uuid.uuid4())[:8],
        "session_id": session_id,
        "description": body.description,
        "amount_inr": body.amount_inr,
        "category": body.category,
        "is_estimate": body.is_estimate,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    _expenses[session_id].append(expense)
    return expense


@router.put("/expenses/{expense_id}")
async def update_expense(expense_id: str, body: ExpenseCreate, session_id: str = "anonymous"):
    items = _expenses.get(session_id, [])
    for e in items:
        if e["id"] == expense_id:
            e.update(body.model_dump())
            return e
    raise HTTPException(status_code=404, detail="Expense not found")


@router.delete("/expenses/{expense_id}")
async def delete_expense(expense_id: str, session_id: str = "anonymous"):
    items = _expenses.get(session_id, [])
    _expenses[session_id] = [e for e in items if e["id"] != expense_id]
    return {"deleted": expense_id}


@router.put("/budget")
async def set_budget(body: BudgetSet, session_id: str = "anonymous"):
    _budgets[session_id] = body.total_inr
    return {"budget": body.total_inr, "session_id": session_id}

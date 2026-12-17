from fastapi import APIRouter, Query
from app.agent.tools import _tool_search_accessibility
import asyncio

router = APIRouter()


@router.get("/guidance/search")
async def search_guidance(q: str = Query(...), lang: str = Query("en")):
    result = await _tool_search_accessibility({"query": q, "language": lang}, "anonymous", {})
    return {"results": result.data["results"], "query": q, "language": lang}

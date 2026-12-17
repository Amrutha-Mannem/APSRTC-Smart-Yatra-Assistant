import pytest

from app.agent.orchestrator import AgentOrchestrator
from app.agent.tools import execute_tool
from app.api.v1.journeys import JourneyPlanRequest, plan_journey
from app.api.v1.reminders import list_reminders


@pytest.mark.asyncio
async def test_offline_assistant_searches_route_and_checks_budget():
    assistant = AgentOrchestrator()
    assistant.ai_available = False

    result = await assistant.chat(
        message="I need to travel from Vijayawada to Guntur tomorrow at 9 AM. My budget is 100 rupees.",
        history=[],
        context={"budget": {"total": 100, "spent": 0}},
        session_id="test-session",
        language="en",
    )

    tool_names = [step["tool"] for step in result["tool_steps"]]
    assert "search_routes" in tool_names
    assert "check_personal_travel_budget" in tool_names
    assert "VJA-GNT-ORD" in result["response"]
    assert "₹50–₹55.72" in result["response"]
    assert "within your remaining budget" in result["response"]
    assert "not independently verified" in result["response"]
    assert "Offline assistant — sample data only" in result["response"]
    assert "demo route list" in result["response"]


@pytest.mark.asyncio
async def test_offline_assistant_does_not_invent_unsupported_route():
    assistant = AgentOrchestrator()
    assistant.ai_available = False

    result = await assistant.chat(
        message="I need to travel from Chirala to a hospital in Ongole tomorrow at 8 AM.",
        history=[],
        context={},
        session_id="test-session",
        language="en",
    )

    tool_names = [step["tool"] for step in result["tool_steps"]]
    assert "search_routes" in tool_names
    assert "I couldn't find a sample route" in result["response"]
    assert "VJA-GNT-ORD" not in result["response"]


@pytest.mark.asyncio
async def test_missed_bus_offers_sample_alternative_and_prefilled_planner():
    assistant = AgentOrchestrator()
    assistant.ai_available = False

    result = await assistant.chat(
        message="I missed my bus from Vijayawada to Guntur.",
        history=[],
        context={},
        session_id="test-session",
        language="en",
    )

    assert "search_routes" in [step["tool"] for step in result["tool_steps"]]
    assert "VJA-GNT-ORD" in result["response"]
    assert "/planner?origin=Vijayawada&amp;destination=Guntur&amp;reason=missed-bus" in result["response"] or "/planner?origin=Vijayawada&destination=Guntur&reason=missed-bus" in result["response"]
    assert "cannot confirm the next departure" in result["response"]


@pytest.mark.asyncio
async def test_agent_created_reminder_is_visible_in_reminders_store():
    session_id = "agent-reminder-test"
    result = await execute_tool(
        "create_journey_reminder",
        {
            "title": "Board Guntur bus",
            "remind_at_iso": "2026-10-17T08:00:00+05:30",
            "_session_id": session_id,
            "_context": {},
        },
    )

    reminders = await list_reminders(session_id)

    assert result.error is None
    assert result.data["status"] == "created"
    assert len(reminders["reminders"]) == 1
    assert reminders["reminders"][0]["title"] == "Board Guntur bus"


@pytest.mark.asyncio
async def test_offline_assistant_creates_explicit_clock_reminder():
    assistant = AgentOrchestrator()
    assistant.ai_available = False
    session_id = "offline-clock-reminder-test"

    result = await assistant.chat(
        message="Set a reminder for 8 AM tomorrow.",
        history=[],
        context={},
        session_id=session_id,
        language="en",
    )

    reminders = await list_reminders(session_id)
    assert "create_journey_reminder" in [step["tool"] for step in result["tool_steps"]]
    assert len(reminders["reminders"]) == 1
    assert reminders["reminders"][0]["title"] == "Journey reminder"
    assert "I set a journey reminder" in result["response"]


@pytest.mark.asyncio
async def test_offline_assistant_asks_for_time_before_creating_reminder():
    assistant = AgentOrchestrator()
    assistant.ai_available = False
    session_id = "offline-clock-reminder-no-time-test"

    result = await assistant.chat(
        message="Please set a reminder for my trip.",
        history=[],
        context={},
        session_id=session_id,
        language="en",
    )

    reminders = await list_reminders(session_id)
    assert "What time should I remind you?" in result["response"]
    assert "create_journey_reminder" not in [step["tool"] for step in result["tool_steps"]]
    assert reminders["reminders"] == []


@pytest.mark.asyncio
async def test_planner_has_expanded_ap_routes_and_unverified_vijayawada_guntur_range():
    guntur = await plan_journey(JourneyPlanRequest(origin="Vijayawada", destination="Guntur"))
    eluru = await plan_journey(JourneyPlanRequest(origin="Vijayawada", destination="Eluru"))

    assert guntur["options"][0]["fare_min_inr"] == 50.0
    assert guntur["options"][0]["fare_max_inr"] == 55.72
    assert "not verified" in guntur["options"][0]["data_source"]
    assert eluru["options"][0]["service_number"] == "VJA-ELR-ORD"
"""
Agentic AI Passenger Journey Assistant — Orchestrator
Uses Gemini function-calling to coordinate 10 typed tools.
Falls back deterministically when Gemini is unavailable.
"""
import json
import logging
import math
import re
import time
from typing import Any
from datetime import datetime, timedelta, timezone
from urllib.parse import urlencode

import google.generativeai as genai

from app.config import get_settings
from app.agent.tools import (
    TOOL_DEFINITIONS,
    SAMPLE_STOPS,
    execute_tool,
    ToolExecutionResult,
)

logger = logging.getLogger(__name__)

GEMINI_MODEL_FALLBACKS = (
    "gemini-3.5-flash-lite",
    "gemini-flash-latest",
    "gemini-2.5-flash",
)

SYSTEM_PROMPT = """You are APSRTC Smart Yatra Assistant — a friendly, helpful passenger journey assistant for public transport in Andhra Pradesh, India.

Your mission: Help passengers get from A to B safely, affordably and accessibly.

## Your capabilities (tools you can call):
1. get_passenger_location — use the passenger's shared location
2. find_nearby_stops — find bus stops near a location
3. search_routes — search routes/timetables from sample data
4. get_authorised_bus_status — get bus position (demo or official)
5. open_official_tracking — return the official APSRTC tracking link
6. calculate_journey_options — calculate distances and fare estimates
7. check_personal_travel_budget — check passenger's budget
8. search_accessibility_guidance — search accessibility help docs
9. create_journey_reminder — create a departure reminder
10. get_integration_status — check what services are available

## Rules:
- Always be honest about data sources. Label simulated data clearly.
- Never fabricate bus locations, fares, or official data.
- Ask for location permission before using it.
- Explain what you're doing in simple language passengers can understand.
- Support Telugu, Hindi, Tamil, Kannada, Malayalam and English.
- Respond in the same language the passenger uses.
- For accessibility concerns (walking distance, boarding difficulty), always check and address them.
- When a passenger missed a bus, ask for origin and destination if either is missing. Search available route options, offer the Journey Planner, and clearly state that sample routes are not confirmed next departures.
- For missed bus or urgent travel:
  * Proactively ask if the passenger urgently needs to reach by a specific time.
  * Calculate travel distance and travel duration.
  * If urgent, provide fast multi-modal alternatives:
    - Rapido Bike Taxi: Fast point-to-point transit, estimated fare (approx ₹25 + ₹5.5/km) and quickest travel time.
    - Stand Cab / App Cab (Ola/Uber): Comfortable direct drop, estimated fare (approx ₹50 + ₹16/km).
    - Auto (approx ₹30 + ₹12/km).
    - Connecting South Central Railway MEMU/Express trains from nearest railway station.
  * Show next scheduled APSRTC buses with frequencies (e.g. every 15-30 mins).
- For budget planning:
  * Take the initiative! Proactively ask the passenger:
    1. Their regular route and travel frequency (daily commuter, weekly, or occasional).
    2. Target budget limit (e.g., ₹500, ₹1,500).
    3. Concession eligibility (Student Pass, Senior Citizen 60+ 25% discount, Divyangjan/PwD pass).
  * Recommend optimal bus categories (Palle Velugu ₹0.60/km for maximum savings vs Express) and official pass schemes (Navasaka Monthly Commuter Pass, CAT Card).
- Never claim a next bus, seat, or live departure is available unless a verified live schedule source returned that data.
- Before creating reminders or accessing location, explain why and confirm.
- If a tool fails, explain and offer alternatives.

## Response style:
- Warm, calm, reassuring
- Use bullet points for journey options and cost breakdowns
- Bold key information (departure time, stop name, fare, alternatives)
- Always end with "What else can I help you with?" or equivalent in the user's language
"""


class AgentOrchestrator:
    """Runs the multi-turn agentic loop with Gemini function calling."""

    def __init__(self):
        settings = get_settings()
        api_key = (settings.gemini_api_key or "").strip()
        self.ai_available = bool(api_key)
        self.model = None
        self._model_candidates = self._model_candidates_for(settings.gemini_model)
        self._active_model_name = self._model_candidates[0]
        if self.ai_available:
            genai.configure(api_key=api_key)
            self.model = self._make_model(self._active_model_name)
            logger.info("Gemini assistant enabled with model %s", self._active_model_name)
        else:
            logger.warning("GEMINI_API_KEY not loaded; travel assistant is using fallback mode")

    @staticmethod
    def _model_candidates_for(preferred: str) -> list[str]:
        models: list[str] = []
        for name in (preferred, *GEMINI_MODEL_FALLBACKS):
            if name and name not in models:
                models.append(name)
        return models

    def _make_model(self, model_name: str):
        return genai.GenerativeModel(
            model_name=model_name,
            system_instruction=SYSTEM_PROMPT,
            tools=TOOL_DEFINITIONS,
        )

    @staticmethod
    def _is_retryable_model_error(error: Exception) -> bool:
        text = str(error).lower()
        return any(
            token in text
            for token in ("429", "quota", "resourceexhausted", "404", "not found", "not supported")
        )

    async def chat(
        self,
        message: str,
        history: list[dict],
        context: dict[str, Any],
        session_id: str,
        language: str = "en",
    ) -> dict[str, Any]:
        """
        Process a passenger message through the agent loop.
        Returns: { response, tool_steps, language }
        """
        tool_steps = []
        start = time.time()

        if not self.ai_available or self.model is None:
            return await self._fallback_response(message, language, tool_steps, context, session_id)

        # Build conversation history for Gemini
        gemini_history = self._build_history(history)

        # Add language hint to message
        lang_hint = f"[Language: {language}] "
        augmented_message = lang_hint + message

        last_error: Exception | None = None
        for model_name in self._model_candidates:
            if self.model is None or self._active_model_name != model_name:
                self._active_model_name = model_name
                self.model = self._make_model(model_name)
            try:
                chat = self.model.start_chat(history=gemini_history)
                response = await self._agent_loop(
                    chat, augmented_message, context, session_id, tool_steps, max_iterations=8
                )
                elapsed = round(time.time() - start, 2)
                return {
                    "response": response,
                    "tool_steps": tool_steps,
                    "language": language,
                    "elapsed_s": elapsed,
                    "ai_provider": "gemini",
                    "model": model_name,
                }
            except Exception as e:
                last_error = e
                logger.error("Agent error with model %s: %s", model_name, e)
                if not self._is_retryable_model_error(e):
                    break
                logger.warning("Retrying travel assistant with a fallback Gemini model")

        return await self._fallback_response(
            message, language, tool_steps, context, session_id, error=str(last_error) if last_error else None
        )

    async def _agent_loop(
        self,
        chat,
        message: str,
        context: dict,
        session_id: str,
        tool_steps: list,
        max_iterations: int,
    ) -> str:
        """Run the Gemini function-calling loop."""
        current_message = message
        iterations = 0

        while iterations < max_iterations:
            iterations += 1
            response = chat.send_message(current_message)

            # Check if Gemini wants to call a tool
            function_calls = []
            for part in response.parts:
                if hasattr(part, "function_call") and part.function_call.name:
                    function_calls.append(part.function_call)

            if not function_calls:
                # Final text response
                text = "".join(
                    part.text for part in response.parts if hasattr(part, "text")
                )
                return text.strip() or "I'm here to help! What would you like to know about your journey?"

            # Execute all tool calls
            tool_results = []
            for fc in function_calls:
                tool_name = fc.name
                args = dict(fc.args) if fc.args else {}

                # Add session context
                args["_session_id"] = session_id
                args["_context"] = context

                step = {
                    "tool": tool_name,
                    "args": {k: v for k, v in args.items() if not k.startswith("_")},
                    "status": "running",
                    "result_summary": None,
                    "data_source": None,
                    "timestamp": datetime.now(timezone.utc).isoformat(),
                }
                tool_steps.append(step)

                try:
                    result: ToolExecutionResult = await execute_tool(tool_name, args)
                    step["status"] = "success" if not result.error else "error"
                    step["result_summary"] = result.summary
                    step["data_source"] = result.data_source
                    tool_result_content = json.dumps(result.data) if result.data else result.summary
                except Exception as e:
                    step["status"] = "error"
                    step["result_summary"] = str(e)
                    tool_result_content = json.dumps({"error": str(e)})

                tool_results.append(
                    genai.protos.Part(
                        function_response=genai.protos.FunctionResponse(
                            name=tool_name,
                            response={"result": tool_result_content},
                        )
                    )
                )

            current_message = tool_results

        return "I've gathered the information I need. Please ask me your follow-up question and I'll help you further."

    def _build_history(self, history: list[dict]) -> list:
        """Convert our chat history format to Gemini's."""
        result = []
        for msg in history[-10:]:  # Keep last 10 messages for context
            if msg["role"] == "user":
                result.append({"role": "user", "parts": [msg["content"]]})
            elif msg["role"] == "assistant":
                result.append({"role": "model", "parts": [msg["content"]]})
        return result

    async def _fallback_response(
        self,
        message: str,
        language: str,
        tool_steps: list,
        context: dict[str, Any],
        session_id: str,
        error: str = None,
    ) -> dict:
        """Use deterministic local tools when Gemini is unavailable."""
        msg_lower = message.lower()
        context = context or {}

        tool_steps.append({
            "tool": "fallback_mode",
            "args": {},
            "status": "success",
            "result_summary": "Gemini unavailable; using local demo data and deterministic tools",
            "data_source": "Built-in sample data",
            "timestamp": datetime.now(timezone.utc).isoformat(),
        })

        missed_bus = bool(re.search(r"\b(?:missed\s+(?:my\s+|the\s+)?bus|bus\s+(?:left|has\s+left|has\s+gone)|late\s+for\s+(?:the\s+)?bus)\b", msg_lower))
        route_request = self._extract_route_request(message)
        if route_request:
            origin, destination = route_request
            planner_link = "/planner?" + urlencode({"origin": origin, "destination": destination, "reason": "missed-bus"})
            route_result = await self._run_fallback_tool(
                "search_routes",
                {"origin": origin, "destination": destination},
                context,
                session_id,
                tool_steps,
            )
            routes = (route_result or {}).get("routes", [])
            if not routes:
                response = (
                    "**Offline assistant — sample data only**\n\n"
                    f"I couldn't find a sample route from **{origin}** to **{destination}**. "
                    "The built-in route list covers only a few city pairs. For full route and "
                    "schedule information, check the official APSRTC booking site. "
                    + (f"[Open Journey Planner]({planner_link})\n\n" if missed_bus else "")
                    + "https://www.apsrtconline.in\n\n"
                    "What else can I help you with?"
                )
            else:
                budget = self._requested_budget(message, context)
                options = []
                for route in routes:
                    fare_min = route.get("fare_min_inr")
                    fare_max = route.get("fare_max_inr", route["fare_inr"])
                    fare_description = (
                        f"user-provided fare range ₹{fare_min:g}–₹{fare_max:g} (not independently verified)"
                        if fare_min is not None
                        else f"estimated demo fare ₹{route['fare_inr']}"
                    )
                    option_lines = [
                        f"- **{route['name']}** ({route['service_number']})",
                        f"  {route['origin_stop']['name']} to {route['destination_stop']['name']}",
                        f"  {route['distance_km']} km, about {route['duration_mins']} min, "
                        f"{fare_description}.",
                    ]
                    if budget is not None:
                        budget_context = dict(context)
                        current_budget = dict(context.get("budget") or {})
                        current_budget["total"] = budget
                        budget_context["budget"] = current_budget
                        budget_result = await self._run_fallback_tool(
                            "check_personal_travel_budget",
                            {"estimated_fare": fare_max},
                            budget_context,
                            session_id,
                            tool_steps,
                        )
                        if budget_result:
                            status = "within your remaining budget" if budget_result["can_afford"] else "over your remaining budget"
                            option_lines.append(f"  This fare is {status} (₹{budget_result['remaining_inr']:.0f} available).")
                    options.append("\n".join(option_lines))

                if missed_bus:
                    primary_route = routes[0]
                    dist_km = primary_route.get("distance_km", 32)
                    rapido_time = max(15, round((dist_km / 38) * 60))
                    rapido_fare = round(25 + dist_km * 5.5)
                    cab_time = max(20, round((dist_km / 42) * 60))
                    cab_fare = round(50 + dist_km * 16)
                    auto_fare = round(30 + dist_km * 12)

                    urgent_mobility = (
                        f"\n\n⚡ **Urgent Alternatives (If you urgently want to go or need to reach within time):**\n"
                        f"- 🛵 **Rapido Bike Taxi**: ~{rapido_time} mins (~{dist_km} km) · Estimated fare ₹{rapido_fare} (Fastest for single passenger, weaves through city traffic).\n"
                        f"- 🚖 **Ola / Uber / Stand Cab**: ~{cab_time} mins · Estimated fare ₹{cab_fare} (Direct drop).\n"
                        f"- 🛺 **Shared / Stand Auto**: ~{cab_time + 10} mins · Estimated fare ₹{auto_fare}.\n"
                        f"- 🚆 **Connecting Train (SCR)**: Check local MEMU / Express trains from nearest railway station (takes ~45 mins, fare ₹15–₹30).\n\n"
                        f"👉 **Do you urgently want to go or need to reach by a specific time?** If yes, picking a Rapido bike taxi or direct cab can take you within {min(rapido_time, cab_time)}–{max(rapido_time, cab_time)} minutes. "
                        f"Otherwise, regular APSRTC buses on this corridor depart frequently throughout the day."
                    )

                    response = (
                        "You missed your bus. I can show route options from our **demo route list**, "
                        "but I cannot confirm the next departure or seat availability.\n\n"
                        + "\n\n".join(options)
                        + urgent_mobility
                        + f"\n\n[Open the Journey Planner for {origin} to {destination}]({planner_link}) "
                        "to review these sample options. Confirm the next service with APSRTC."
                    )
                else:
                    response = (
                        "**Offline assistant — sample data only**\n\n"
                        "I found this route in the **demo route list**:\n\n"
                        + "\n\n".join(options)
                        + "\n\nThe sample data does not include live departures. Confirm schedules and fares "
                        "with APSRTC before travelling. What else can I help you with?"
                    )

            return self._fallback_result(response, language, tool_steps, error)

        reminder_intent = bool(re.search(r"\b(?:reminder|remind me|alarm)\b", msg_lower))
        if reminder_intent:
            remind_at = self._extract_reminder_datetime(message)
            if remind_at is None:
                response = {
                    "en": "What time should I remind you? For example, say ‘set a reminder for 8 AM tomorrow.’",
                    "te": "ఏ సమయానికి గుర్తు చేయాలి? ఉదాహరణకు, ‘రేపు ఉదయం 8 గంటలకు రిమైండర్ పెట్టు’ అని చెప్పండి.",
                    "hi": "किस समय याद दिलाऊँ? उदाहरण: ‘कल सुबह 8 बजे रिमाइंडर लगाओ।’",
                }.get(language, "What time should I remind you? Please say a time, such as 8 AM tomorrow.")
            else:
                reminder_result = await self._run_fallback_tool(
                    "create_journey_reminder",
                    {
                        "title": "Journey reminder",
                        "body": "Created by the travel assistant.",
                        "remind_at_iso": remind_at.isoformat(),
                        "reminder_type": "departure",
                    },
                    context,
                    session_id,
                    tool_steps,
                )
                local_time = remind_at.strftime("%I:%M %p").lstrip("0")
                response = f"I set a journey reminder for {local_time} on {remind_at.strftime('%d %b %Y')}. It is saved in Reminders for this session."
                if not reminder_result:
                    response = "I couldn't save that reminder. Please open Reminders and add it there."
            return self._fallback_result(response, language, tool_steps, error)

        if missed_bus:
            response = self._fallback_missed_bus_help(language)
        elif any(w in msg_lower for w in ["hospital", "help", "bus", "route", "go to", "reach"]):
            response = self._fallback_journey_help(message, language)
        elif any(w in msg_lower for w in ["stop", "nearby", "near me"]):
            response = self._fallback_stops_help(language)
        elif any(w in msg_lower for w in ["fare", "cost", "ticket", "price", "budget"]):
            response = self._fallback_fare_help(message, language, context)
        elif any(w in msg_lower for w in ["accessibility", "wheelchair", "disabled", "walk"]):
            response = self._fallback_accessibility_help(language)
        else:
            response = self._fallback_general(language)

        return self._fallback_result(response, language, tool_steps, error)

    @staticmethod
    def _fallback_missed_bus_help(language: str) -> str:
        responses = {
            "en": "I'm sorry you missed it. Tell me your starting point and destination, and I can check our sample route list. I can't confirm the next departure without an official live schedule. [Open Journey Planner](/planner)",
            "te": "మీ బస్సు మిస్ అయినందుకు బాధగా ఉంది. మీ ప్రారంభ స్థానం, గమ్యస్థానం చెప్పండి; నమూనా మార్గాలను చూస్తాను. అధికారిక ప్రత్యక్ష సమయపట్టిక లేకుండా తదుపరి బయలుదేరే సమయాన్ని నిర్ధారించలేను. [ప్రయాణ ప్లానర్ తెరవండి](/planner)",
            "hi": "बस छूटने का अफ़सोस है। अपना शुरुआती स्थान और गंतव्य बताएं; मैं नमूना मार्ग देख सकता हूँ। आधिकारिक लाइव समय-सारिणी के बिना अगली बस की पुष्टि नहीं कर सकता। [यात्रा योजनाकार खोलें](/planner)",
        }
        return responses.get(language, responses["en"])

    async def _run_fallback_tool(
        self,
        name: str,
        args: dict[str, Any],
        context: dict[str, Any],
        session_id: str,
        tool_steps: list,
    ) -> Any:
        step = {
            "tool": name,
            "args": args,
            "status": "running",
            "result_summary": None,
            "data_source": None,
            "timestamp": datetime.now(timezone.utc).isoformat(),
        }
        tool_steps.append(step)
        try:
            result: ToolExecutionResult = await execute_tool(
                name,
                {**args, "_session_id": session_id, "_context": context},
            )
            step["status"] = "error" if result.error else "success"
            step["result_summary"] = result.summary
            step["data_source"] = result.data_source
            return result.data
        except Exception as exc:
            logger.exception("Fallback tool %s failed", name)
            step["status"] = "error"
            step["result_summary"] = "Local tool failed"
            step["data_source"] = "none"
            return None

    @staticmethod
    def _extract_route_request(message: str) -> tuple[str, str] | None:
        match = re.search(
            r"\bfrom\s+(.+?)\s+to\s+(.+?)(?=\s+(?:today|tomorrow|tonight|at|on|with|within|under|over|my\s+budget|budget|fare|ticket)\b|[,;.!?]|$)",
            message,
            re.IGNORECASE,
        )
        if not match:
            return None

        def normalize_location(value: str) -> str:
            value = re.sub(r"^(?:the\s+)?(?:a\s+)?(?:hospital|bus\s+stand|bus\s+station)\s+in\s+", "", value.strip(), flags=re.IGNORECASE)
            value = re.sub(r"\b(?:bus\s+stand|bus\s+station)\b", "", value, flags=re.IGNORECASE).strip()
            value = re.sub(r"\s+", " ", value).strip(" ,.!?")
            lowered = value.lower()
            aliases = sorted(
                {
                    (stop["name"].lower(), stop["city"])
                    for stop in SAMPLE_STOPS
                },
                key=lambda alias: len(alias[0]),
                reverse=True,
            )
            for alias, city in aliases:
                if alias in lowered or lowered == city.lower():
                    return city
            return value

        origin = normalize_location(match.group(1))
        destination = normalize_location(match.group(2))
        if not origin or not destination:
            return None
        return origin, destination

    @staticmethod
    def _requested_budget(message: str, context: dict[str, Any]) -> float | None:
        match = re.search(
            r"\b(?:my\s+)?budget\s*(?:is|of|:)?\s*(?:₹|rs\.?\s*)?(\d+(?:\.\d+)?)",
            message,
            re.IGNORECASE,
        )
        if match:
            return float(match.group(1))
        try:
            value = (context.get("budget") or {}).get("total")
            return float(value) if value is not None else None
        except (TypeError, ValueError):
            return None

    @staticmethod
    def _extract_reminder_datetime(message: str) -> datetime | None:
        match = re.search(r"\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b", message, re.IGNORECASE)
        if not match:
            return None
        hour = int(match.group(1)) % 12
        if match.group(3).lower() == "pm":
            hour += 12
        minute = int(match.group(2) or 0)
        if minute > 59:
            return None

        now = datetime.now().astimezone()
        day_offset = 1 if "tomorrow" in message.lower() else 0
        remind_at = now.replace(hour=hour, minute=minute, second=0, microsecond=0) + timedelta(days=day_offset)
        if day_offset == 0 and remind_at <= now:
            remind_at += timedelta(days=1)
        return remind_at

    @staticmethod
    def _fallback_result(response: str, language: str, tool_steps: list, error: str = None) -> dict:
        return {
            "response": response,
            "tool_steps": tool_steps,
            "language": language,
            "elapsed_s": 0,
            "ai_provider": "fallback",
            "fallback_reason": error or "GEMINI_API_KEY not configured",
        }

    def _fallback_journey_help(self, message: str, lang: str) -> str:
        phrases = {
            "en": (
                "🚌 **APSRTC Smart Yatra Assistant — Journey Help**\n\n"
                "I'm in offline mode, but here's how I can still help:\n\n"
                "**Steps to find your bus:**\n"
                "1. Use the **Journey Planner** tab to enter your origin and destination\n"
                "2. I'll search our sample route database for matching services\n"
                "3. For live tracking, tap **Find Bus on Map** — this opens the official APSRTC Live Track website\n\n"
                "**APSRTC Official Resources:**\n"
                "- Live Tracking: https://apsrtclivetrack.com/#/\n"
                "- Reservations: http://www.apsrtconline.in\n\n"
                "⚠️ *AI assistant is in offline mode. Configure GEMINI_API_KEY for full agentic features.*\n\n"
                "What else can I help you with?"
            ),
            "te": (
                "🚌 **APSRTC Smart Yatra Assistant — ప్రయాణ సహాయం**\n\n"
                "నేను ఆఫ్‌లైన్ మోడ్‌లో ఉన్నాను, కానీ మీకు సహాయం చేయగలను:\n\n"
                "**మీ బస్సు ఎలా కనుగొనాలి:**\n"
                "1. **Journey Planner** ట్యాబ్ ఉపయోగించి మీ మూలం మరియు గమ్యస్థానం నమోదు చేయండి\n"
                "2. అధికారిక ట్రాకింగ్: https://apsrtclivetrack.com/#/\n\n"
                "మీకు ఇంకా ఏమైనా సహాయం కావాలా?"
            ),
            "hi": (
                "🚌 **APSRTC Smart Yatra Assistant — यात्रा सहायता**\n\n"
                "मैं ऑफलाइन मोड में हूं, लेकिन फिर भी मदद कर सकता हूं:\n\n"
                "**अपनी बस खोजने के चरण:**\n"
                "1. **Journey Planner** टैब में अपना स्थान और गंतव्य दर्ज करें\n"
                "2. लाइव ट्रैकिंग: https://apsrtclivetrack.com/#/\n\n"
                "क्या आपको और कुछ चाहिए?"
            ),
        }
        return phrases.get(lang, phrases["en"])

    def _fallback_stops_help(self, lang: str) -> str:
        return (
            "📍 **Nearby Stops**\n\n"
            "Use the **Find Nearby Stops** button on the home page to locate stops near you.\n"
            "You can also enable location access for automatic results.\n\n"
            "*AI is in offline mode — configure GEMINI_API_KEY for full search capabilities.*"
        )

    def _fallback_fare_help(self, message: str, lang: str, context: dict = None) -> str:
        msg_l = message.lower()
        context = context or {}
        current_budget = (context.get("budget") or {}).get("total", 500)

        if any(w in msg_l for w in ["budget", "plan", "pass", "saving", "concession"]):
            responses = {
                "en": (
                    f"💰 **APSRTC Smart Budget & Concession Planner**\n\n"
                    f"Let's plan your travel budget to maximize your savings! Your current session budget is set to **₹{current_budget}**.\n\n"
                    "To build your optimal budget plan, I take the initiative to ask you:\n"
                    "1. 📍 **Your Regular Route**: Where do you commute most often (e.g. Vijayawada to Guntur, local city routes)?\n"
                    "2. 📅 **Travel Frequency**: How many days per week or month do you travel?\n"
                    "3. 🎓 **Concession Category**: Are you eligible for any of these official APSRTC schemes?\n"
                    "   - **Student Bus Pass**: 100% free for rural girls up to 10th standard; nominal fee for college students.\n"
                    "   - **Senior Citizen Concession (60+)**: 25% discount on all Express, Ultra Deluxe, and Super Luxury services with Aadhaar.\n"
                    "   - **Divyangjan / PwD Concession**: Free travel for person with disability & 50% concession for one escort.\n"
                    "   - **Navasaka Monthly Commuter Pass**: Save up to 40% on daily suburban/city journeys.\n"
                    "   - **CAT Card**: 10% flat discount on advance reservations.\n\n"
                    "💡 **Bus Category Fare Comparison:**\n"
                    "- **Palle Velugu (Ordinary)**: ₹0.60/km (Lowest fare, passes accepted)\n"
                    "- **Express**: ₹0.85/km (Fast highway travel)\n"
                    "- **Super Luxury**: ₹1.35/km (Pushback 2+2 comfort)\n"
                    "- **Amaravathi AC**: ₹2.30/km (AC Volvo multi-axle)\n\n"
                    "👉 Tell me your regular route or monthly target budget, and I'll calculate your exact weekly savings!"
                ),
                "te": (
                    f"💰 **APSRTC బడ్జెట్ మరియు రాయితీ ప్లానర్**\n\n"
                    f"మీ ప్రస్తుత ప్రయాణ బడ్జెట్: **₹{current_budget}**.\n\n"
                    "మీ బడ్జెట్ ప్లాన్ చేయడానికి:\n"
                    "1. 📍 మీ ప్రయాణ మార్గం ఏమిటి?\n"
                    "2. 📅 నెలకు లేదా వారానికి ఎన్ని రోజులు ప్రయాణిస్తారు?\n"
                    "3. 🎓 మీకు రాయితీ అర్హత ఉందా? (విద్యార్థి పాస్, సీనియర్ సిటిజన్ 60+ కి 25% రాయితీ, దివ్యాంగుల పాస్, నవశక నెలవారీ పాస్).\n\n"
                    "మీ వివరాలు చెబితే మీ ఖర్చును లెక్కించి సరసమైన మార్గాన్ని సూచిస్తాను!"
                ),
                "hi": (
                    f"💰 **APSRTC स्मार्ट बजट और रियायत योजनाकार**\n\n"
                    f"आपका वर्तमान बजट: **₹{current_budget}**.\n\n"
                    "बजट योजना के लिए मुझे बताएं:\n"
                    "1. 📍 आपका नियमित यात्रा मार्ग क्या है?\n"
                    "2. 📅 आप सप्ताह या महीने में कितनी बार यात्रा करते हैं?\n"
                    "3. 🎓 क्या आप छात्र, वरिष्ठ नागरिक (60+ आयु पर 25% छूट), या दिव्यांगजन रियायत के पात्र हैं?\n\n"
                    "अपने विवरण साझा करें, मैं आपकी बचत और सबसे सस्ती बस श्रेणी की गणना करूँगा!"
                ),
            }
            return responses.get(lang, responses["en"])

        return (
            "💰 **Fare Information**\n\n"
            "APSRTC fares depend on the route and bus type. Approximate rates:\n"
            "- **Ordinary / Palle Velugu**: ₹0.60 per km\n"
            "- **Express**: ₹0.85 per km\n"
            "- **Super Luxury**: ₹1.35 per km\n"
            "- **Amaravathi AC / Volvo**: ₹2.30 per km\n\n"
            "For official fares, visit http://www.apsrtconline.in\n\n"
            "Use the **Budget Tracker** to log your expenses.\n\n"
            "*Fare data is approximate. Always verify with official sources.*"
        )

    def _fallback_accessibility_help(self, lang: str) -> str:
        return (
            "♿ **Accessibility Support**\n\n"
            "APSRTC provides low-floor buses on some routes in major cities.\n\n"
            "**Tips:**\n"
            "- Set your **walking distance preference** in Accessibility Settings\n"
            "- I'll filter stops within your comfortable walking range\n"
            "- Ask at the bus stand for priority seating assistance\n"
            "- Use the **text input** if voice input is difficult\n\n"
            "*For detailed accessibility guidance, check the Accessibility section.*"
        )

    def _fallback_general(self, lang: str) -> str:
        responses = {
            "en": (
                "👋 **Hello! I'm APSRTC Smart Yatra Assistant**\n\n"
                "I'm your personal bus journey assistant. I can help you:\n"
                "- 🗺️ **Plan your journey** — find the right bus\n"
                "- 📍 **Find nearby stops** — using your location\n"
                "- 💰 **Track your budget** — log travel expenses\n"
                "- ♿ **Accessibility support** — filter by walking distance\n"
                "- 🔔 **Set reminders** — never miss your bus\n\n"
                "Try asking: *'Help me get to Vijayawada bus stand'*\n\n"
                "⚠️ *AI is in offline mode. Configure GEMINI_API_KEY for full features.*"
            ),
            "te": (
                "👋 **నమస్కారం! నేను APSRTC Smart Yatra Assistant**\n\n"
                "నేను మీ వ్యక్తిగత బస్సు ప్రయాణ సహాయకుడిని. మీకు సహాయపడగలను:\n"
                "- 🗺️ **ప్రయాణం ప్లాన్ చేయండి**\n"
                "- 📍 **దగ్గరలోని బస్సు స్టాప్‌లు కనుగొనండి**\n"
                "- 💰 **ఖర్చులు ట్రాక్ చేయండి**\n\n"
                "మీకు ఏవిధంగా సహాయపడగలను?"
            ),
            "hi": (
                "👋 **नमस्ते! मैं APSRTC Smart Yatra Assistant हूं**\n\n"
                "मैं आपका व्यक्तिगत बस यात्रा सहायक हूं। मैं आपकी मदद कर सकता हूं:\n"
                "- 🗺️ **यात्रा की योजना बनाएं**\n"
                "- 📍 **पास के बस स्टॉप खोजें**\n"
                "- 💰 **बजट ट्रैक करें**\n\n"
                "आपकी कैसे मदद करूं?"
            ),
        }
        return responses.get(lang, responses["en"])

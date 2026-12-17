"""
APSRTC Smart Yatra Assistant — 10 tool definitions for the Gemini function-calling agent.
Each tool has a Gemini-compatible declaration and an async executor.
"""
import math
import json
import logging
from dataclasses import dataclass
from typing import Any, Optional
from datetime import datetime, timezone

import google.generativeai as genai

logger = logging.getLogger(__name__)


@dataclass
class ToolExecutionResult:
    data: Any
    summary: str
    data_source: str
    error: Optional[str] = None


# ── Gemini Tool Declarations ─────────────────────────────────────────────────

TOOL_DEFINITIONS = [
    genai.protos.Tool(
        function_declarations=[
            genai.protos.FunctionDeclaration(
                name="get_passenger_location",
                description="Get the passenger's current location that was shared with the app. Only use this after the passenger has given location permission.",
                parameters=genai.protos.Schema(
                    type=genai.protos.Type.OBJECT,
                    properties={
                        "purpose": genai.protos.Schema(
                            type=genai.protos.Type.STRING,
                            description="Brief explanation of why location is needed"
                        )
                    },
                    required=["purpose"]
                ),
            ),
            genai.protos.FunctionDeclaration(
                name="find_nearby_stops",
                description="Find APSRTC bus stops near a given location within a radius.",
                parameters=genai.protos.Schema(
                    type=genai.protos.Type.OBJECT,
                    properties={
                        "latitude": genai.protos.Schema(type=genai.protos.Type.NUMBER),
                        "longitude": genai.protos.Schema(type=genai.protos.Type.NUMBER),
                        "radius_meters": genai.protos.Schema(
                            type=genai.protos.Type.NUMBER,
                            description="Search radius in meters (default 1000)"
                        ),
                        "max_results": genai.protos.Schema(
                            type=genai.protos.Type.INTEGER,
                            description="Maximum number of stops to return (default 5)"
                        ),
                    },
                    required=["latitude", "longitude"]
                ),
            ),
            genai.protos.FunctionDeclaration(
                name="search_routes",
                description="Search available bus routes between origin and destination from sample data.",
                parameters=genai.protos.Schema(
                    type=genai.protos.Type.OBJECT,
                    properties={
                        "origin": genai.protos.Schema(type=genai.protos.Type.STRING, description="Origin city or stop name"),
                        "destination": genai.protos.Schema(type=genai.protos.Type.STRING, description="Destination city or stop name"),
                        "accessibility_needs": genai.protos.Schema(
                            type=genai.protos.Type.STRING,
                            description="Optional: accessibility requirements like 'low floor', 'wheelchair'"
                        ),
                    },
                    required=["origin", "destination"]
                ),
            ),
            genai.protos.FunctionDeclaration(
                name="get_authorised_bus_status",
                description="Get current bus status. Returns SIMULATED_DEMO data (real APSRTC API not available).",
                parameters=genai.protos.Schema(
                    type=genai.protos.Type.OBJECT,
                    properties={
                        "service_id": genai.protos.Schema(type=genai.protos.Type.STRING, description="Bus service or route ID"),
                    },
                    required=["service_id"]
                ),
            ),
            genai.protos.FunctionDeclaration(
                name="open_official_tracking",
                description="Return the verified official APSRTC live tracking URL for the passenger to open.",
                parameters=genai.protos.Schema(
                    type=genai.protos.Type.OBJECT,
                    properties={
                        "service_id": genai.protos.Schema(type=genai.protos.Type.STRING, description="Optional bus service ID"),
                        "reason": genai.protos.Schema(type=genai.protos.Type.STRING, description="Why the passenger needs official tracking"),
                    },
                    required=["reason"]
                ),
            ),
            genai.protos.FunctionDeclaration(
                name="calculate_journey_options",
                description="Calculate journey distances, walking time, and fare estimate between locations.",
                parameters=genai.protos.Schema(
                    type=genai.protos.Type.OBJECT,
                    properties={
                        "origin_lat": genai.protos.Schema(type=genai.protos.Type.NUMBER),
                        "origin_lng": genai.protos.Schema(type=genai.protos.Type.NUMBER),
                        "dest_lat": genai.protos.Schema(type=genai.protos.Type.NUMBER),
                        "dest_lng": genai.protos.Schema(type=genai.protos.Type.NUMBER),
                        "bus_type": genai.protos.Schema(
                            type=genai.protos.Type.STRING,
                            description="Bus type: ordinary, express, or ac. Default: ordinary"
                        ),
                    },
                    required=["origin_lat", "origin_lng", "dest_lat", "dest_lng"]
                ),
            ),
            genai.protos.FunctionDeclaration(
                name="check_personal_travel_budget",
                description="Check the passenger's current travel budget and remaining balance.",
                parameters=genai.protos.Schema(
                    type=genai.protos.Type.OBJECT,
                    properties={
                        "estimated_fare": genai.protos.Schema(type=genai.protos.Type.NUMBER, description="Estimated fare to check against budget"),
                    },
                    required=[]
                ),
            ),
            genai.protos.FunctionDeclaration(
                name="search_accessibility_guidance",
                description="Search accessibility guidance documents for passengers with disabilities or mobility needs.",
                parameters=genai.protos.Schema(
                    type=genai.protos.Type.OBJECT,
                    properties={
                        "query": genai.protos.Schema(type=genai.protos.Type.STRING, description="Accessibility question or topic"),
                        "language": genai.protos.Schema(type=genai.protos.Type.STRING, description="Response language code (en, te, hi, ta, kn, ml)"),
                    },
                    required=["query"]
                ),
            ),
            genai.protos.FunctionDeclaration(
                name="create_journey_reminder",
                description="Create a departure or journey reminder. Always confirm with the user before calling.",
                parameters=genai.protos.Schema(
                    type=genai.protos.Type.OBJECT,
                    properties={
                        "title": genai.protos.Schema(type=genai.protos.Type.STRING),
                        "body": genai.protos.Schema(type=genai.protos.Type.STRING),
                        "remind_at_iso": genai.protos.Schema(type=genai.protos.Type.STRING, description="ISO 8601 datetime string"),
                        "reminder_type": genai.protos.Schema(type=genai.protos.Type.STRING, description="departure, boarding, or journey_note"),
                    },
                    required=["title", "remind_at_iso"]
                ),
            ),
            genai.protos.FunctionDeclaration(
                name="get_integration_status",
                description="Check which services (AI, APSRTC live tracking, route data) are currently available.",
                parameters=genai.protos.Schema(
                    type=genai.protos.Type.OBJECT,
                    properties={},
                    required=[]
                ),
            ),
        ]
    )
]


# ── Sample data for tools ─────────────────────────────────────────────────────

SAMPLE_STOPS = [
    {
        "id": "VJA-01", "name": "Vijayawada Bus Stand (Pandit Nehru)", "name_te": "విజయవాడ పండిట్ నెహ్రూ బస్సు స్టేషన్",
        "name_hi": "विजयवाड़ा बस स्टैंड (पंडित नेहरू)", "lat": 16.5062, "lng": 80.6480, "city": "Vijayawada",
        "depot": "Vijayawada Central", "platforms": 64, "is_major_hub": True,
        "amenities": ["Wheelchair Ramp", "Waiting Hall", "RO Water", "Restroom", "24/7 Enquiry", "Ticket Counter", "Digital Display", "Cloak Room"]
    },
    {
        "id": "VJA-02", "name": "Governorpet Bus Stop", "name_te": "గవర్నర్‌పేట్ బస్టాప్",
        "name_hi": "गवर्नरपेट बस स्टॉप", "lat": 16.5144, "lng": 80.6369, "city": "Vijayawada",
        "depot": "Vijayawada City", "platforms": 4, "is_major_hub": False,
        "amenities": ["Waiting Shelter", "Digital Display"]
    },
    {
        "id": "VJA-03", "name": "Benz Circle", "name_te": "బెంజ్ సర్కిల్ బస్టాప్",
        "name_hi": "बेंज सर्कल", "lat": 16.5019, "lng": 80.6482, "city": "Vijayawada",
        "depot": "Vijayawada City", "platforms": 6, "is_major_hub": True,
        "amenities": ["Waiting Shelter", "Wheelchair Accessible Curbs", "Auto/Taxi Stand"]
    },
    {
        "id": "VJA-04", "name": "Gandhi Nagar Bus Stop", "name_te": "గాంధీ నగర్ బస్టాప్",
        "name_hi": "गांधी नगर बस स्टॉप", "lat": 16.5152, "lng": 80.6450, "city": "Vijayawada",
        "depot": "Vijayawada City", "platforms": 4, "is_major_hub": False,
        "amenities": ["Waiting Shelter", "Ticket Counter"]
    },
    {
        "id": "VJA-05", "name": "Gunadala Hospital Stop", "name_te": "గునడాల హాస్పిటల్ స్టాప్",
        "name_hi": "गुणडाला अस्पताल स्टॉप", "lat": 16.5206, "lng": 80.6178, "city": "Vijayawada",
        "depot": "Vijayawada City", "platforms": 2, "is_major_hub": False,
        "amenities": ["Wheelchair Ramp", "Waiting Shelter", "Emergency Helpdesk"]
    },
    {
        "id": "VJA-06", "name": "Gannavaram Airport Bus Bay", "name_te": "గన్నవరం విమానాశ్రయం బస్ బే",
        "name_hi": "गन्नवरम हवाई अड्डा बस बे", "lat": 16.5273, "lng": 80.7997, "city": "Vijayawada",
        "depot": "Gannavaram Depot", "platforms": 3, "is_major_hub": True,
        "amenities": ["AC Waiting Lounge", "Wheelchair Ramp", "Luggage Trolleys", "Prepaid Taxi Counter"]
    },
    {
        "id": "VSK-01", "name": "Visakhapatnam Central Bus Station (Dwaraka)", "name_te": "విశాఖపట్నం ద్వారక బస్ స్టేషన్",
        "name_hi": "विशाखापट्टनम सेंट्रल बस स्टेशन", "lat": 17.6868, "lng": 83.2185, "city": "Visakhapatnam",
        "depot": "Vizag Maddilapalem Depot", "platforms": 48, "is_major_hub": True,
        "amenities": ["Wheelchair Ramp", "AC Waiting Hall", "RO Water", "Restroom", "24/7 Enquiry", "Ticket Counter", "Digital Display"]
    },
    {
        "id": "VSK-02", "name": "RTC Complex Vizag", "name_te": "ఆర్టీసీ కాంప్లెక్స్ విశాఖపట్నం",
        "name_hi": "आरटीसी कॉम्प्लेक्स विशाखापट्टनम", "lat": 17.7231, "lng": 83.3012, "city": "Visakhapatnam",
        "depot": "Vizag City Depot", "platforms": 24, "is_major_hub": True,
        "amenities": ["Waiting Hall", "Ticket Counter", "Restroom", "Food Court"]
    },
    {
        "id": "VSK-03", "name": "Gajuwaka Bus Station", "name_te": "గాజువాక బస్సు స్టేషన్",
        "name_hi": "गाजुवाका बस स्टेशन", "lat": 17.6908, "lng": 83.2140, "city": "Visakhapatnam",
        "depot": "Gajuwaka Depot", "platforms": 12, "is_major_hub": False,
        "amenities": ["Waiting Shelter", "RO Water", "Ticket Counter"]
    },
    {
        "id": "GNT-01", "name": "Guntur Bus Stand (NTR Bus Station)", "name_te": "గుంటూరు ఎన్టీఆర్ బస్సు స్టేషన్",
        "name_hi": "गुंटूर एनटीआर बस स्टैंड", "lat": 16.3008, "lng": 80.4428, "city": "Guntur",
        "depot": "Guntur-1 Depot", "platforms": 36, "is_major_hub": True,
        "amenities": ["Wheelchair Ramp", "Waiting Hall", "RO Water", "Restroom", "24/7 Enquiry", "Ticket Counter", "Digital Display"]
    },
    {
        "id": "GNT-02", "name": "Guntur Lakshmipuram Bus Stop", "name_te": "గుంటూరు లక్ష్మీపురం స్టాప్",
        "name_hi": "गुंटूर लक्ष्मीपुरम बस स्टॉप", "lat": 16.3064, "lng": 80.4365, "city": "Guntur",
        "depot": "Guntur City", "platforms": 4, "is_major_hub": False,
        "amenities": ["Waiting Shelter", "RO Water"]
    },
    {
        "id": "GNT-03", "name": "Mangalagiri AIIMS Bus Stop", "name_te": "మంగళగిరి ఎయిమ్స్ స్టాప్",
        "name_hi": "मंगलगिरि एम्स बस स्टॉप", "lat": 16.4357, "lng": 80.5684, "city": "Guntur",
        "depot": "Mangalagiri Depot", "platforms": 4, "is_major_hub": False,
        "amenities": ["Wheelchair Ramp", "Low-floor Bus Bay", "Medical Aid Assistance"]
    },
    {
        "id": "NLR-01", "name": "Nellore Bus Stand", "name_te": "నెల్లూరు ఆర్టీసీ బస్సు స్టేషన్",
        "name_hi": "नेल्लोर बस स्टैंड", "lat": 14.4426, "lng": 79.9865, "city": "Nellore",
        "depot": "Nellore-1 Depot", "platforms": 28, "is_major_hub": True,
        "amenities": ["Waiting Hall", "RO Water", "Restroom", "Ticket Counter", "Wheelchair Ramp"]
    },
    {
        "id": "ELR-01", "name": "Eluru Bus Station", "name_te": "ఏలూరు ఆర్టీసీ బస్సు స్టేషన్",
        "name_hi": "एलुरु बस स्टेशन", "lat": 16.7107, "lng": 81.0952, "city": "Eluru",
        "depot": "Eluru Depot", "platforms": 20, "is_major_hub": True,
        "amenities": ["Waiting Hall", "RO Water", "Restroom", "Ticket Counter"]
    },
    {
        "id": "RJY-01", "name": "Rajahmundry RTC Bus Station", "name_te": "రాజమండ్రి ఆర్టీసీ బస్సు స్టేషన్",
        "name_hi": "राजमंड्री आरटीसी बस स्टेशन", "lat": 17.0005, "lng": 81.8040, "city": "Rajahmundry",
        "depot": "Rajahmundry Depot", "platforms": 32, "is_major_hub": True,
        "amenities": ["Wheelchair Ramp", "Waiting Hall", "RO Water", "Restroom", "Enquiry Counter"]
    },
    {
        "id": "KAK-01", "name": "Kakinada RTC Complex", "name_te": "కాకినాడ ఆర్టీసీ కాంప్లెక్స్",
        "name_hi": "काकीनाडा आरटीसी कॉम्प्लेक्स", "lat": 16.9604, "lng": 82.2381, "city": "Kakinada",
        "depot": "Kakinada Depot", "platforms": 26, "is_major_hub": True,
        "amenities": ["Waiting Hall", "RO Water", "Restroom", "Digital Display"]
    },
    {
        "id": "ONG-01", "name": "Ongole Bus Station", "name_te": "ఒంగోలు ఆర్టీసీ బస్సు స్టేషన్",
        "name_hi": "ओंगोल बस स्टेशन", "lat": 15.5057, "lng": 80.0499, "city": "Ongole",
        "depot": "Ongole Depot", "platforms": 22, "is_major_hub": True,
        "amenities": ["Waiting Hall", "RO Water", "Restroom", "Ticket Counter"]
    },
    {
        "id": "KNL-01", "name": "Kurnool Bus Station", "name_te": "కర్నూలు ఆర్టీసీ బస్సు స్టేషన్",
        "name_hi": "कर्नूल बस स्टेशन", "lat": 15.8281, "lng": 78.0373, "city": "Kurnool",
        "depot": "Kurnool-1 Depot", "platforms": 30, "is_major_hub": True,
        "amenities": ["Waiting Hall", "RO Water", "Restroom", "Wheelchair Ramp"]
    },
    {
        "id": "KDP-01", "name": "Kadapa RTC Bus Station", "name_te": "కడప ఆర్టీసీ బస్సు స్టేషన్",
        "name_hi": "कडपा बस स्टेशन", "lat": 14.4673, "lng": 78.8242, "city": "Kadapa",
        "depot": "Kadapa Depot", "platforms": 24, "is_major_hub": True,
        "amenities": ["Waiting Hall", "RO Water", "Restroom", "Ticket Counter"]
    },
    {
        "id": "TIPU-01", "name": "Tirupati Bus Stand (Central)", "name_te": "తిరుపతి సెంట్రల్ బస్సు స్టేషన్",
        "name_hi": "तिरुपति बस स्टैंड", "lat": 13.6288, "lng": 79.4192, "city": "Tirupati",
        "depot": "Tirupati Central", "platforms": 44, "is_major_hub": True,
        "amenities": ["Wheelchair Ramp", "AC Waiting Lounge", "RO Water", "Restroom", "Pilgrim Helpdesk", "24/7 Enquiry"]
    },
    {
        "id": "TIPU-02", "name": "Alipiri Bus Stand", "name_te": "అలిపిరి బస్టాండ్",
        "name_hi": "अलिपिरी बस स्टैंड", "lat": 13.6554, "lng": 79.4005, "city": "Tirupati",
        "depot": "Alipiri Depot", "platforms": 16, "is_major_hub": True,
        "amenities": ["Free Electric Bus Shuttle", "Wheelchair Ramp", "Pilgrim Luggage Center"]
    },
    {
        "id": "ATP-01", "name": "Anantapur RTC Bus Station", "name_te": "అనంతపురం ఆర్టీసీ బస్సు స్టేషన్",
        "name_hi": "अनंतपुर बस स्टेशन", "lat": 14.6819, "lng": 77.6006, "city": "Anantapur",
        "depot": "Anantapur Depot", "platforms": 24, "is_major_hub": True,
        "amenities": ["Waiting Hall", "RO Water", "Restroom"]
    },
    {
        "id": "CTR-01", "name": "Chittoor Bus Stand", "name_te": "చిత్తూరు ఆర్టీసీ బస్సు స్టేషన్",
        "name_hi": "चित्तूर बस स्टैंड", "lat": 13.2172, "lng": 79.1003, "city": "Chittoor",
        "depot": "Chittoor Depot", "platforms": 20, "is_major_hub": False,
        "amenities": ["Waiting Shelter", "RO Water", "Ticket Counter"]
    },
    {
        "id": "MTM-01", "name": "Machilipatnam Bus Stand", "name_te": "మచిలీపట్నం బస్సు స్టేషన్",
        "name_hi": "मचिलीपट्टनम बस स्टैंड", "lat": 16.1875, "lng": 81.1389, "city": "Machilipatnam",
        "depot": "Machilipatnam Depot", "platforms": 18, "is_major_hub": False,
        "amenities": ["Waiting Hall", "RO Water", "Restroom"]
    },
]

SAMPLE_ROUTES = [
    {
        "id": "R001", "name": "Vijayawada – Visakhapatnam Express", "service_number": "VJAVSZ-EXP",
        "origin": "VJA-01", "destination": "VSK-01", "distance_km": 347, "duration_mins": 360, "fare_inr": 290,
        "bus_type": "express", "frequency": "Every 30 mins",
        "schedules": ["06:00 AM", "07:30 AM", "09:00 AM", "11:30 AM", "02:00 PM", "04:30 PM", "06:00 PM", "08:30 PM", "10:30 PM"],
        "amenities": ["Pushback Seats", "Mobile Charging", "GPS Live Tracked"]
    },
    {
        "id": "R002", "name": "Vijayawada – Guntur Ordinary", "service_number": "VJA-GNT-ORD",
        "origin": "VJA-01", "destination": "GNT-01", "distance_km": 32, "duration_mins": 60, "fare_inr": 55.72,
        "fare_min_inr": 50.0, "fare_max_inr": 55.72, "fare_source": "USER-PROVIDED RANGE — not verified with APSRTC",
        "bus_type": "ordinary", "frequency": "Every 15 mins",
        "schedules": ["05:30 AM", "06:00 AM", "06:30 AM", "07:00 AM", "07:30 AM", "08:00 AM", "08:30 AM", "09:00 AM", "09:30 AM", "10:00 AM", "11:00 AM", "12:00 PM", "01:00 PM", "02:00 PM", "03:00 PM", "04:00 PM", "05:00 PM", "06:00 PM", "07:00 PM", "08:00 PM", "09:00 PM", "10:00 PM"],
        "amenities": ["Concession Valid", "Student Pass Accepted", "Frequent Service"]
    },
    {
        "id": "R003", "name": "Vijayawada – Tirupati Super Express", "service_number": "VJA-TIPU-SE",
        "origin": "VJA-01", "destination": "TIPU-01", "distance_km": 375, "duration_mins": 420, "fare_inr": 350,
        "bus_type": "super_express", "frequency": "Hourly",
        "schedules": ["05:00 AM", "07:00 AM", "09:00 AM", "11:00 AM", "01:00 PM", "03:00 PM", "05:00 PM", "07:00 PM", "09:00 PM", "11:00 PM"],
        "amenities": ["Pushback Seats", "Charging Ports", "GPS Tracking"]
    },
    {
        "id": "R004", "name": "Visakhapatnam – Nellore Express", "service_number": "VSK-NLR-EXP",
        "origin": "VSK-01", "destination": "NLR-01", "distance_km": 380, "duration_mins": 390, "fare_inr": 300,
        "bus_type": "express", "frequency": "Every 2 hours",
        "schedules": ["06:30 AM", "09:30 AM", "12:30 PM", "03:30 PM", "06:30 PM", "09:30 PM"],
        "amenities": ["Pushback Seats", "Mobile Charging"]
    },
    {
        "id": "R005", "name": "Vijayawada Local – City Route 5", "service_number": "VJA-CITY-5",
        "origin": "VJA-02", "destination": "VJA-05", "distance_km": 8, "duration_mins": 25, "fare_inr": 12,
        "bus_type": "ordinary", "frequency": "Every 10 mins",
        "schedules": ["06:00 AM - 10:00 PM (Continuous every 10 min)"],
        "amenities": ["Low Floor Ramp", "Student Pass Accepted"]
    },
    {
        "id": "R006", "name": "Vijayawada – Eluru Ordinary", "service_number": "VJA-ELR-ORD",
        "origin": "VJA-01", "destination": "ELR-01", "distance_km": 65, "duration_mins": 85, "fare_inr": 60,
        "bus_type": "ordinary", "frequency": "Every 20 mins",
        "schedules": ["06:00 AM", "06:40 AM", "07:20 AM", "08:00 AM", "09:00 AM", "10:30 AM", "12:00 PM", "02:00 PM", "03:30 PM", "05:00 PM", "06:30 PM", "08:00 PM"],
        "amenities": ["Concession Pass Valid"]
    },
    {
        "id": "R007", "name": "Vijayawada – Rajahmundry Express", "service_number": "VJA-RJY-EXP",
        "origin": "VJA-01", "destination": "RJY-01", "distance_km": 162, "duration_mins": 190, "fare_inr": 135,
        "bus_type": "express", "frequency": "Every 30 mins",
        "schedules": ["06:15 AM", "07:15 AM", "08:15 AM", "09:45 AM", "11:15 AM", "01:00 PM", "02:30 PM", "04:00 PM", "05:30 PM", "07:00 PM", "08:45 PM"],
        "amenities": ["Pushback Seats", "GPS Live Tracked"]
    },
    {
        "id": "R008", "name": "Vijayawada – Kakinada Express", "service_number": "VJA-KAK-EXP",
        "origin": "VJA-01", "destination": "KAK-01", "distance_km": 217, "duration_mins": 250, "fare_inr": 180,
        "bus_type": "express", "frequency": "Every 45 mins",
        "schedules": ["06:00 AM", "07:30 AM", "09:15 AM", "11:00 AM", "01:30 PM", "03:15 PM", "05:00 PM", "07:30 PM", "09:30 PM"],
        "amenities": ["Pushback Seats", "Mobile Charging"]
    },
    {
        "id": "R009", "name": "Vijayawada – Ongole Express", "service_number": "VJA-ONG-EXP",
        "origin": "VJA-01", "destination": "ONG-01", "distance_km": 112, "duration_mins": 140, "fare_inr": 95,
        "bus_type": "express", "frequency": "Every 30 mins",
        "schedules": ["06:00 AM", "07:00 AM", "08:00 AM", "09:30 AM", "11:00 AM", "01:00 PM", "03:00 PM", "05:00 PM", "07:00 PM", "09:00 PM"],
        "amenities": ["Pushback Seats", "GPS Tracked"]
    },
    {
        "id": "R010", "name": "Guntur – Ongole Ordinary", "service_number": "GNT-ONG-ORD",
        "origin": "GNT-01", "destination": "ONG-01", "distance_km": 118, "duration_mins": 155, "fare_inr": 100,
        "bus_type": "ordinary", "frequency": "Hourly",
        "schedules": ["06:30 AM", "08:00 AM", "09:30 AM", "11:30 AM", "01:30 PM", "03:30 PM", "05:30 PM", "07:30 PM"],
        "amenities": ["Concession Pass Valid"]
    },
    {
        "id": "R011", "name": "Kurnool – Kadapa Ordinary", "service_number": "KNL-KDP-ORD",
        "origin": "KNL-01", "destination": "KDP-01", "distance_km": 194, "duration_mins": 240, "fare_inr": 160,
        "bus_type": "ordinary", "frequency": "Every 45 mins",
        "schedules": ["06:00 AM", "07:30 AM", "09:00 AM", "11:00 AM", "01:00 PM", "03:00 PM", "05:00 PM", "07:00 PM"],
        "amenities": ["Concession Pass Valid"]
    },
    {
        "id": "R012", "name": "Tirupati – Nellore Express", "service_number": "TIPU-NLR-EXP",
        "origin": "TIPU-01", "destination": "NLR-01", "distance_km": 130, "duration_mins": 180, "fare_inr": 115,
        "bus_type": "express", "frequency": "Every 30 mins",
        "schedules": ["05:30 AM", "07:00 AM", "08:30 AM", "10:00 AM", "12:00 PM", "02:00 PM", "04:00 PM", "06:00 PM", "08:00 PM", "10:00 PM"],
        "amenities": ["Pushback Seats", "Mobile Charging"]
    },
    {
        "id": "R013", "name": "Vijayawada – Guntur Non-Stop Express", "service_number": "VJA-GNT-NONSTOP",
        "origin": "VJA-01", "destination": "GNT-01", "distance_km": 32, "duration_mins": 40, "fare_inr": 65,
        "bus_type": "express", "frequency": "Every 15 mins",
        "schedules": ["06:00 AM - 11:00 PM (Departs every 15 mins from Platform 12)"],
        "amenities": ["Direct Highway Route", "AC Low-floor Options Available", "GPS Tracked"]
    },
    {
        "id": "R014", "name": "Vijayawada – Visakhapatnam Amaravathi AC Multi-Axle", "service_number": "VJA-VSK-AMAR",
        "origin": "VJA-01", "destination": "VSK-01", "distance_km": 347, "duration_mins": 310, "fare_inr": 780,
        "bus_type": "amaravathi_ac", "frequency": "Every 2 hours",
        "schedules": ["07:00 AM", "10:00 AM", "02:00 PM", "06:00 PM", "10:00 PM", "11:30 PM"],
        "amenities": ["Air Conditioned", "Semi-Sleeper Leather Seats", "High-Speed WiFi", "Water Bottle & Blanket", "Live GPS Tracking"]
    },
    {
        "id": "R015", "name": "Vijayawada – Tirupati Garuda Plus AC", "service_number": "VJA-TIPU-GARUDA",
        "origin": "VJA-01", "destination": "TIPU-01", "distance_km": 375, "duration_mins": 380, "fare_inr": 720,
        "bus_type": "garuda_ac", "frequency": "Every 3 hours",
        "schedules": ["08:00 AM", "01:00 PM", "05:30 PM", "09:30 PM", "11:00 PM"],
        "amenities": ["Air Conditioned", "Individual Charging", "Water Bottle", "Emergency SOS Button"]
    },
    {
        "id": "R016", "name": "Visakhapatnam – Rajahmundry Ultra Deluxe", "service_number": "VSK-RJY-UD",
        "origin": "VSK-01", "destination": "RJY-01", "distance_km": 185, "duration_mins": 200, "fare_inr": 210,
        "bus_type": "ultra_deluxe", "frequency": "Hourly",
        "schedules": ["06:00 AM", "07:30 AM", "09:00 AM", "11:00 AM", "01:00 PM", "03:00 PM", "05:00 PM", "07:00 PM", "09:00 PM"],
        "amenities": ["Pushback 2+2 Seats", "Mobile Charging", "GPS Tracking"]
    },
    {
        "id": "R017", "name": "Vijayawada – Machilipatnam Palle Velugu", "service_number": "VJA-MTM-PV",
        "origin": "VJA-01", "destination": "MTM-01", "distance_km": 68, "duration_mins": 95, "fare_inr": 48,
        "bus_type": "palle_velugu", "frequency": "Every 20 mins",
        "schedules": ["05:30 AM - 09:30 PM (Continuous every 20 min)"],
        "amenities": ["Lowest Fare", "Rural Concessions", "Free Travel for School Girls"]
    },
    {
        "id": "R018", "name": "Tirupati – Kadapa Super Luxury", "service_number": "TIPU-KDP-SL",
        "origin": "TIPU-01", "destination": "KDP-01", "distance_km": 140, "duration_mins": 160, "fare_inr": 165,
        "bus_type": "super_luxury", "frequency": "Every 45 mins",
        "schedules": ["06:00 AM", "07:30 AM", "09:15 AM", "11:30 AM", "02:00 PM", "04:15 PM", "06:30 PM", "08:45 PM"],
        "amenities": ["Pushback Seats", "Charging Ports", "GPS Tracked"]
    },
]

# ── Live GPS Bus Tracking Fleet Database (Simulated) ─────────────────────────

LIVE_BUS_DATABASE = [
    {
        "vehicle_id": "AP29-Z-4421",
        "registration_no": "AP 29 Z 4421",
        "service_number": "VJAVSZ-EXP",
        "route_id": "R001",
        "route_name": "Vijayawada – Visakhapatnam Express",
        "bus_type": "Express (Pushback)",
        "driver_name": "K. Venkata Rao",
        "driver_phone": "+91 94401 22831",
        "depot": "Vijayawada Central",
        "origin": "Vijayawada Bus Stand (Pandit Nehru)",
        "destination": "Visakhapatnam Central Bus Station",
        "total_seats": 45,
        "occupied_seats": 36,
        "speed_kmh": 62.4,
        "heading_deg": 52.0,
        "delay_mins": 0,
        "is_delayed": False,
        "last_stop": "Eluru Bypass",
        "next_stop": "Rajahmundry Morampudi",
        "eta_next_stop_mins": 18,
        "path": [
            [16.5062, 80.6480],
            [16.6500, 81.0200],
            [16.7107, 81.0952],
            [16.9500, 81.7800],
            [17.0005, 81.8040],
            [17.3000, 82.1900],
            [17.6868, 83.2185]
        ]
    },
    {
        "vehicle_id": "AP16-Z-8812",
        "registration_no": "AP 16 Z 8812",
        "service_number": "VJA-GNT-NONSTOP",
        "route_id": "R013",
        "route_name": "Vijayawada – Guntur Non-Stop",
        "bus_type": "Metro Express",
        "driver_name": "P. Srinivasa Murthy",
        "driver_phone": "+91 94401 33412",
        "depot": "Guntur-1",
        "origin": "Vijayawada Bus Stand (Pandit Nehru)",
        "destination": "Guntur Bus Stand (NTR Bus Station)",
        "total_seats": 48,
        "occupied_seats": 42,
        "speed_kmh": 54.0,
        "heading_deg": 220.0,
        "delay_mins": 0,
        "is_delayed": False,
        "last_stop": "Mangalagiri Bypass",
        "next_stop": "Guntur Bus Stand (NTR Bus Station)",
        "eta_next_stop_mins": 8,
        "path": [
            [16.5062, 80.6480],
            [16.4800, 80.6000],
            [16.4357, 80.5684],
            [16.3700, 80.5000],
            [16.3008, 80.4428]
        ]
    },
    {
        "vehicle_id": "AP39-Z-1004",
        "registration_no": "AP 39 Z 1004",
        "service_number": "VJA-VSK-AMAR",
        "route_id": "R014",
        "route_name": "Vijayawada – Visakhapatnam Amaravathi AC",
        "bus_type": "Amaravathi Multi-Axle AC",
        "driver_name": "M. Ramakrishna",
        "driver_phone": "+91 94401 77490",
        "depot": "Vijayawada Central",
        "origin": "Vijayawada Bus Stand (Pandit Nehru)",
        "destination": "Visakhapatnam Central Bus Station",
        "total_seats": 49,
        "occupied_seats": 44,
        "speed_kmh": 78.5,
        "heading_deg": 48.0,
        "delay_mins": 4,
        "is_delayed": False,
        "last_stop": "Tadepalligudem",
        "next_stop": "Rajahmundry RTC Bus Station",
        "eta_next_stop_mins": 25,
        "path": [
            [16.5062, 80.6480],
            [16.8100, 81.5200],
            [17.0005, 81.8040],
            [17.3500, 82.5500],
            [17.6868, 83.2185]
        ]
    },
    {
        "vehicle_id": "AP26-Z-3920",
        "registration_no": "AP 26 Z 3920",
        "service_number": "VJA-TIPU-SE",
        "route_id": "R003",
        "route_name": "Vijayawada – Tirupati Super Express",
        "bus_type": "Super Express",
        "driver_name": "T. Subba Rao",
        "driver_phone": "+91 94401 55662",
        "depot": "Tirupati Central",
        "origin": "Vijayawada Bus Stand (Pandit Nehru)",
        "destination": "Tirupati Bus Stand (Central)",
        "total_seats": 45,
        "occupied_seats": 39,
        "speed_kmh": 66.0,
        "heading_deg": 195.0,
        "delay_mins": 5,
        "is_delayed": True,
        "last_stop": "Ongole Bus Station",
        "next_stop": "Nellore Bus Stand",
        "eta_next_stop_mins": 35,
        "path": [
            [16.5062, 80.6480],
            [16.3008, 80.4428],
            [15.5057, 80.0499],
            [14.4426, 79.9865],
            [13.6288, 79.4192]
        ]
    },
    {
        "vehicle_id": "AP04-Z-5114",
        "registration_no": "AP 04 Z 5114",
        "service_number": "TIPU-KDP-SL",
        "route_id": "R018",
        "route_name": "Tirupati – Kadapa Super Luxury",
        "bus_type": "Super Luxury 2+2",
        "driver_name": "C. Mohan Reddy",
        "driver_phone": "+91 94401 99120",
        "depot": "Kadapa Depot",
        "origin": "Tirupati Bus Stand (Central)",
        "destination": "Kadapa RTC Bus Station",
        "total_seats": 38,
        "occupied_seats": 28,
        "speed_kmh": 58.2,
        "heading_deg": 330.0,
        "delay_mins": 0,
        "is_delayed": False,
        "last_stop": "Rajampet",
        "next_stop": "Kadapa RTC Bus Station",
        "eta_next_stop_mins": 19,
        "path": [
            [13.6288, 79.4192],
            [14.1900, 79.1600],
            [14.4673, 78.8242]
        ]
    },
    {
        "vehicle_id": "AP07-Z-7723",
        "registration_no": "AP 07 Z 7723",
        "service_number": "VJA-MTM-PV",
        "route_id": "R017",
        "route_name": "Vijayawada – Machilipatnam Palle Velugu",
        "bus_type": "Palle Velugu (Ordinary)",
        "driver_name": "B. Anjaneyulu",
        "driver_phone": "+91 94401 11452",
        "depot": "Machilipatnam Depot",
        "origin": "Vijayawada Bus Stand (Pandit Nehru)",
        "destination": "Machilipatnam Bus Stand",
        "total_seats": 52,
        "occupied_seats": 48,
        "speed_kmh": 46.0,
        "heading_deg": 115.0,
        "delay_mins": 0,
        "is_delayed": False,
        "last_stop": "Pamarru",
        "next_stop": "Machilipatnam Bus Stand",
        "eta_next_stop_mins": 12,
        "path": [
            [16.5062, 80.6480],
            [16.3300, 80.9600],
            [16.1875, 81.1389]
        ]
    }
]


def get_live_bus_positions() -> list[dict]:
    """Calculate realistic dynamic positions for fleet vehicles based on time."""
    now = datetime.now(timezone.utc)
    seconds_in_cycle = 600  # 10 minute repeat loop
    cycle_progress = ((now.minute * 60 + now.second) % seconds_in_cycle) / float(seconds_in_cycle)

    results = []
    for bus in LIVE_BUS_DATABASE:
        waypoints = bus["path"]
        total_segments = len(waypoints) - 1
        if total_segments <= 0:
            continue

        raw_pos = cycle_progress * total_segments
        seg_idx = int(raw_pos)
        if seg_idx >= total_segments:
            seg_idx = total_segments - 1
        seg_pct = raw_pos - seg_idx

        p1 = waypoints[seg_idx]
        p2 = waypoints[seg_idx + 1]

        cur_lat = p1[0] + (p2[0] - p1[0]) * seg_pct
        cur_lng = p1[1] + (p2[1] - p1[1]) * seg_pct

        dlat = p2[0] - p1[0]
        dlng = p2[1] - p1[1]
        heading = (math.degrees(math.atan2(dlng, dlat)) + 360) % 360

        results.append({
            **bus,
            "latitude": round(cur_lat, 4),
            "longitude": round(cur_lng, 4),
            "heading_deg": round(heading, 1),
            "recorded_at": now.isoformat(),
            "tracking_state": "LIVE_GPS_TRACKED",
            "is_live_simulated": True,
        })
    return results


def haversine(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    """Calculate great-circle distance in meters."""
    R = 6371000
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlam = math.radians(lng2 - lng1)
    a = math.sin(dphi / 2) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(dlam / 2) ** 2
    return 2 * R * math.atan2(math.sqrt(a), math.sqrt(1 - a))


# ── Tool Executors ──────────────────────────────────────────────────────────

async def execute_tool(name: str, args: dict) -> ToolExecutionResult:
    """Route a tool call to its executor."""
    session_id = args.pop("_session_id", "unknown")
    context = args.pop("_context", {})

    executors = {
        "get_passenger_location": _tool_get_passenger_location,
        "find_nearby_stops": _tool_find_nearby_stops,
        "search_routes": _tool_search_routes,
        "get_authorised_bus_status": _tool_get_bus_status,
        "open_official_tracking": _tool_open_official_tracking,
        "calculate_journey_options": _tool_calculate_journey,
        "check_personal_travel_budget": _tool_check_budget,
        "search_accessibility_guidance": _tool_search_accessibility,
        "create_journey_reminder": _tool_create_reminder,
        "get_integration_status": _tool_get_integration_status,
    }

    executor = executors.get(name)
    if not executor:
        return ToolExecutionResult(
            data=None, summary=f"Unknown tool: {name}",
            data_source="none", error=f"Unknown tool: {name}"
        )

    try:
        return await executor(args, session_id, context)
    except Exception as e:
        logger.error(f"Tool {name} failed: {e}")
        return ToolExecutionResult(
            data=None, summary=f"Tool error: {str(e)}",
            data_source="none", error=str(e)
        )


async def _tool_get_passenger_location(args: dict, session_id: str, context: dict) -> ToolExecutionResult:
    loc = context.get("passenger_location")
    if loc and loc.get("lat") and loc.get("lng"):
        return ToolExecutionResult(
            data={"latitude": loc["lat"], "longitude": loc["lng"], "accuracy_m": loc.get("accuracy", 50)},
            summary=f"Passenger location: {loc['lat']:.4f}, {loc['lng']:.4f}",
            data_source="Browser Geolocation API (user-provided)",
        )
    return ToolExecutionResult(
        data=None,
        summary="Location not available. Ask passenger to enable location or enter manually.",
        data_source="none",
        error="No location shared"
    )


async def _tool_find_nearby_stops(args: dict, session_id: str, context: dict) -> ToolExecutionResult:
    lat = float(args.get("latitude", 0))
    lng = float(args.get("longitude", 0))
    radius = float(args.get("radius_meters", 1000))
    max_results = int(args.get("max_results", 5))

    nearby = []
    for stop in SAMPLE_STOPS:
        dist = haversine(lat, lng, stop["lat"], stop["lng"])
        if dist <= radius:
            nearby.append({**stop, "distance_m": round(dist), "walk_mins": round(dist / 80)})

    nearby.sort(key=lambda x: x["distance_m"])
    nearby = nearby[:max_results]

    return ToolExecutionResult(
        data={"stops": nearby, "total_found": len(nearby), "is_sample_data": True},
        summary=f"Found {len(nearby)} stops within {radius}m (sample data)",
        data_source="⚠️ SAMPLE DATA — not official APSRTC stop registry",
    )


async def _tool_search_routes(args: dict, session_id: str, context: dict) -> ToolExecutionResult:
    origin = args.get("origin", "").lower()
    destination = args.get("destination", "").lower()

    matched = []
    for route in SAMPLE_ROUTES:
        origin_stop = next((s for s in SAMPLE_STOPS if s["id"] == route["origin"]), {})
        dest_stop = next((s for s in SAMPLE_STOPS if s["id"] == route["destination"]), {})
        origin_name = origin_stop.get("name", "").lower()
        dest_name = dest_stop.get("name", "").lower()
        city_o = origin_stop.get("city", "").lower()
        city_d = dest_stop.get("city", "").lower()

        if (origin in origin_name or origin in city_o) and (destination in dest_name or destination in city_d):
            matched.append({
                **route,
                "origin_stop": origin_stop,
                "destination_stop": dest_stop,
                "is_sample_data": True,
            })

    return ToolExecutionResult(
        data={"routes": matched, "total": len(matched), "is_sample_data": True},
        summary=f"Found {len(matched)} routes from '{origin}' to '{destination}' (sample data)",
        data_source="⚠️ SAMPLE DATA — not official APSRTC timetable",
    )


async def _tool_get_bus_status(args: dict, session_id: str, context: dict) -> ToolExecutionResult:
    service_id = args.get("service_id", "R001")
    live_buses = get_live_bus_positions()
    matched_bus = next((b for b in live_buses if b["service_number"].lower() == service_id.lower() or b["route_id"].lower() == service_id.lower() or b["vehicle_id"].lower() == service_id.lower()), None)

    now = datetime.now(timezone.utc)
    if matched_bus:
        lat = matched_bus["latitude"]
        lng = matched_bus["longitude"]
        speed = matched_bus["speed_kmh"]
        heading = matched_bus["heading_deg"]
        v_id = matched_bus["registration_no"]
        return ToolExecutionResult(
            data={
                "tracking_state": "SIMULATED_DEMO",
                "vehicle_id": v_id,
                "service_id": service_id,
                "route_name": matched_bus["route_name"],
                "bus_type": matched_bus["bus_type"],
                "latitude": lat,
                "longitude": lng,
                "speed_kmh": speed,
                "heading_deg": heading,
                "next_stop": matched_bus.get("next_stop"),
                "eta_next_stop_mins": matched_bus.get("eta_next_stop_mins"),
                "occupied_seats": matched_bus.get("occupied_seats"),
                "total_seats": matched_bus.get("total_seats"),
                "recorded_at": now.isoformat(),
                "is_demo": True,
                "warning": "THIS IS SIMULATED DEMO DATA. Not a real APSRTC bus position.",
            },
            summary=f"[SIMULATED DEMO] Bus {v_id} ({matched_bus['bus_type']}) near {matched_bus.get('next_stop', 'destination')} at {speed} km/h",
            data_source="🎭 SIMULATED DEMO — Official APSRTC API not available",
        )

    # Deterministic fallback position based on time
    progress = (now.minute % 60) / 60.0
    lat = 16.5062 + (17.6868 - 16.5062) * progress
    lng = 80.6480 + (83.2185 - 80.6480) * progress

    return ToolExecutionResult(
        data={
            "tracking_state": "SIMULATED_DEMO",
            "vehicle_id": f"DEMO-{service_id}",
            "service_id": service_id,
            "latitude": round(lat, 4),
            "longitude": round(lng, 4),
            "speed_kmh": 65,
            "heading_deg": 45,
            "recorded_at": now.isoformat(),
            "is_demo": True,
            "warning": "THIS IS SIMULATED DEMO DATA. Not a real APSRTC bus position.",
        },
        summary=f"[SIMULATED DEMO] Bus {service_id} at ({lat:.4f}, {lng:.4f}) — not a real position",
        data_source="🎭 SIMULATED DEMO — Official APSRTC API not available",
    )


async def _tool_open_official_tracking(args: dict, session_id: str, context: dict) -> ToolExecutionResult:
    url = "https://apsrtclivetrack.com/#/"
    return ToolExecutionResult(
        data={
            "tracking_state": "OFFICIAL_HANDOFF",
            "url": url,
            "label": "APSRTC Official Live Track",
            "action": "open_in_new_tab",
            "message": "Opening official APSRTC tracking. You'll leave APSRTC Smart Yatra Assistant temporarily.",
        },
        summary=f"Official APSRTC tracking URL: {url}",
        data_source="Official APSRTC website (https://www.apsrtc.ap.gov.in)",
    )


async def _tool_calculate_journey(args: dict, session_id: str, context: dict) -> ToolExecutionResult:
    lat1 = float(args["origin_lat"])
    lng1 = float(args["origin_lng"])
    lat2 = float(args["dest_lat"])
    lng2 = float(args["dest_lng"])
    bus_type = args.get("bus_type", "ordinary")

    straight_km = haversine(lat1, lng1, lat2, lng2) / 1000
    road_km = straight_km * 1.3  # Road factor estimate

    # Fare per km by type
    fare_rates = {"ordinary": 0.60, "express": 0.85, "ac": 2.00, "super_express": 1.10}
    rate = fare_rates.get(bus_type, 0.60)
    fare_estimate = round(road_km * rate, 2)
    duration_mins = round((road_km / 50) * 60)  # Assume 50 km/h avg

    return ToolExecutionResult(
        data={
            "straight_line_km": round(straight_km, 2),
            "estimated_road_km": round(road_km, 2),
            "estimated_duration_mins": duration_mins,
            "fare_estimate_inr": fare_estimate,
            "bus_type": bus_type,
            "fare_rate_per_km": rate,
            "confidence": "low",
            "note": "Fare is approximate. Verify with official APSRTC booking.",
        },
        summary=f"Estimated {road_km:.1f} km, ~{duration_mins} mins, fare ~₹{fare_estimate}",
        data_source="Deterministic calculation (not official APSRTC fare)",
    )


async def _tool_check_budget(args: dict, session_id: str, context: dict) -> ToolExecutionResult:
    budget = context.get("budget", {})
    total_budget = float(budget.get("total", 500))
    spent = float(budget.get("spent", 0))
    estimated_fare = float(args.get("estimated_fare", 0))
    remaining = total_budget - spent

    return ToolExecutionResult(
        data={
            "total_budget_inr": total_budget,
            "spent_inr": spent,
            "remaining_inr": remaining,
            "estimated_fare_inr": estimated_fare,
            "can_afford": remaining >= estimated_fare,
            "warning": remaining < estimated_fare,
        },
        summary=f"Budget: ₹{total_budget}, Spent: ₹{spent}, Remaining: ₹{remaining}",
        data_source="Personal budget (user-entered data)",
    )


async def _tool_search_accessibility(args: dict, session_id: str, context: dict) -> ToolExecutionResult:
    query = args.get("query", "").lower()
    lang = args.get("language", "en")

    # Built-in accessibility knowledge base
    guidance_db = [
        {
            "topic": "wheelchair",
            "content": "APSRTC operates low-floor buses on select urban routes in Vijayawada and Visakhapatnam. Ask at the bus stand about wheelchair-accessible services. Arrive 10 minutes early to request boarding assistance.",
            "content_te": "APSRTC విజయవాడ మరియు విశాఖపట్నంలో ఎంపిక చేసిన మార్గాల్లో లో-ఫ్లోర్ బస్సులు నిర్వహిస్తుంది.",
        },
        {
            "topic": "walking distance",
            "content": "You can set your maximum comfortable walking distance in Accessibility Settings. The app will filter stops within your range. The default is 500 meters.",
            "content_te": "మీరు యాక్సెసిబిలిటీ సెట్టింగ్‌లలో మీ గరిష్ట నడక దూరాన్ని సెట్ చేయవచ్చు.",
        },
        {
            "topic": "senior citizen",
            "content": "Senior citizens (60+) are eligible for concession fares on APSRTC services. Carry a valid ID proof. Priority seating is available at the front of the bus.",
            "content_te": "వరిష్ఠ పౌరులు (60+) రాయితీ ధరలకు అర్హులు.",
        },
        {
            "topic": "visual impairment",
            "content": "The app's AI assistant can read out journey information. Use the voice input feature to ask questions. All key information is available as text.",
        },
        {
            "topic": "hearing impairment",
            "content": "All app features are fully accessible via text. Journey updates are shown visually. Set reminders to get visible in-app alerts.",
        },
    ]

    results = []
    for item in guidance_db:
        if any(kw in query for kw in item["topic"].split()):
            content = item.get(f"content_{lang}", item["content"]) if lang != "en" else item["content"]
            results.append({"topic": item["topic"], "guidance": content})

    if not results:
        results = [{"topic": "general", "guidance": guidance_db[1]["content"]}]

    return ToolExecutionResult(
        data={"results": results, "query": query},
        summary=f"Found {len(results)} accessibility guidance items for '{query}'",
        data_source="APSRTC Smart Yatra Assistant accessibility knowledge base",
    )


async def _tool_create_reminder(args: dict, session_id: str, context: dict) -> ToolExecutionResult:
    from app.api.v1.reminders import create_reminder_record

    title = args.get("title", "Journey Reminder")
    body = args.get("body", "")
    remind_at = args.get("remind_at_iso", datetime.now(timezone.utc).isoformat())
    reminder_type = args.get("reminder_type", "departure")
    reminder = create_reminder_record(session_id, title, body, remind_at, reminder_type)

    return ToolExecutionResult(
        data={**reminder, "status": "created", "note": "Reminder saved. It is visible on the Reminders page."},
        summary=f"Reminder '{title}' created for {remind_at}",
        data_source="APSRTC Smart Yatra Assistant reminder system",
    )


async def _tool_get_integration_status(args: dict, session_id: str, context: dict) -> ToolExecutionResult:
    from app.config import get_settings
    settings = get_settings()

    return ToolExecutionResult(
        data={
            "ai_assistant": {
                "available": settings.ai_available,
                "provider": "Google Gemini" if settings.ai_available else "Fallback mode",
                "model": settings.gemini_model if settings.ai_available else None,
            },
            "apsrtc_live_tracking": {
                "available": False,
                "status": "OFFICIAL_HANDOFF",
                "note": "No public APSRTC API. Users can open https://apsrtclivetrack.com/#/ directly.",
                "official_url": "https://apsrtclivetrack.com/#/",
            },
            "route_data": {
                "available": True,
                "status": "SAMPLE_DATA",
                "note": f"{len(SAMPLE_ROUTES)} sample routes, {len(SAMPLE_STOPS)} sample stops (not official APSRTC timetable)",
                "routes_count": len(SAMPLE_ROUTES),
                "stops_count": len(SAMPLE_STOPS),
            },
            "demo_mode": {
                "available": True,
                "provider": settings.transit_provider,
                "simulated_vehicles": 1,
            },
        },
        summary=f"Integration status: AI {'available' if settings.ai_available else 'fallback'}, APSRTC hand-off only, {len(SAMPLE_ROUTES)} sample routes",
        data_source="APSRTC Smart Yatra Assistant system configuration",
    )

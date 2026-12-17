import axios from 'axios';

const api = axios.create({
    baseURL: '/api/v1',
    timeout: 30000,
    headers: { 'Content-Type': 'application/json' },
});

// Types
export interface ChatRequest {
    message: string;
    history: { role: string; content: string }[];
    session_id: string;
    language: string;
    context: Record<string, unknown>;
}

export interface ToolStep {
    tool: string;
    args: Record<string, unknown>;
    status: 'running' | 'success' | 'error';
    result_summary: string | null;
    data_source: string | null;
    timestamp: string;
}

export interface ChatResponse {
    response: string;
    tool_steps: ToolStep[];
    language: string;
    elapsed_s: number;
    ai_provider: string;
    fallback_reason?: string;
}

export interface Stop {
    id: string;
    name: string;
    name_te?: string;
    name_hi?: string;
    lat: number;
    lng: number;
    city: string;
    depot?: string;
    platforms?: number;
    is_major_hub?: boolean;
    amenities?: string[];
    distance_m?: number;
    walk_mins?: number;
    is_sample_data?: boolean;
}

export interface Route {
    id: string;
    name: string;
    service_number: string;
    distance_km: number;
    duration_mins: number;
    fare_inr: number;
    fare_min_inr?: number;
    fare_max_inr?: number;
    bus_type: string;
    frequency?: string;
    schedules?: string[];
    amenities?: string[];
    origin_stop?: Stop;
    destination_stop?: Stop;
}

export interface JourneyOption extends Route {
    boarding_stop: Stop;
    alighting_stop: Stop;
    within_budget: boolean;
    walk_to_boarding_m?: number;
    walk_to_boarding_mins?: number;
    within_walk_limit?: boolean;
    tracking_available?: boolean;
    official_tracking_url: string;
    data_source: string;
}

export interface NearbyStopsResult {
    stops: Stop[];
    total: number;
    radius_m?: number;
    data_source?: string;
    is_sample_data?: boolean;
    warning?: string;
}

export interface LiveVehicle {
    vehicle_id: string;
    registration_no: string;
    service_number: string;
    route_id: string;
    route_name: string;
    bus_type: string;
    driver_name: string;
    driver_phone: string;
    depot: string;
    origin: string;
    destination: string;
    total_seats: number;
    occupied_seats: number;
    speed_kmh: number;
    heading_deg: number;
    delay_mins: number;
    is_delayed: boolean;
    last_stop?: string;
    next_stop?: string;
    eta_next_stop_mins?: number;
    latitude: number;
    longitude: number;
    recorded_at: string;
    tracking_state: string;
}

export interface SafetyTrip {
    id: string;
    session_id: string;
    passenger_name: string;
    emergency_contact_name: string;
    emergency_contact_phone: string;
    emergency_contact_email?: string;
    origin: string;
    destination: string;
    bus_service_number?: string;
    departure_time: string;
    expected_arrival_time: string;
    grace_period_mins: number;
    status: 'IN_TRANSIT' | 'CHECK_IN_PENDING' | 'SAFELY_ARRIVED' | 'EMERGENCY_DISPATCHED';
    last_known_lat?: number;
    last_known_lng?: number;
    created_at: string;
    checked_in_at?: string;
    alert_dispatched_at?: string;
    alert_message?: string;
}

export interface SafetyTripCreate {
    session_id?: string;
    passenger_name: string;
    emergency_contact_name: string;
    emergency_contact_phone: string;
    emergency_contact_email?: string;
    origin: string;
    destination: string;
    bus_service_number?: string;
    departure_time?: string;
    expected_arrival_time: string;
    grace_period_mins?: number;
    current_lat?: number;
    current_lng?: number;
}

// API calls
export const chatWithAssistant = (body: ChatRequest) =>
    api.post<ChatResponse>('/assistant/chat', body).then(r => r.data);

export const findNearbyStops = (lat: number, lng: number, radius = 1000) =>
    api.get<NearbyStopsResult>('/stops/nearby', { params: { lat, lng, radius_m: radius } }).then(r => r.data);

export const searchRoutes = (origin: string, destination: string) =>
    api.get<{ routes: Route[] }>('/routes/search', { params: { origin, destination } }).then(r => r.data);

export const planJourney = (params: {
    origin: string; destination: string;
    origin_lat?: number; origin_lng?: number;
    max_walk_m?: number; budget_inr?: number; language?: string;
}) => api.post<{ options: JourneyOption[]; is_sample_data: boolean }>('/journeys/plan', params).then(r => r.data);

export const getLiveVehicles = () =>
    api.get<{ vehicles: LiveVehicle[]; total: number; tracking_state: string }>('/transit/vehicles').then(r => r.data);

export const getVehicleStatus = (serviceId: string) =>
    api.get(`/transit/vehicles/${serviceId}`).then(r => r.data);

export const getTrackingDestination = (serviceId?: string) =>
    api.get('/transit/tracking-destination', serviceId ? { params: { service_id: serviceId } } : {}).then(r => r.data);

export const getIntegrationStatus = () =>
    api.get('/integrations/status').then(r => r.data);

export const getAssistantCapabilities = () =>
    api.get('/assistant/capabilities').then(r => r.data);

export const getExpenses = (sessionId: string) =>
    api.get('/expenses', { params: { session_id: sessionId } }).then(r => r.data);

export const createExpense = (sessionId: string, expense: {
    description: string; amount_inr: number; category?: string; is_estimate?: boolean;
}) => api.post('/expenses', expense, { params: { session_id: sessionId } }).then(r => r.data);

export const deleteExpense = (sessionId: string, id: string) =>
    api.delete(`/expenses/${id}`, { params: { session_id: sessionId } }).then(r => r.data);

export const setBudget = (sessionId: string, totalInr: number) =>
    api.put('/budget', { total_inr: totalInr }, { params: { session_id: sessionId } }).then(r => r.data);

export const getReminders = (sessionId: string) =>
    api.get('/reminders', { params: { session_id: sessionId } }).then(r => r.data);

export const createReminder = (sessionId: string, reminder: {
    title: string; body?: string; remind_at: string; reminder_type?: string;
}) => api.post('/reminders', reminder, { params: { session_id: sessionId } }).then(r => r.data);

export const deleteReminder = (sessionId: string, id: string) =>
    api.delete(`/reminders/${id}`, { params: { session_id: sessionId } }).then(r => r.data);

export const getPreferences = (sessionId: string) =>
    api.get('/preferences', { params: { session_id: sessionId } }).then(r => r.data);

export const updatePreferences = (sessionId: string, prefs: Record<string, unknown>) =>
    api.put('/preferences', prefs, { params: { session_id: sessionId } }).then(r => r.data);

// Safety Alert Dead-man switch API
export const createSafetyTrip = (trip: SafetyTripCreate) =>
    api.post<SafetyTrip>('/safety/trip', trip).then(r => r.data);

export const getSafetyTrips = (sessionId = 'anonymous') =>
    api.get<{ trips: SafetyTrip[]; total: number }>('/safety/trips', { params: { session_id: sessionId } }).then(r => r.data);

export const getSafetyTrip = (tripId: string) =>
    api.get<SafetyTrip>(`/safety/trip/${tripId}`).then(r => r.data);

export const checkInSafetyTrip = (tripId: string) =>
    api.post<{ message: string; trip: SafetyTrip }>(`/safety/trip/${tripId}/check-in`).then(r => r.data);

export const triggerSafetyAlert = (tripId: string) =>
    api.post<{
        status: string;
        emergency_contact: string;
        emergency_phone: string;
        alert_message: string;
        whatsapp_url: string;
        sms_url: string;
        maps_link: string;
        dispatched_at: string;
        trip: SafetyTrip;
    }>(`/safety/trip/${tripId}/trigger-emergency`).then(r => r.data);

export const updateSafetyLocation = (tripId: string, latitude: number, longitude: number) =>
    api.post(`/safety/trip/${tripId}/update-location`, { latitude, longitude }).then(r => r.data);

export const getHealthCheck = () =>
    axios.get<{ status: string; service: string; timestamp: string; disclaimer: string }>('/health').then(r => r.data);

export default api;

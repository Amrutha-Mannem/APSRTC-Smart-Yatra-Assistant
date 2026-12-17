import { useState, useEffect } from 'react';
import {
    ArrowRight,
    FlaskConical,
    RotateCcw,
    ShieldAlert,
    Bus,
    Radio,
    CheckCircle2,
    AlertTriangle,
    Clock,
    MapPin,
    Mic,
    Zap,
    Navigation,
    Activity,
    Phone,
    ExternalLink,
    Volume2,
    RefreshCw
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useAppStore } from '../store';
import { getHealthCheck, getLiveVehicles, LiveVehicle, triggerSafetyAlert, createSafetyTrip } from '../lib/api';

interface DepotStatus {
    id: string;
    name: string;
    city: string;
    platforms: number;
    dailyDepartures: number;
    onTimeRate: string;
    activeFleet: number;
    status: 'OPTIMAL' | 'MODERATE_DELAY' | 'HEAVY_VOLUME';
    weather: string;
    trafficAdvisory: string;
}

const AP_DEPOTS: DepotStatus[] = [
    {
        id: 'pnbs',
        name: 'Pandit Nehru Bus Station (PNBS)',
        city: 'Vijayawada',
        platforms: 78,
        dailyDepartures: 1420,
        onTimeRate: '96.2%',
        activeFleet: 310,
        status: 'OPTIMAL',
        weather: '32°C Clear',
        trafficAdvisory: 'NH-16 & Benz Circle corridors flowing smoothly.'
    },
    {
        id: 'dbs',
        name: 'Dwaraka Bus Station (RTC Complex)',
        city: 'Visakhapatnam',
        platforms: 45,
        dailyDepartures: 890,
        onTimeRate: '94.8%',
        activeFleet: 185,
        status: 'OPTIMAL',
        weather: '30°C Coastal Breeze',
        trafficAdvisory: 'Asilmetta & Maddilapalem normal traffic.'
    },
    {
        id: 'tpt',
        name: 'Tirupati Central Bus Station',
        city: 'Tirupati',
        platforms: 52,
        dailyDepartures: 1150,
        onTimeRate: '97.1%',
        activeFleet: 240,
        status: 'HEAVY_VOLUME',
        weather: '28°C Pleasant',
        trafficAdvisory: 'Alipiri & Tirumala Ghat Road pilgrimage rush; extra shuttle fleet active.'
    },
    {
        id: 'ntr',
        name: 'NTR Bus Station',
        city: 'Guntur',
        platforms: 36,
        dailyDepartures: 640,
        onTimeRate: '95.4%',
        activeFleet: 130,
        status: 'OPTIMAL',
        weather: '33°C Sunny',
        trafficAdvisory: 'Amaravati Highway & Market Centre clear.'
    },
    {
        id: 'knl',
        name: 'Kurnool City Central Bus Stand',
        city: 'Kurnool',
        platforms: 28,
        dailyDepartures: 480,
        onTimeRate: '93.9%',
        activeFleet: 95,
        status: 'OPTIMAL',
        weather: '35°C Warm',
        trafficAdvisory: 'NH-44 Bangalore-Hyderabad highway normal transit.'
    }
];

export default function DemoPage() {
    const navigate = useNavigate();
    const {
        isDemoMode,
        setDemoMode,
        clearChat,
        addChatMessage,
        setVoiceNavActive,
        setActiveSafetyTrip,
        activeSafetyTrip
    } = useAppStore();

    // Backend health state
    const [healthStatus, setHealthStatus] = useState<{ status: string; service: string; timestamp: string } | null>(null);
    const [healthLoading, setHealthLoading] = useState(false);
    const [vehicles, setVehicles] = useState<LiveVehicle[]>([]);
    const [selectedVehicle, setSelectedVehicle] = useState<LiveVehicle | null>(null);

    // Simulated telemetry modifier state
    const [speedMultiplier, setSpeedMultiplier] = useState<number>(1);
    const [simulatedDelayMins, setSimulatedDelayMins] = useState<number>(0);
    const [simulatedIncident, setSimulatedIncident] = useState<string | null>(null);

    // Dead-man switch demo runner
    const [deadmanState, setDeadmanState] = useState<'idle' | 'running' | 'confirm_prompt' | 'escalated'>('idle');
    const [deadmanSeconds, setDeadmanSeconds] = useState<number>(10);
    const [deadmanResult, setDeadmanResult] = useState<{
        whatsapp_url?: string;
        sms_url?: string;
        maps_link?: string;
        emergency_contact?: string;
        emergency_phone?: string;
        alert_message?: string;
    } | null>(null);

    // Fetch initial health & vehicles
    const fetchStatus = async () => {
        setHealthLoading(true);
        try {
            const h = await getHealthCheck();
            setHealthStatus(h);
        } catch {
            setHealthStatus({ status: 'online (fallback)', service: 'APSRTC Smart Yatra Backend', timestamp: new Date().toISOString() });
        }

        try {
            const vData = await getLiveVehicles();
            setVehicles(vData.vehicles || []);
            if (vData.vehicles?.length > 0 && !selectedVehicle) {
                setSelectedVehicle(vData.vehicles[0]);
            }
        } catch {
            // fallback
        } finally {
            setHealthLoading(false);
        }
    };

    useEffect(() => {
        fetchStatus();
    }, []);

    // 10-Second Dead-Man Switch Simulation Runner
    useEffect(() => {
        let timer: NodeJS.Timeout;
        if (deadmanState === 'running') {
            if (deadmanSeconds > 0) {
                timer = setTimeout(() => setDeadmanSeconds(s => s - 1), 1000);
            } else {
                setDeadmanState('confirm_prompt');
            }
        }
        return () => clearTimeout(timer);
    }, [deadmanState, deadmanSeconds]);

    const startDeadmanDemo = async () => {
        setDeadmanState('running');
        setDeadmanSeconds(5); // 5-second countdown to arrival ETA
        setDeadmanResult(null);

        // Create or ensure safety trip in backend
        try {
            const now = new Date();
            const arrival = new Date(now.getTime() + 10 * 1000).toISOString();
            const trip = await createSafetyTrip({
                passenger_name: 'Simulated Traveler (Ravi Kumar)',
                emergency_contact_name: 'Lakshmi Rao (Sister)',
                emergency_contact_phone: '+91 94401 98765',
                bus_service_number: 'AP09Z-1001 (Amaravathi AC)',
                origin: 'Vijayawada PNBS',
                destination: 'Visakhapatnam DBS',
                expected_arrival_time: arrival,
                grace_period_mins: 1, // Demo grace period
                current_lat: 16.5062,
                current_lng: 80.6480,
            });
            setActiveSafetyTrip(trip);
        } catch (e) {
            console.error('Failed to create demo safety trip', e);
        }
    };

    const triggerDemoEscalation = async () => {
        setDeadmanState('escalated');
        try {
            if (activeSafetyTrip?.id) {
                const res = await triggerSafetyAlert(activeSafetyTrip.id);
                setDeadmanResult({
                    whatsapp_url: res.whatsapp_url,
                    sms_url: res.sms_url,
                    maps_link: res.maps_link,
                    emergency_contact: res.emergency_contact,
                    emergency_phone: res.emergency_phone,
                    alert_message: res.alert_message,
                });
            } else {
                // Fallback realistic simulation
                setDeadmanResult({
                    whatsapp_url: 'https://wa.me/919440198765?text=EMERGENCY%20SOS',
                    sms_url: 'sms:+919440198765?body=EMERGENCY%20SOS',
                    maps_link: 'https://maps.google.com/?q=16.506200,80.648000',
                    emergency_contact: 'Lakshmi Rao (Sister)',
                    emergency_phone: '+91 94401 98765',
                    alert_message: 'EMERGENCY ALERT: Passenger Ravi Kumar was expected at Visakhapatnam DBS by 12:30 PM but has not confirmed safe arrival. Current GPS: 16.5062, 80.6480. Please verify immediately.',
                });
            }
        } catch {
            setDeadmanResult({
                whatsapp_url: 'https://wa.me/919440198765?text=EMERGENCY%20SOS',
                sms_url: 'sms:+919440198765?body=EMERGENCY%20SOS',
                maps_link: 'https://maps.google.com/?q=16.506200,80.648000',
                emergency_contact: 'Lakshmi Rao (Sister)',
                emergency_phone: '+91 94401 98765',
                alert_message: 'EMERGENCY ALERT: Simulated Dead-Man switch fired dispatch to emergency contact with GPS location.',
            });
        }
    };

    // Quick Scenario Launchers
    const launchMissedBusScenario = () => {
        clearChat();
        addChatMessage({
            role: 'user',
            content: 'I missed my bus from Vijayawada to Guntur. I urgently need to reach for an interview within 45 minutes! What alternative options do I have?',
        });
        navigate('/assistant');
    };

    const launchBudgetPlanningScenario = () => {
        clearChat();
        addChatMessage({
            role: 'user',
            content: 'I am a daily college student travelling between Vijayawada and Gannavaram. Can you help plan my monthly travel budget and suggest student pass concessions?',
        });
        navigate('/assistant');
    };

    const launchVoiceNavScenario = () => {
        setVoiceNavActive(true);
        if ('speechSynthesis' in window) {
            window.speechSynthesis.cancel();
            const utterance = new SpeechSynthesisUtterance('Welcome to APSRTC Smart Yatra Voice Navigation. You can say: Read screen, Go to Planner, Open Map, Ask Assistant, or Emergency Alert.');
            utterance.rate = 1.0;
            window.speechSynthesis.speak(utterance);
        }
    };

    return (
        <section className="max-w-7xl mx-auto px-4 py-8">
            {/* Header */}
            <header className="mb-8">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <div className="flex items-center gap-2">
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-emerald-100 text-emerald-800 border border-emerald-300">
                                <Activity size={13} className="animate-pulse text-emerald-600" />
                                APSRTC Operations Center
                            </span>
                            <span className="text-xs px-2.5 py-0.5 rounded-full font-semibold bg-blue-100 text-blue-800">
                                Real-Time Simulation Hub
                            </span>
                        </div>
                        <h1 className="text-3xl font-extrabold tracking-tight mt-2" style={{ color: 'var(--navy)' }}>
                            Operations Telemetry &amp; Simulation Console
                        </h1>
                        <p className="mt-1 text-sm max-w-3xl" style={{ color: 'var(--text-muted)' }}>
                            <strong>Why this Hub exists:</strong> In production, bus telemetry streams directly from APSRTC vehicle GPS trackers and the dead-man safety switch triggers upon real-world travel delays. This interactive control station allows passengers, depot managers, and evaluators to inspect live microservice health, simulate vehicle incidents, and run rapid 10-second safety switch tests.
                        </p>
                    </div>

                    <div className="flex items-center gap-3">
                        <button
                            onClick={fetchStatus}
                            disabled={healthLoading}
                            className="btn-secondary flex items-center gap-2 text-xs py-2 px-3.5 shadow-sm"
                            title="Refresh system status"
                        >
                            <RefreshCw size={14} className={healthLoading ? 'animate-spin' : ''} />
                            Refresh Telemetry
                        </button>
                        <div className="flex items-center gap-2 bg-white px-3.5 py-2 rounded-xl border border-gray-200 shadow-sm">
                            <FlaskConical size={16} className="text-emerald-700" />
                            <span className="text-xs font-bold text-gray-700">Sample Mode</span>
                            <input
                                type="checkbox"
                                checked={isDemoMode}
                                onChange={e => setDemoMode(e.target.checked)}
                                className="h-4 w-4 text-emerald-600 rounded focus:ring-emerald-500 cursor-pointer"
                            />
                        </div>
                    </div>
                </div>
            </header>

            {/* Microservices Health Status Bar */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
                <div className="bs-card p-4 flex items-center gap-3 bg-white border-l-4 border-emerald-500 shadow-sm">
                    <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center font-bold">
                        <CheckCircle2 size={22} />
                    </div>
                    <div>
                        <div className="text-xs font-bold text-gray-500 uppercase tracking-wide">APSRTC Core API</div>
                        <div className="text-sm font-extrabold text-emerald-700 flex items-center gap-1.5 mt-0.5">
                            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
                            {healthStatus?.status || 'Online (v1.0.0)'}
                        </div>
                        <div className="text-[11px] text-gray-400 mt-0.5">FastAPI &bull; Port 8000</div>
                    </div>
                </div>

                <div className="bs-card p-4 flex items-center gap-3 bg-white border-l-4 border-blue-500 shadow-sm">
                    <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center font-bold">
                        <Radio size={22} className="animate-pulse" />
                    </div>
                    <div>
                        <div className="text-xs font-bold text-gray-500 uppercase tracking-wide">Live GPS Fleet Radar</div>
                        <div className="text-sm font-extrabold text-blue-700 mt-0.5">
                            {vehicles.length > 0 ? `${vehicles.length} Active Buses` : '6 Buses Roaming'}
                        </div>
                        <div className="text-[11px] text-gray-400 mt-0.5">Simulated GPS Telemetry Active</div>
                    </div>
                </div>

                <div className="bs-card p-4 flex items-center gap-3 bg-white border-l-4 border-purple-500 shadow-sm">
                    <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-700 flex items-center justify-center font-bold">
                        <ShieldAlert size={22} />
                    </div>
                    <div>
                        <div className="text-xs font-bold text-gray-500 uppercase tracking-wide">Safety Dead-Man Switch</div>
                        <div className="text-sm font-extrabold text-purple-700 mt-0.5">
                            {activeSafetyTrip ? 'Active Trip Shield' : 'Ready (Armed)'}
                        </div>
                        <div className="text-[11px] text-gray-400 mt-0.5">Auto WhatsApp/SMS SOS Ready</div>
                    </div>
                </div>

                <div className="bs-card p-4 flex items-center gap-3 bg-white border-l-4 border-amber-500 shadow-sm">
                    <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center font-bold">
                        <Mic size={22} />
                    </div>
                    <div>
                        <div className="text-xs font-bold text-gray-500 uppercase tracking-wide">Voice Engine</div>
                        <div className="text-sm font-extrabold text-amber-700 mt-0.5">
                            {'speechSynthesis' in window ? 'Web Speech OK' : 'Speech Synth Supported'}
                        </div>
                        <div className="text-[11px] text-gray-400 mt-0.5">Accessibility Narration Engine</div>
                    </div>
                </div>
            </div>

            {/* Main Interactive Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 mb-8">
                {/* Left Column: Interactive Vehicle Telemetry & Incident Controller */}
                <div className="lg:col-span-6 space-y-6">
                    <div className="bs-card p-6 shadow-sm border border-gray-200">
                        <div className="flex items-center justify-between mb-4 border-b pb-3">
                            <div className="flex items-center gap-2">
                                <Bus size={20} className="text-emerald-700" />
                                <h2 className="text-lg font-bold text-gray-900">Live Vehicle Telemetry Controller</h2>
                            </div>
                            <span className="text-xs bg-emerald-50 text-emerald-800 font-semibold px-2.5 py-1 rounded-full border border-emerald-200">
                                Interactive Simulator
                            </span>
                        </div>

                        <p className="text-xs text-gray-600 mb-4">
                            Select an active APSRTC bus roaming Andhra Pradesh highways and simulate live highway speed variations, mechanical delays, or breakdowns to see how the system adapts:
                        </p>

                        {/* Vehicle selector */}
                        <div className="mb-4">
                            <label className="block text-xs font-bold text-gray-700 uppercase tracking-wide mb-1.5">
                                Select Active Fleet Vehicle:
                            </label>
                            <select
                                className="w-full text-sm font-semibold p-2.5 rounded-xl border border-gray-300 bg-gray-50 focus:bg-white focus:ring-2 focus:ring-emerald-500 outline-none"
                                value={selectedVehicle?.vehicle_id || ''}
                                onChange={e => {
                                    const v = vehicles.find(item => item.vehicle_id === e.target.value);
                                    if (v) {
                                        setSelectedVehicle(v);
                                        setSimulatedIncident(null);
                                        setSimulatedDelayMins(0);
                                        setSpeedMultiplier(1);
                                    }
                                }}
                            >
                                {vehicles.map(v => (
                                    <option key={v.vehicle_id} value={v.vehicle_id}>
                                        {v.registration_no} &bull; {v.route_name} ({v.bus_type})
                                    </option>
                                ))}
                            </select>
                        </div>

                        {/* Live Telemetry Display */}
                        {selectedVehicle && (
                            <div className="bg-gray-50 rounded-xl p-4 border border-gray-200 mb-5 space-y-3">
                                <div className="flex items-center justify-between">
                                    <span className="text-xs font-bold uppercase text-gray-500">Service Code</span>
                                    <span className="text-sm font-black text-emerald-800 font-mono">{selectedVehicle.service_number} ({selectedVehicle.registration_no})</span>
                                </div>
                                <div className="grid grid-cols-2 gap-3 text-xs">
                                    <div className="bg-white p-2.5 rounded-lg border border-gray-100">
                                        <div className="text-gray-400 font-semibold">Current Speed</div>
                                        <div className="text-base font-extrabold text-gray-900 mt-0.5">
                                            {simulatedIncident === 'BREAKDOWN' ? '0 km/h (Halted)' : `${Math.round(selectedVehicle.speed_kmh * speedMultiplier)} km/h`}
                                        </div>
                                    </div>
                                    <div className="bg-white p-2.5 rounded-lg border border-gray-100">
                                        <div className="text-gray-400 font-semibold">Heading &amp; Status</div>
                                        <div className="text-base font-extrabold text-emerald-700 mt-0.5">
                                            {simulatedIncident || (simulatedDelayMins > 0 ? `Delayed +${simulatedDelayMins}m` : selectedVehicle.tracking_state)}
                                        </div>
                                    </div>
                                    <div className="bg-white p-2.5 rounded-lg border border-gray-100">
                                        <div className="text-gray-400 font-semibold">Next Stop &amp; ETA</div>
                                        <div className="text-xs font-bold text-gray-800 mt-0.5">
                                            {selectedVehicle.next_stop || selectedVehicle.destination} ({(selectedVehicle.eta_next_stop_mins || 15) + simulatedDelayMins} mins)
                                        </div>
                                    </div>
                                    <div className="bg-white p-2.5 rounded-lg border border-gray-100">
                                        <div className="text-gray-400 font-semibold">Occupancy Rate</div>
                                        <div className="text-xs font-bold text-gray-800 mt-0.5">
                                            {Math.round((selectedVehicle.occupied_seats / selectedVehicle.total_seats) * 100)}% ({selectedVehicle.occupied_seats}/{selectedVehicle.total_seats} Seats)
                                        </div>
                                    </div>
                                </div>
                                <div className="text-[11px] text-gray-500 font-mono flex items-center gap-1.5 pt-1">
                                    <MapPin size={12} className="text-emerald-600" />
                                    GPS Coordinates: {selectedVehicle.latitude.toFixed(4)}° N, {selectedVehicle.longitude.toFixed(4)}° E
                                </div>
                            </div>
                        )}

                        {/* Simulation Trigger Buttons */}
                        <div className="space-y-2">
                            <div className="text-xs font-bold uppercase tracking-wide text-gray-500">Inject Highway Scenario:</div>
                            <div className="grid grid-cols-2 gap-2 text-xs">
                                <button
                                    onClick={() => {
                                        setSpeedMultiplier(1.1);
                                        setSimulatedDelayMins(0);
                                        setSimulatedIncident(null);
                                    }}
                                    className={`p-2.5 rounded-xl font-bold border transition text-left ${speedMultiplier > 1 && !simulatedIncident ? 'bg-emerald-100 border-emerald-400 text-emerald-900' : 'bg-white hover:bg-gray-100 text-gray-800 border-gray-200'}`}
                                >
                                    🟢 Clear Highway (65 km/h)
                                    <div className="text-[10px] font-normal text-gray-500">On-time cruising speed</div>
                                </button>
                                <button
                                    onClick={() => {
                                        setSpeedMultiplier(0.4);
                                        setSimulatedDelayMins(15);
                                        setSimulatedIncident('TRAFFIC_SLOW');
                                    }}
                                    className={`p-2.5 rounded-xl font-bold border transition text-left ${simulatedIncident === 'TRAFFIC_SLOW' ? 'bg-amber-100 border-amber-400 text-amber-900' : 'bg-white hover:bg-gray-100 text-gray-800 border-gray-200'}`}
                                >
                                    🟡 Toll Congestion (+15m)
                                    <div className="text-[10px] font-normal text-gray-500">Slowed to 25 km/h</div>
                                </button>
                                <button
                                    onClick={() => {
                                        setSpeedMultiplier(0);
                                        setSimulatedDelayMins(45);
                                        setSimulatedIncident('BREAKDOWN');
                                    }}
                                    className={`p-2.5 rounded-xl font-bold border transition text-left ${simulatedIncident === 'BREAKDOWN' ? 'bg-red-100 border-red-400 text-red-900' : 'bg-white hover:bg-gray-100 text-gray-800 border-gray-200'}`}
                                >
                                    🔴 Engine Breakdown (0 km/h)
                                    <div className="text-[10px] font-normal text-gray-500">Triggers rescue &amp; alternatives</div>
                                </button>
                                <button
                                    onClick={() => {
                                        setSpeedMultiplier(1);
                                        setSimulatedDelayMins(0);
                                        setSimulatedIncident(null);
                                    }}
                                    className="p-2.5 rounded-xl font-bold border bg-white hover:bg-gray-100 text-gray-700 border-gray-200 text-left"
                                >
                                    🔄 Reset Telemetry
                                    <div className="text-[10px] font-normal text-gray-500">Restore normal state</div>
                                </button>
                            </div>
                        </div>

                        {/* Breakdown banner */}
                        {simulatedIncident === 'BREAKDOWN' && (
                            <div className="mt-4 p-3 bg-red-50 border border-red-300 rounded-xl text-xs text-red-900 flex items-start gap-2.5">
                                <AlertTriangle size={18} className="text-red-600 shrink-0 mt-0.5" />
                                <div>
                                    <span className="font-bold">Breakdown Protocol Activated:</span> Vehicle {selectedVehicle?.registration_no} telemetry halted at GPS {selectedVehicle?.latitude.toFixed(4)}, {selectedVehicle?.longitude.toFixed(4)}. Passengers are notified with Rapido bike taxi / cab links and relief buses from the nearest depot.
                                    <div className="mt-2">
                                        <button
                                            onClick={launchMissedBusScenario}
                                            className="px-2.5 py-1 bg-red-700 text-white font-bold rounded-lg hover:bg-red-800"
                                        >
                                            View Multi-Modal Relief Options
                                        </button>
                                    </div>
                                </div>
                            </div>
                        )}

                        <div className="mt-4 pt-3 border-t flex justify-end">
                            <Link to="/map" className="text-xs font-bold text-emerald-700 hover:text-emerald-800 flex items-center gap-1">
                                View all vehicles on Live Leaflet Map <ArrowRight size={14} />
                            </Link>
                        </div>
                    </div>
                </div>

                {/* Right Column: Dead-Man Switch Safety Simulation */}
                <div className="lg:col-span-6 space-y-6">
                    <div className="bs-card p-6 shadow-sm border border-gray-200 bg-gradient-to-br from-white to-purple-50/30">
                        <div className="flex items-center justify-between mb-4 border-b pb-3">
                            <div className="flex items-center gap-2">
                                <ShieldAlert size={20} className="text-purple-700" />
                                <h2 className="text-lg font-bold text-gray-900">Dead-Man Switch Safety Simulator</h2>
                            </div>
                            <span className="text-xs bg-purple-100 text-purple-800 font-bold px-2.5 py-1 rounded-full border border-purple-200">
                                Emergency Safety Switch
                            </span>
                        </div>

                        <p className="text-xs text-gray-600 mb-4">
                            <strong>How it protects commuters:</strong> When traveling late or through quiet corridors, passengers register an expected arrival time and emergency contact. If the traveler fails to check in when ETA is reached, the safety system triggers an automated SOS dispatch with their live GPS coordinates and bus details.
                        </p>

                        {/* Step indicator */}
                        <div className="grid grid-cols-4 gap-2 mb-4 text-[11px] font-bold text-center">
                            <div className={`p-2 rounded-lg border ${deadmanState === 'idle' ? 'bg-purple-100 border-purple-400 text-purple-900' : 'bg-gray-100 text-gray-500'}`}>
                                1. Trip Armed
                            </div>
                            <div className={`p-2 rounded-lg border ${deadmanState === 'running' ? 'bg-amber-100 border-amber-400 text-amber-900' : 'bg-gray-100 text-gray-500'}`}>
                                2. In Transit
                            </div>
                            <div className={`p-2 rounded-lg border ${deadmanState === 'confirm_prompt' ? 'bg-blue-100 border-blue-400 text-blue-900 animate-pulse' : 'bg-gray-100 text-gray-500'}`}>
                                3. ETA Prompt
                            </div>
                            <div className={`p-2 rounded-lg border ${deadmanState === 'escalated' ? 'bg-red-100 border-red-400 text-red-900' : 'bg-gray-100 text-gray-500'}`}>
                                4. SOS Dispatched
                            </div>
                        </div>

                        {/* Interactive state display */}
                        {deadmanState === 'idle' && (
                            <div className="bg-white p-4 rounded-xl border border-gray-200 text-center py-6">
                                <ShieldAlert size={36} className="text-purple-600 mx-auto mb-2 opacity-80" />
                                <div className="text-sm font-bold text-gray-800">Safety Switch Standby</div>
                                <p className="text-xs text-gray-500 max-w-sm mx-auto mt-1 mb-4">
                                    Simulate a passenger trip (Vijayawada PNBS &rarr; Visakhapatnam DBS) with a 5-second accelerated countdown to see the arrival check-in and automated SOS escalation in action.
                                </p>
                                <button
                                    onClick={startDeadmanDemo}
                                    className="btn-primary text-xs py-2.5 px-5 shadow-md flex items-center gap-2 mx-auto font-bold bg-purple-700 hover:bg-purple-800"
                                >
                                    <Zap size={15} />
                                    Run 5-Second Rapid Safety Test
                                </button>
                            </div>
                        )}

                        {deadmanState === 'running' && (
                            <div className="bg-amber-50 p-5 rounded-xl border border-amber-300 text-center">
                                <Clock size={36} className="text-amber-600 mx-auto mb-2 animate-spin" />
                                <div className="text-xs font-bold uppercase text-amber-800">Simulated Transit to Destination</div>
                                <div className="text-3xl font-black text-amber-900 my-1 font-mono">00:0{deadmanSeconds}</div>
                                <p className="text-xs text-amber-700 max-w-xs mx-auto mb-3">
                                    Traveler is nearing Visakhapatnam DBS. Arrival verification will prompt when countdown hits 00:00.
                                </p>
                                <div className="w-full bg-amber-200 h-2 rounded-full overflow-hidden">
                                    <div
                                        className="bg-amber-600 h-full transition-all duration-1000"
                                        style={{ width: `${((5 - deadmanSeconds) / 5) * 100}%` }}
                                    />
                                </div>
                            </div>
                        )}

                        {deadmanState === 'confirm_prompt' && (
                            <div className="bg-blue-50 p-5 rounded-xl border-2 border-blue-400">
                                <div className="flex items-center gap-2 text-blue-900 font-extrabold text-sm mb-1">
                                    <Clock size={18} className="text-blue-600" />
                                    Expected Arrival Time Reached!
                                </div>
                                <p className="text-xs text-blue-800 mb-3">
                                    The system is asking the passenger: <strong>&ldquo;Have you safely reached Visakhapatnam DBS?&rdquo;</strong> If unconfirmed within the grace period, emergency contacts receive live GPS coordinates.
                                </p>
                                <div className="flex gap-2">
                                    <button
                                        onClick={() => {
                                            setDeadmanState('idle');
                                            alert('Passenger confirmed safe arrival! Trip completed successfully.');
                                        }}
                                        className="btn-primary text-xs py-2 px-3 bg-emerald-600 hover:bg-emerald-700 flex-1 font-bold"
                                    >
                                        I Have Arrived Safely
                                    </button>
                                    <button
                                        onClick={triggerDemoEscalation}
                                        className="btn-primary text-xs py-2 px-3 bg-red-600 hover:bg-red-700 flex-1 font-bold"
                                    >
                                        Simulate No Response (Trigger SOS)
                                    </button>
                                </div>
                            </div>
                        )}

                        {deadmanState === 'escalated' && deadmanResult && (
                            <div className="bg-red-50 p-5 rounded-xl border-2 border-red-500 space-y-3">
                                <div className="flex items-center gap-2 text-red-900 font-extrabold text-sm">
                                    <AlertTriangle size={18} className="text-red-600" />
                                    EMERGENCY DISPATCH TRIGGERED!
                                </div>
                                <p className="text-xs text-red-800">
                                    Passenger did not respond. Live GPS telemetry and trip details were immediately packaged and dispatched to emergency contact <strong>{deadmanResult.emergency_contact} ({deadmanResult.emergency_phone})</strong>:
                                </p>

                                <div className="bg-white p-3 rounded-lg border border-red-200 text-xs font-mono text-gray-800 whitespace-pre-wrap leading-relaxed">
                                    {deadmanResult.alert_message}
                                </div>

                                <div className="flex flex-wrap gap-2 pt-1">
                                    {deadmanResult.whatsapp_url && (
                                        <a
                                            href={deadmanResult.whatsapp_url}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold text-xs hover:bg-emerald-700"
                                        >
                                            <Phone size={13} />
                                            Open WhatsApp SOS Link
                                            <ExternalLink size={12} />
                                        </a>
                                    )}
                                    {deadmanResult.maps_link && (
                                        <a
                                            href={deadmanResult.maps_link}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 text-white font-bold text-xs hover:bg-blue-700"
                                        >
                                            <MapPin size={13} />
                                            View Passenger GPS Coordinates
                                            <ExternalLink size={12} />
                                        </a>
                                    )}
                                    <button
                                        onClick={() => setDeadmanState('idle')}
                                        className="px-3 py-1.5 rounded-lg bg-gray-200 text-gray-800 font-bold text-xs hover:bg-gray-300 ml-auto"
                                    >
                                        Reset Test
                                    </button>
                                </div>
                            </div>
                        )}

                        <div className="mt-4 pt-3 border-t flex justify-end">
                            <Link to="/reminders" className="text-xs font-bold text-purple-700 hover:text-purple-800 flex items-center gap-1">
                                Configure Passenger Safety Shield in Reminders <ArrowRight size={14} />
                            </Link>
                        </div>
                    </div>
                </div>
            </div>

            {/* Major Regional Depots Operational Monitor */}
            <div className="mb-8">
                <div className="flex items-center justify-between mb-4">
                    <div>
                        <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
                            <Navigation size={20} className="text-emerald-700" />
                            Andhra Pradesh Regional Depot Operations Monitor
                        </h2>
                        <p className="text-xs text-gray-500 mt-0.5">
                            Real-time platform capacity, on-time departure metrics, and highway traffic advisories across Andhra Pradesh
                        </p>
                    </div>
                    <span className="text-xs font-bold text-emerald-800 bg-emerald-100 px-3 py-1 rounded-full border border-emerald-200">
                        Central Command Feed
                    </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4">
                    {AP_DEPOTS.map(depot => (
                        <div key={depot.id} className="bs-card p-4 bg-white border border-gray-200 shadow-sm flex flex-col justify-between">
                            <div>
                                <div className="flex items-center justify-between gap-1 mb-1">
                                    <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                                        {depot.city}
                                    </span>
                                    <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${depot.status === 'OPTIMAL' ? 'bg-green-100 text-green-800' : 'bg-amber-100 text-amber-800'}`}>
                                        {depot.status}
                                    </span>
                                </div>
                                <h3 className="font-extrabold text-sm text-gray-900 mt-2 leading-tight">
                                    {depot.name}
                                </h3>
                                <div className="mt-3 space-y-1.5 text-xs text-gray-600">
                                    <div className="flex justify-between">
                                        <span className="text-gray-400">Platforms:</span>
                                        <span className="font-bold text-gray-800">{depot.platforms}</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-gray-400">Daily Departures:</span>
                                        <span className="font-bold text-gray-800">{depot.dailyDepartures}</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-gray-400">On-Time Performance:</span>
                                        <span className="font-bold text-emerald-700">{depot.onTimeRate}</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-gray-400">Weather:</span>
                                        <span className="font-semibold text-gray-700">{depot.weather}</span>
                                    </div>
                                </div>
                            </div>

                            <div className="mt-3 pt-2.5 border-t border-gray-100 text-[11px] text-gray-500 italic">
                                &ldquo;{depot.trafficAdvisory}&rdquo;
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            {/* Quick Scenario Launchers */}
            <div className="bs-card p-6 border border-gray-200 shadow-sm mb-8">
                <div className="flex items-center gap-2 mb-2">
                    <Zap size={20} className="text-amber-500" />
                    <h2 className="text-lg font-bold text-gray-900">One-Click Feature Demonstration Suite</h2>
                </div>
                <p className="text-xs text-gray-600 mb-5">
                    Launch pre-configured scenarios directly to test the new assistant features, missed bus recovery plans, and voice navigation:
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div
                        onClick={launchMissedBusScenario}
                        className="p-4 rounded-xl border border-gray-200 hover:border-emerald-500 bg-white hover:bg-emerald-50/40 cursor-pointer transition shadow-sm group"
                    >
                        <div className="flex items-center justify-between mb-2">
                            <span className="p-2 rounded-lg bg-red-100 text-red-700 font-bold group-hover:scale-110 transition">
                                🚨
                            </span>
                            <ArrowRight size={16} className="text-gray-400 group-hover:text-emerald-600 group-hover:translate-x-1 transition" />
                        </div>
                        <h3 className="font-extrabold text-sm text-gray-900">Missed My Bus Recovery</h3>
                        <p className="text-xs text-gray-500 mt-1">
                            Tests urgency triage, calculates travel distance, and offers Rapido bike taxi, cab, and next bus options.
                        </p>
                    </div>

                    <div
                        onClick={launchBudgetPlanningScenario}
                        className="p-4 rounded-xl border border-gray-200 hover:border-emerald-500 bg-white hover:bg-emerald-50/40 cursor-pointer transition shadow-sm group"
                    >
                        <div className="flex items-center justify-between mb-2">
                            <span className="p-2 rounded-lg bg-emerald-100 text-emerald-700 font-bold group-hover:scale-110 transition">
                                💰
                            </span>
                            <ArrowRight size={16} className="text-gray-400 group-hover:text-emerald-600 group-hover:translate-x-1 transition" />
                        </div>
                        <h3 className="font-extrabold text-sm text-gray-900">Proactive Budget Planning</h3>
                        <p className="text-xs text-gray-500 mt-1">
                            Triggers AI agent interview on commute frequency, budget limits, student passes, and senior citizen discounts.
                        </p>
                    </div>

                    <div
                        onClick={launchVoiceNavScenario}
                        className="p-4 rounded-xl border border-gray-200 hover:border-emerald-500 bg-white hover:bg-emerald-50/40 cursor-pointer transition shadow-sm group"
                    >
                        <div className="flex items-center justify-between mb-2">
                            <span className="p-2 rounded-lg bg-blue-100 text-blue-700 font-bold group-hover:scale-110 transition">
                                <Volume2 size={18} />
                            </span>
                            <ArrowRight size={16} className="text-gray-400 group-hover:text-emerald-600 group-hover:translate-x-1 transition" />
                        </div>
                        <h3 className="font-extrabold text-sm text-gray-900">Voice Navigation for Blind</h3>
                        <p className="text-xs text-gray-500 mt-1">
                            Activates Web Speech voice assistant overlay and narrates screen features aloud.
                        </p>
                    </div>

                    <div
                        onClick={() => navigate('/map')}
                        className="p-4 rounded-xl border border-gray-200 hover:border-emerald-500 bg-white hover:bg-emerald-50/40 cursor-pointer transition shadow-sm group"
                    >
                        <div className="flex items-center justify-between mb-2">
                            <span className="p-2 rounded-lg bg-purple-100 text-purple-700 font-bold group-hover:scale-110 transition">
                                <Radio size={18} />
                            </span>
                            <ArrowRight size={16} className="text-gray-400 group-hover:text-emerald-600 group-hover:translate-x-1 transition" />
                        </div>
                        <h3 className="font-extrabold text-sm text-gray-900">Live GPS Fleet Radar</h3>
                        <p className="text-xs text-gray-500 mt-1">
                            Inspects 6+ real-time moving buses on the interactive Leaflet map with speed and occupancy gauges.
                        </p>
                    </div>
                </div>

                <div className="mt-5 pt-4 border-t border-gray-200 flex flex-wrap items-center justify-between gap-4">
                    <button
                        onClick={clearChat}
                        className="btn-secondary text-xs flex items-center gap-2 py-2 px-3 text-red-700 border-red-200 hover:bg-red-50"
                    >
                        <RotateCcw size={14} />
                        Clear Assistant Conversation History
                    </button>
                    <p className="text-[11px] text-gray-400">
                        APSRTC Smart Yatra Assistant &bull; Independent open-transit simulator for Andhra Pradesh commuters
                    </p>
                </div>
            </div>
        </section>
    );
}
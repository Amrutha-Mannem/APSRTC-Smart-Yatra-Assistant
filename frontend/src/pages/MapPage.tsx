import { useEffect, useState, useRef } from 'react';
import { CircleMarker, MapContainer, Popup, TileLayer, Marker, Polyline } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import { BellRing, Check, LocateFixed, MapPin, Bus, Gauge, Users, Clock, Navigation, Compass, Layers, RefreshCw } from 'lucide-react';
import { findNearbyStops, getLiveVehicles, Stop, LiveVehicle } from '../lib/api';
import { ArrivalTarget, useAppStore } from '../store';
import LocationConsent from '../components/LocationConsent';

const DEFAULT_CENTER: [number, number] = [16.5062, 80.6480]; // Vijayawada Pandit Nehru Bus Stand center

const AP_MAJOR_CENTERS = [
    { name: 'Vijayawada (PNBS)', coords: [16.5062, 80.6480] as [number, number] },
    { name: 'Visakhapatnam (DBS)', coords: [17.6868, 83.2185] as [number, number] },
    { name: 'Guntur (NTR)', coords: [16.3008, 80.4428] as [number, number] },
    { name: 'Tirupati Central', coords: [13.6288, 79.4192] as [number, number] },
    { name: 'Rajahmundry', coords: [17.0005, 81.8040] as [number, number] },
    { name: 'Kurnool', coords: [15.8281, 78.0373] as [number, number] },
];

// Custom bus marker HTML for Leaflet
const createBusIcon = (registration: string, isAC: boolean) => L.divIcon({
    className: 'custom-bus-pin',
    html: `
        <div style="
            background: ${isAC ? '#f59e0b' : '#087255'};
            color: white;
            border: 2px solid white;
            border-radius: 9999px;
            padding: 4px 8px;
            box-shadow: 0 4px 12px rgba(0,0,0,0.3);
            display: flex;
            align-items: center;
            gap: 4px;
            font-size: 11px;
            font-weight: 800;
            white-space: nowrap;
            transform: translate(-50%, -50%);
        ">
            <span>🚌</span>
            <span>${registration.slice(-4)}</span>
        </div>
    `,
    iconSize: [60, 24],
    iconAnchor: [30, 12],
});

export default function MapPage() {
    const { location, setLocation, setLocationStatus, locationStatus, arrivalTarget, setArrivalTarget } = useAppStore();
    const [stops, setStops] = useState<Stop[]>([]);
    const [liveVehicles, setLiveVehicles] = useState<LiveVehicle[]>([]);
    const [selectedVehicle, setSelectedVehicle] = useState<LiveVehicle | null>(null);
    const [dataSource, setDataSource] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [consentOpen, setConsentOpen] = useState(false);
    const [activeCenter, setActiveCenter] = useState<[number, number]>(location ? [location.lat, location.lng] : DEFAULT_CENTER);
    const [showBuses, setShowBuses] = useState(true);
    const [showStops, setShowStops] = useState(true);

    const mapRef = useRef<L.Map | null>(null);

    // Fetch live vehicles
    const fetchVehicles = async () => {
        try {
            const data = await getLiveVehicles();
            setLiveVehicles(data.vehicles || []);
        } catch {
            // keep previous vehicles if any
        }
    };

    useEffect(() => {
        void fetchVehicles();
        const timer = setInterval(() => {
            void fetchVehicles();
        }, 4000); // Poll live movement every 4s
        return () => clearInterval(timer);
    }, []);

    // Fetch stops when center changes
    useEffect(() => {
        let active = true;
        setLoading(true);
        setError('');
        setDataSource('');
        findNearbyStops(activeCenter[0], activeCenter[1], 15000)
            .then(result => {
                if (active) {
                    setStops(result.stops || []);
                    setDataSource(result.data_source ?? '');
                    setError(result.warning ?? '');
                }
            })
            .catch(() => {
                if (active) {
                    setDataSource('');
                    setError('Nearby stops are currently unavailable. Check the API connection and retry.');
                }
            })
            .finally(() => { if (active) setLoading(false); });
        return () => { active = false; };
    }, [activeCenter]);

    const locate = () => {
        if (!navigator.geolocation) {
            setLocationStatus('error');
            setError('Location is not supported by this browser.');
            return;
        }
        setLocationStatus('requesting');
        navigator.geolocation.getCurrentPosition(
            position => {
                const userCoords: [number, number] = [position.coords.latitude, position.coords.longitude];
                setLocation({ lat: userCoords[0], lng: userCoords[1], accuracy: position.coords.accuracy });
                setLocationStatus('granted');
                setActiveCenter(userCoords);
                mapRef.current?.setView(userCoords, 14);
            },
            () => {
                setLocationStatus('denied');
                setError('Location permission was not granted. Showing stops near Vijayawada instead.');
            },
            { enableHighAccuracy: true, timeout: 10000 }
        );
    };

    const jumpToCenter = (coords: [number, number]) => {
        setActiveCenter(coords);
        mapRef.current?.setView(coords, 13);
    };

    return (
        <section className="max-w-7xl mx-auto px-4 py-8">
            {/* Header */}
            <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
                <header>
                    <div className="flex items-center gap-2 mb-1">
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-emerald-100 text-emerald-800">
                            Live GPS Transit Map
                        </span>
                        <span className="text-xs text-stone-500 font-medium">APSRTC Simulated Fleet & Stops Database</span>
                    </div>
                    <h1 className="text-3xl font-extrabold" style={{ color: 'var(--navy)' }}>Live Bus Map & Nearest Stops</h1>
                    <p className="mt-1 text-sm" style={{ color: 'var(--text-muted)' }}>
                        Track moving buses in real-time, view vehicle speed, occupancy, and locate accessible bus stops across AP.
                    </p>
                </header>
                <div className="flex items-center gap-2">
                    <button
                        className="btn-secondary text-xs py-2 px-3 flex items-center gap-1.5"
                        onClick={fetchVehicles}
                        title="Refresh live bus positions"
                    >
                        <RefreshCw size={14} /> Refresh Fleet
                    </button>
                    <button
                        className="btn-primary text-xs py-2 px-3 flex items-center gap-1.5"
                        onClick={() => setConsentOpen(true)}
                        disabled={locationStatus === 'requesting'}
                    >
                        <LocateFixed size={15} />{locationStatus === 'requesting' ? 'Locating...' : 'My Location'}
                    </button>
                </div>
            </div>

            {/* Quick City Navigation Bar */}
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-white border border-stone-200 shadow-xs">
                <div className="flex items-center gap-1.5 overflow-x-auto py-1">
                    <span className="text-xs font-bold text-stone-500 mr-1 flex items-center gap-1">
                        <Compass size={13} /> Centers:
                    </span>
                    {AP_MAJOR_CENTERS.map((c, i) => (
                        <button
                            key={i}
                            type="button"
                            onClick={() => jumpToCenter(c.coords)}
                            className="px-2.5 py-1 rounded-lg text-xs font-medium bg-stone-100 hover:bg-emerald-100 hover:text-emerald-900 text-stone-700 transition-all shrink-0"
                        >
                            {c.name}
                        </button>
                    ))}
                </div>

                {/* Map Layer Filters */}
                <div className="flex items-center gap-3 text-xs font-semibold text-stone-600">
                    <label className="flex items-center gap-1.5 cursor-pointer">
                        <input type="checkbox" checked={showBuses} onChange={e => setShowBuses(e.target.checked)} className="accent-emerald-700" />
                        <span>Live Buses ({liveVehicles.length})</span>
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer">
                        <input type="checkbox" checked={showStops} onChange={e => setShowStops(e.target.checked)} className="accent-emerald-700" />
                        <span>Stops ({stops.length})</span>
                    </label>
                </div>
            </div>

            <LocationConsent
                open={consentOpen}
                onContinue={() => { setConsentOpen(false); locate(); }}
                onDismiss={() => setConsentOpen(false)}
            />

            {error && <p className="mb-3 text-sm text-amber-800 bg-amber-50 p-2.5 rounded-lg border border-amber-200" role="status">{error}</p>}

            {/* Interactive Leaflet Map */}
            <div className="overflow-hidden rounded-2xl border shadow-lg relative" style={{ borderColor: 'var(--border)' }}>
                <MapContainer
                    center={activeCenter}
                    zoom={12}
                    scrollWheelZoom
                    className="w-full"
                    style={{ height: 'min(64vh, 580px)', minHeight: 380 }}
                    ref={mapRef}
                >
                    <TileLayer
                        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                    />

                    {/* Passenger Location Marker */}
                    {location && (
                        <CircleMarker center={[location.lat, location.lng]} radius={9} pathOptions={{ color: '#c2410c', fillColor: '#fb923c', fillOpacity: 0.95, weight: 3 }}>
                            <Popup>
                                <div className="text-xs">
                                    <strong>📍 You are here</strong>
                                    <p className="text-stone-500">Live GPS position shared with app</p>
                                </div>
                            </Popup>
                        </CircleMarker>
                    )}

                    {/* Live Moving Buses */}
                    {showBuses && liveVehicles.map(bus => {
                        const isAC = bus.bus_type.toLowerCase().includes('ac') || bus.bus_type.toLowerCase().includes('amaravathi');
                        return (
                            <Marker
                                key={bus.vehicle_id}
                                position={[bus.latitude, bus.longitude]}
                                icon={createBusIcon(bus.registration_no, isAC)}
                                eventHandlers={{
                                    click: () => setSelectedVehicle(bus),
                                }}
                            >
                                <Popup>
                                    <div className="text-xs min-w-[200px]">
                                        <div className="flex items-center justify-between gap-2 border-b pb-1 mb-1">
                                            <span className="font-extrabold text-emerald-800">{bus.registration_no}</span>
                                            <span className="px-1.5 py-0.5 rounded text-[10px] bg-emerald-100 text-emerald-800 font-bold">{bus.bus_type}</span>
                                        </div>
                                        <p className="font-semibold text-stone-800 mb-1">{bus.route_name}</p>
                                        <div className="grid grid-cols-2 gap-1 my-1 text-[11px] text-stone-600">
                                            <div>Speed: <strong>{bus.speed_kmh} km/h</strong></div>
                                            <div>Seats: <strong>{bus.occupied_seats}/{bus.total_seats}</strong></div>
                                        </div>
                                        <p className="text-[11px] text-stone-500 mt-1">Next: <strong>{bus.next_stop || bus.destination}</strong> (~{bus.eta_next_stop_mins || 15}m)</p>
                                        <p className="text-[10px] text-stone-400 mt-0.5">Depot: {bus.depot} · Driver: {bus.driver_name}</p>
                                    </div>
                                </Popup>
                            </Marker>
                        );
                    })}

                    {/* Nearest Mapped Bus Stops */}
                    {showStops && stops.map(stop => (
                        <CircleMarker
                            key={stop.id}
                            center={[stop.lat, stop.lng]}
                            radius={7}
                            pathOptions={{ color: '#087255', fillColor: '#369779', fillOpacity: 0.9, weight: 2 }}
                        >
                            <Popup>
                                <div className="text-xs min-w-[180px]">
                                    <strong className="text-emerald-950 font-bold">{stop.name}</strong>
                                    {stop.name_te && <p className="text-[11px] text-emerald-700">{stop.name_te}</p>}
                                    <p className="text-stone-500 text-[11px] mt-0.5">{stop.city} {stop.platforms ? `· ${stop.platforms} Platforms` : ''}</p>
                                    {stop.walk_mins && <p className="text-stone-600 font-medium">🚶 ~{stop.walk_mins} min walk ({stop.distance_m}m)</p>}
                                    {stop.amenities && (
                                        <div className="flex flex-wrap gap-1 mt-1">
                                            {stop.amenities.slice(0, 3).map((a, i) => (
                                                <span key={i} className="text-[10px] px-1 bg-stone-100 rounded text-stone-700">✓ {a}</span>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            </Popup>
                        </CircleMarker>
                    ))}
                </MapContainer>
            </div>

            {/* Map Legend & Telemetry Bar */}
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-white border border-stone-200 text-xs text-stone-600 shadow-xs">
                <div className="flex flex-wrap items-center gap-4">
                    <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-full bg-orange-500 border border-white shadow-xs"></span> Your GPS Location</span>
                    <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-full bg-emerald-700 border border-white shadow-xs"></span> Mapped APSRTC Stop</span>
                    <span className="flex items-center gap-1.5"><span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-800 text-white">🚌 4421</span> Live Moving Bus</span>
                </div>
                <div className="flex items-center gap-2 text-stone-500">
                    <span>Simulated GPS: <strong>Continuous 4s Telemetry</strong></span>
                    <span>·</span>
                    <span>Stops: <strong>{stops.length} in view</strong></span>
                </div>
            </div>

            {/* Active Live Fleet Cards */}
            <div className="mt-8">
                <div className="flex items-center justify-between gap-3 mb-3">
                    <h2 className="text-xl font-bold flex items-center gap-2" style={{ color: 'var(--navy)' }}>
                        <Bus size={20} className="text-emerald-800" />
                        Live Tracked Fleet Vehicles ({liveVehicles.length})
                    </h2>
                    <span className="text-xs text-stone-500">Real-time GPS updates</span>
                </div>

                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {liveVehicles.map(bus => (
                        <article
                            key={bus.vehicle_id}
                            className={`bs-card p-4 transition-all hover:shadow-md cursor-pointer ${selectedVehicle?.vehicle_id === bus.vehicle_id ? 'ring-2 ring-emerald-600 bg-emerald-50/40' : ''}`}
                            onClick={() => {
                                setSelectedVehicle(bus);
                                jumpToCenter([bus.latitude, bus.longitude]);
                            }}
                        >
                            <div className="flex items-start justify-between gap-2">
                                <div>
                                    <span className="text-xs font-extrabold px-2 py-0.5 rounded bg-emerald-100 text-emerald-900">
                                        {bus.registration_no}
                                    </span>
                                    <h3 className="font-bold text-sm text-stone-900 mt-1">{bus.route_name}</h3>
                                    <p className="text-xs text-stone-500">{bus.bus_type} · {bus.depot}</p>
                                </div>
                                <div className="text-right">
                                    <span className="text-xs font-bold text-emerald-800 flex items-center justify-end gap-1">
                                        <Gauge size={13} /> {bus.speed_kmh} km/h
                                    </span>
                                    <span className="text-[11px] text-stone-500 block mt-0.5">
                                        <Users size={12} className="inline mr-0.5" /> {bus.occupied_seats}/{bus.total_seats} seats
                                    </span>
                                </div>
                            </div>

                            <div className="mt-3 pt-2 border-t border-stone-100 flex items-center justify-between text-xs text-stone-600">
                                <span className="truncate">Next: <strong>{bus.next_stop || bus.destination}</strong></span>
                                <span className="shrink-0 font-semibold text-emerald-700">~{bus.eta_next_stop_mins || 15} mins</span>
                            </div>
                        </article>
                    ))}
                </div>
            </div>

            {/* Nearest Bus Stops List & Arrival Alert Setup */}
            <div className="mt-8">
                <div className="flex items-center justify-between gap-3 mb-3">
                    <h2 className="text-xl font-bold flex items-center gap-2" style={{ color: 'var(--navy)' }}>
                        <MapPin size={20} className="text-emerald-800" />
                        Nearest Mapped Bus Stops ({stops.length})
                    </h2>
                    <span className="text-xs text-stone-500">Equipped with passenger amenities</span>
                </div>

                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {stops.map(stop => {
                        const isSelectedTarget = arrivalTarget?.id === stop.id;
                        const targetObj: ArrivalTarget = {
                            id: stop.id,
                            name: stop.name,
                            city: stop.city,
                            lat: stop.lat,
                            lng: stop.lng,
                            data_source: stop.is_sample_data ? 'APSRTC Stop Database' : (dataSource || 'OpenStreetMap'),
                            is_sample_data: Boolean(stop.is_sample_data),
                        };

                        return (
                            <article key={stop.id} className="bs-card p-4 flex flex-col justify-between gap-3 hover:shadow-md transition-shadow">
                                <div>
                                    <div className="flex items-start justify-between gap-2">
                                        <div className="min-w-0">
                                            <h3 className="font-bold text-sm text-stone-900 truncate">{stop.name}</h3>
                                            {stop.name_te && <p className="text-xs text-emerald-700 font-medium truncate">{stop.name_te}</p>}
                                            <p className="text-xs text-stone-500 mt-0.5">{stop.city} {stop.platforms ? `· ${stop.platforms} Platforms` : ''}</p>
                                        </div>
                                        {stop.distance_m && (
                                            <span className="px-2 py-0.5 rounded text-xs font-semibold bg-stone-100 text-stone-700 shrink-0">
                                                {stop.distance_m > 1000 ? `${(stop.distance_m / 1000).toFixed(1)} km` : `${stop.distance_m} m`}
                                            </span>
                                        )}
                                    </div>

                                    {/* Amenities */}
                                    {stop.amenities && stop.amenities.length > 0 && (
                                        <div className="mt-2.5 flex flex-wrap gap-1">
                                            {stop.amenities.slice(0, 4).map((amenity, aIdx) => (
                                                <span key={aIdx} className="text-[10px] px-1.5 py-0.5 rounded bg-stone-100 text-stone-600">
                                                    ✓ {amenity}
                                                </span>
                                            ))}
                                        </div>
                                    )}
                                </div>

                                <div className="pt-2 border-t border-stone-100 flex items-center justify-between gap-2">
                                    <button
                                        type="button"
                                        onClick={() => jumpToCenter([stop.lat, stop.lng])}
                                        className="btn-ghost text-xs py-1 px-2 text-stone-600 hover:text-emerald-800"
                                    >
                                        Center on Map
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setArrivalTarget(targetObj)}
                                        className={isSelectedTarget ? 'btn-primary text-xs py-1 px-2.5 bg-emerald-800' : 'btn-secondary text-xs py-1 px-2.5'}
                                        aria-pressed={isSelectedTarget}
                                    >
                                        {isSelectedTarget ? <Check size={14} /> : <BellRing size={14} />}
                                        {isSelectedTarget ? 'Arrival Target' : 'Use for Arrival Alert'}
                                    </button>
                                </div>
                            </article>
                        );
                    })}
                </div>
            </div>

            <p className="mt-8 text-xs text-stone-500 bg-stone-50 p-4 rounded-xl border border-stone-200">
                Data Transparency: Bus movement is generated from the built-in APSRTC GPS Tracking Database with interpolated corridor waypoints. Stop amenities and positions represent major transit hubs across Andhra Pradesh.
            </p>
        </section>
    );
}
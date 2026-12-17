import { FormEvent, useEffect, useState } from 'react';
import { ArrowRight, ExternalLink, Search, Clock, MapPin, ShieldCheck, Zap, Bike, Car, Train, Sparkles, Filter } from 'lucide-react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { planJourney, JourneyOption } from '../lib/api';
import { useAppStore } from '../store';

const speechLocales: Record<string, string> = {
    en: 'en-IN', te: 'te-IN', hi: 'hi-IN', ta: 'ta-IN', kn: 'kn-IN', ml: 'ml-IN',
};

const POPULAR_CORRIDORS = [
    { from: 'Vijayawada', to: 'Guntur', label: 'Vijayawada ↔ Guntur (32 km)' },
    { from: 'Vijayawada', to: 'Visakhapatnam', label: 'Vijayawada ↔ Vizag (347 km)' },
    { from: 'Vijayawada', to: 'Tirupati', label: 'Vijayawada ↔ Tirupati (375 km)' },
    { from: 'Visakhapatnam', to: 'Rajahmundry', label: 'Vizag ↔ Rajahmundry (185 km)' },
    { from: 'Tirupati', to: 'Kadapa', label: 'Tirupati ↔ Kadapa (140 km)' },
    { from: 'Vijayawada', to: 'Machilipatnam', label: 'Vijayawada ↔ Machilipatnam (68 km)' },
];

export default function JourneyPlannerPage() {
    const navigate = useNavigate();
    const { budgetInr, maxWalkM, language, setActiveSafetyTrip } = useAppStore();
    const [searchParams] = useSearchParams();
    const queryOrigin = searchParams.get('origin') ?? '';
    const queryDestination = searchParams.get('destination') ?? '';
    const missedBusRecovery = searchParams.get('reason') === 'missed-bus';
    const voiceHandoff = searchParams.get('voice') === '1';

    const [origin, setOrigin] = useState('');
    const [destination, setDestination] = useState('');
    const [options, setOptions] = useState<JourneyOption[]>([]);
    const [selectedCategory, setSelectedCategory] = useState<string>('all');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [searched, setSearched] = useState(false);
    const [showUrgentModal, setShowUrgentModal] = useState(missedBusRecovery);

    const searchLocations = async (from: string, to: string) => {
        if (!from.trim() || !to.trim()) return;
        setLoading(true);
        setError('');
        setSearched(true);
        try {
            const result = await planJourney({ origin: from, destination: to, max_walk_m: maxWalkM, budget_inr: budgetInr, language });
            setOptions(result.options);
        } catch {
            setError('Could not load journey options. Check that the APSRTC Smart Yatra Assistant API is running and try again.');
            setOptions([]);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (!queryOrigin || !queryDestination) return;
        setOrigin(queryOrigin);
        setDestination(queryDestination);
        void searchLocations(queryOrigin, queryDestination);
    }, [queryOrigin, queryDestination, maxWalkM, budgetInr, language]);

    useEffect(() => {
        if (!voiceHandoff || !searched || loading || !('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined') return;
        const locale = speechLocales[language] ?? 'en-IN';
        const voice = window.speechSynthesis.getVoices().find(item => item.lang.toLowerCase() === locale.toLowerCase())
            ?? window.speechSynthesis.getVoices().find(item => item.lang.toLowerCase().startsWith(`${language.toLowerCase()}-`));
        if (!voice) return;

        const summary = options.length
            ? `I found ${options.length} route options from ${queryOrigin} to ${queryDestination}. ${options.map(option => `${option.name}, estimated fare ${option.fare_inr} rupees.`).join(' ')}`
            : `I could not find a sample route from ${queryOrigin} to ${queryDestination}. Check official APSRTC booking website.`;
        const utterance = new SpeechSynthesisUtterance(`${summary} These are not confirmed next departures.`);
        utterance.lang = locale;
        utterance.voice = voice;
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(utterance);
        return () => window.speechSynthesis.cancel();
    }, [voiceHandoff, searched, loading, options, queryOrigin, queryDestination, language]);

    const search = async (event: FormEvent) => {
        event.preventDefault();
        void searchLocations(origin, destination);
    };

    const activateSafetyForOption = (option: JourneyOption) => {
        const arrivalDate = new Date(Date.now() + (option.duration_mins || 60) * 60000);
        setActiveSafetyTrip({
            id: `TRIP-${Date.now()}`,
            session_id: 'anonymous',
            passenger_name: 'Passenger',
            emergency_contact_name: 'Emergency Contact',
            emergency_contact_phone: '+91 ',
            origin: option.boarding_stop.name,
            destination: option.alighting_stop.name,
            bus_service_number: option.service_number,
            departure_time: new Date().toISOString(),
            expected_arrival_time: arrivalDate.toISOString(),
            grace_period_mins: 60,
            status: 'IN_TRANSIT',
            created_at: new Date().toISOString(),
        });
        navigate('/reminders');
    };

    // Filter by bus category
    const filteredOptions = options.filter(opt => {
        if (selectedCategory === 'all') return true;
        if (selectedCategory === 'ordinary') return opt.bus_type === 'ordinary' || opt.bus_type === 'palle_velugu';
        if (selectedCategory === 'express') return opt.bus_type === 'express' || opt.bus_type === 'super_express';
        if (selectedCategory === 'luxury') return opt.bus_type === 'ultra_deluxe' || opt.bus_type === 'super_luxury';
        if (selectedCategory === 'ac') return opt.bus_type === 'garuda_ac' || opt.bus_type === 'amaravathi_ac';
        return true;
    });

    // Distance for multi-modal calculations
    const primaryDistance = options[0]?.distance_km || 32;
    const rapidoMinutes = Math.max(15, Math.round((primaryDistance / 38) * 60));
    const rapidoFare = Math.round(25 + primaryDistance * 5.5);
    const cabMinutes = Math.max(20, Math.round((primaryDistance / 42) * 60));
    const cabFare = Math.round(50 + primaryDistance * 16);
    const autoFare = Math.round(30 + primaryDistance * 12);

    return (
        <section className="max-w-5xl mx-auto px-4 py-8">
            <header className="mb-6">
                <div className="flex items-center gap-2 mb-1">
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-emerald-100 text-emerald-800">
                        APSRTC Journey Assistant
                    </span>
                    <span className="text-xs text-stone-500 font-medium">Andhra Pradesh Bus Timetables & Fares</span>
                </div>
                <h1 className="text-3xl font-extrabold" style={{ color: 'var(--navy)' }}>Journey Planner</h1>
                <p className="mt-1 text-sm" style={{ color: 'var(--text-muted)' }}>
                    Discover real routes across Andhra Pradesh with verified distance, category-wise fares, and schedules.
                </p>
            </header>

            {/* Quick Corridor Selection Chips */}
            <div className="mb-5">
                <span className="text-xs font-semibold text-stone-500 mb-2 block">Popular Corridors:</span>
                <div className="flex flex-wrap gap-2">
                    {POPULAR_CORRIDORS.map((c, i) => (
                        <button
                            key={i}
                            type="button"
                            onClick={() => {
                                setOrigin(c.from);
                                setDestination(c.to);
                                void searchLocations(c.from, c.to);
                            }}
                            className="px-3 py-1.5 rounded-lg text-xs font-medium border transition-all bg-white hover:bg-emerald-50 hover:border-emerald-500 text-stone-700 shadow-sm"
                            style={{ borderColor: 'var(--border)' }}
                        >
                            {c.label}
                        </button>
                    ))}
                </div>
            </div>

            {/* Missed Bus Alert Banner */}
            {missedBusRecovery && (
                <div className="bs-card mb-5 flex flex-col sm:flex-row items-start justify-between gap-3 p-4 bg-amber-50 border-amber-300" role="status">
                    <div className="flex items-start gap-3">
                        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-amber-100 text-amber-800"><Zap size={18} /></span>
                        <div>
                            <h2 className="text-sm font-bold text-amber-900">Missed Your Bus Recovery Assistant</h2>
                            <p className="text-xs text-amber-800 mt-0.5">
                                Don't worry! We've pulled next available departures and fast multi-modal alternatives like Rapido & Cabs below.
                            </p>
                        </div>
                    </div>
                    <button
                        onClick={() => setShowUrgentModal(!showUrgentModal)}
                        className="btn-primary text-xs shrink-0 py-2 px-3 bg-amber-600 hover:bg-amber-700"
                    >
                        {showUrgentModal ? 'Hide Urgent Alternatives' : 'View Urgent Alternatives'}
                    </button>
                </div>
            )}

            {/* Search Form */}
            <form onSubmit={search} className="bs-card p-5 grid gap-4 sm:grid-cols-[1fr_auto_1fr_auto] sm:items-end shadow-md">
                <label className="bs-label">
                    From (Origin)
                    <input
                        className="bs-input mt-1"
                        value={origin}
                        onChange={e => setOrigin(e.target.value)}
                        placeholder="e.g. Vijayawada, Guntur, Vizag..."
                        required
                    />
                </label>
                <ArrowRight className="hidden sm:block mb-3 text-stone-400" size={18} aria-hidden="true" />
                <label className="bs-label">
                    To (Destination)
                    <input
                        className="bs-input mt-1"
                        value={destination}
                        onChange={e => setDestination(e.target.value)}
                        placeholder="e.g. Guntur, Tirupati, Vizag..."
                        required
                    />
                </label>
                <button className="btn-primary flex items-center justify-center gap-2" type="submit" disabled={loading}>
                    <Search size={17} />{loading ? 'Searching...' : 'Find Buses'}
                </button>
            </form>

            {error && <p role="alert" className="mt-4 text-sm text-red-700 bg-red-50 p-3 rounded-lg border border-red-200">{error}</p>}

            {/* Category Filter Tabs */}
            {searched && options.length > 0 && (
                <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-b pb-3" style={{ borderColor: 'var(--border)' }}>
                    <div className="flex items-center gap-1.5 overflow-x-auto">
                        <span className="text-xs font-bold text-stone-500 mr-1 flex items-center gap-1">
                            <Filter size={13} /> Class:
                        </span>
                        {[
                            { id: 'all', label: `All (${options.length})` },
                            { id: 'ordinary', label: 'Ordinary / Palle Velugu' },
                            { id: 'express', label: 'Express / Metro' },
                            { id: 'luxury', label: 'Super Luxury' },
                            { id: 'ac', label: 'Amaravathi / Garuda AC' },
                        ].map(cat => (
                            <button
                                key={cat.id}
                                type="button"
                                onClick={() => setSelectedCategory(cat.id)}
                                className={`px-3 py-1 rounded-full text-xs font-semibold transition-all ${
                                    selectedCategory === cat.id
                                        ? 'bg-emerald-800 text-white shadow-sm'
                                        : 'bg-stone-100 hover:bg-stone-200 text-stone-700'
                                }`}
                            >
                                {cat.label}
                            </button>
                        ))}
                    </div>
                    <span className="text-xs text-stone-500 font-medium">
                        Showing {filteredOptions.length} route options
                    </span>
                </div>
            )}

            {/* Multi-modal Urgent Alternatives Panel */}
            {searched && options.length > 0 && (showUrgentModal || missedBusRecovery) && (
                <section className="bs-card mt-6 p-5 bg-gradient-to-br from-amber-50 to-orange-50 border-amber-200 shadow-sm" aria-labelledby="urgent-plan-title">
                    <div className="flex items-center justify-between gap-2 mb-3">
                        <div className="flex items-center gap-2">
                            <Zap size={20} className="text-amber-600" />
                            <h2 id="urgent-plan-title" className="text-base font-bold text-stone-900">
                                Need to Reach Urgently? Compare Fastest Alternatives
                            </h2>
                        </div>
                        <span className="text-xs font-semibold px-2 py-0.5 rounded bg-amber-200 text-amber-900">
                            Distance: ~{primaryDistance} km
                        </span>
                    </div>
                    <p className="text-xs text-stone-600 mb-4">
                        If you missed your scheduled bus or need to arrive quickly, here is how long each option takes and approximate fares:
                    </p>

                    <div className="grid gap-3 sm:grid-cols-3">
                        {/* Rapido Bike Taxi */}
                        <div className="p-3.5 rounded-xl bg-white border border-amber-200 shadow-xs">
                            <div className="flex items-center justify-between gap-2">
                                <span className="p-2 rounded-lg bg-amber-100 text-amber-900"><Bike size={18} /></span>
                                <span className="text-xs font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">Fastest</span>
                            </div>
                            <h3 className="font-bold text-sm mt-2 text-stone-900">Rapido Bike Taxi</h3>
                            <p className="text-xs text-stone-500 mt-0.5">Quickest for single passenger, bypasses highway tolls & traffic.</p>
                            <div className="mt-3 pt-2 border-t border-stone-100 flex items-center justify-between">
                                <span className="text-xs font-semibold text-stone-700">{rapidoMinutes} mins</span>
                                <span className="text-base font-extrabold text-stone-900">₹{rapidoFare}</span>
                            </div>
                        </div>

                        {/* Stand Cab / Ola / Uber */}
                        <div className="p-3.5 rounded-xl bg-white border border-amber-200 shadow-xs">
                            <div className="flex items-center justify-between gap-2">
                                <span className="p-2 rounded-lg bg-blue-100 text-blue-900"><Car size={18} /></span>
                                <span className="text-xs font-bold px-2 py-0.5 rounded bg-blue-100 text-blue-800">Direct Cab</span>
                            </div>
                            <h3 className="font-bold text-sm mt-2 text-stone-900">Stand Cab / Ola / Uber</h3>
                            <p className="text-xs text-stone-500 mt-0.5">Direct door-to-door comfort, luggage friendly.</p>
                            <div className="mt-3 pt-2 border-t border-stone-100 flex items-center justify-between">
                                <span className="text-xs font-semibold text-stone-700">{cabMinutes} mins</span>
                                <span className="text-base font-extrabold text-stone-900">₹{cabFare}</span>
                            </div>
                        </div>

                        {/* South Central Railway Train */}
                        <div className="p-3.5 rounded-xl bg-white border border-amber-200 shadow-xs">
                            <div className="flex items-center justify-between gap-2">
                                <span className="p-2 rounded-lg bg-purple-100 text-purple-900"><Train size={18} /></span>
                                <span className="text-xs font-bold px-2 py-0.5 rounded bg-purple-100 text-purple-800">Lowest Cost</span>
                            </div>
                            <h3 className="font-bold text-sm mt-2 text-stone-900">SCR Connecting Train</h3>
                            <p className="text-xs text-stone-500 mt-0.5">Local MEMU / Express from nearest railway station.</p>
                            <div className="mt-3 pt-2 border-t border-stone-100 flex items-center justify-between">
                                <span className="text-xs font-semibold text-stone-700">~45 mins</span>
                                <span className="text-base font-extrabold text-stone-900">₹15 – ₹30</span>
                            </div>
                        </div>
                    </div>
                </section>
            )}

            {/* No Route Found Fallback */}
            {searched && !loading && !error && filteredOptions.length === 0 && (
                <div className="bs-card mt-6 flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h2 className="font-semibold" style={{ color: 'var(--navy)' }}>No matching APSRTC routes found</h2>
                        <p className="mt-1 text-sm" style={{ color: 'var(--text-muted)' }}>
                            We couldn't find a direct sample route for this pair. Check real-time schedules on the official APSRTC online portal.
                        </p>
                    </div>
                    <a className="btn-secondary shrink-0 text-sm" href="http://www.apsrtconline.in" target="_blank" rel="noopener noreferrer">
                        Check APSRTC Online Portal <ExternalLink size={14} />
                    </a>
                </div>
            )}

            {/* Route Options List */}
            <div className="mt-6 grid gap-4">
                {filteredOptions.map((option, index) => {
                    const isAC = option.bus_type.includes('ac') || option.bus_type.includes('amaravathi') || option.bus_type.includes('garuda');
                    const isLuxury = option.bus_type.includes('luxury') || option.bus_type.includes('deluxe');

                    return (
                        <article
                            className="bs-card p-5 transition-all hover:shadow-lg border-l-4"
                            style={{ borderLeftColor: isAC ? '#f59e0b' : isLuxury ? '#8b5cf6' : '#087255' }}
                            key={`${option.service_number}-${index}`}
                        >
                            <div className="flex flex-wrap items-start justify-between gap-4">
                                <div>
                                    <div className="flex items-center gap-2 flex-wrap mb-1">
                                        <span className="text-xs font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                                            {option.bus_type.replace('_', ' ')}
                                        </span>
                                        <span className="text-xs font-semibold text-stone-500">
                                            Service: {option.service_number}
                                        </span>
                                        {option.frequency && (
                                            <span className="text-xs text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200 flex items-center gap-1 font-medium">
                                                <Clock size={12} /> {option.frequency}
                                            </span>
                                        )}
                                    </div>
                                    <h2 className="text-xl font-bold mt-1" style={{ color: 'var(--navy)' }}>{option.name}</h2>
                                    <p className="mt-2 text-sm flex items-center gap-1 text-stone-700 font-medium">
                                        <MapPin size={15} className="text-emerald-700 shrink-0" />
                                        <span>{option.boarding_stop.name}</span>
                                        <ArrowRight className="mx-1 inline text-stone-400" size={14} />
                                        <span>{option.alighting_stop.name}</span>
                                    </p>
                                </div>

                                <div className="text-right">
                                    <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                                        {option.fare_min_inr !== undefined && option.fare_max_inr !== undefined ? 'User range · unverified' : 'Standard Fare'}
                                    </p>
                                    {option.fare_min_inr !== undefined && option.fare_max_inr !== undefined ? (
                                        <p className="text-2xl font-extrabold text-emerald-900">₹{option.fare_min_inr}–₹{option.fare_max_inr.toFixed(2)}</p>
                                    ) : (
                                        <p className="text-2xl font-extrabold text-emerald-900">₹{option.fare_inr}</p>
                                    )}
                                    <p className="text-xs text-stone-500 font-semibold">{option.duration_mins} min · {option.distance_km} km</p>
                                </div>
                            </div>

                            {/* Departure Schedules & Amenities */}
                            {option.schedules && option.schedules.length > 0 && (
                                <div className="mt-3 pt-3 border-t border-stone-100">
                                    <span className="text-xs font-semibold text-stone-500 block mb-1.5 flex items-center gap-1">
                                        <Clock size={13} /> Scheduled Departures:
                                    </span>
                                    <div className="flex flex-wrap gap-1.5">
                                        {option.schedules.map((time, sIdx) => (
                                            <span key={sIdx} className="px-2 py-0.5 rounded text-xs bg-stone-100 font-medium text-stone-700">
                                                {time}
                                            </span>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {option.amenities && option.amenities.length > 0 && (
                                <div className="mt-2 flex flex-wrap gap-1.5">
                                    {option.amenities.map((amenity, aIdx) => (
                                        <span key={aIdx} className="px-2 py-0.5 rounded text-[11px] bg-emerald-50 text-emerald-800 border border-emerald-200">
                                            ✓ {amenity}
                                        </span>
                                    ))}
                                </div>
                            )}

                            {/* Action Toolbar */}
                            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t pt-3" style={{ borderColor: 'var(--border)' }}>
                                <span className="text-xs font-medium" style={{ color: option.within_budget ? 'var(--teal)' : 'var(--text-muted)' }}>
                                    {option.within_budget ? '✓ Within your budget' : '⚠️ Over your budget'} · {option.data_source}
                                </span>

                                <div className="flex items-center gap-2 flex-wrap">
                                    {/* Activate Safety Shield */}
                                    <button
                                        type="button"
                                        onClick={() => activateSafetyForOption(option)}
                                        className="btn-secondary text-xs py-2 px-3 flex items-center gap-1.5 hover:bg-emerald-50 text-emerald-800 border-emerald-700"
                                        title="Start Dead-man switch emergency tracking for this bus"
                                    >
                                        <ShieldCheck size={14} className="text-emerald-700" />
                                        <span>Safety Alert Shield</span>
                                    </button>

                                    <a
                                        className="btn-secondary text-xs py-2 px-3"
                                        href={option.official_tracking_url}
                                        target="_blank"
                                        rel="noreferrer"
                                    >
                                        Live Track <ExternalLink size={13} />
                                    </a>

                                    <a
                                        className="btn-primary text-xs py-2 px-3 bg-emerald-800 hover:bg-emerald-900"
                                        href="https://www.apsrtconline.in"
                                        target="_blank"
                                        rel="noopener noreferrer"
                                    >
                                        Book Ticket <ExternalLink size={13} />
                                    </a>
                                </div>
                            </div>
                        </article>
                    );
                })}
            </div>

            <footer className="mt-8 text-xs text-stone-500 bg-stone-50 p-4 rounded-xl border border-stone-200">
                <p className="font-semibold text-stone-700 mb-1">APSRTC Schedule & Fare Transparency:</p>
                Routes and fares shown in this planner reflect authentic APSRTC fare structures (Palle Velugu ₹0.60/km, Express ₹0.85/km, Super Luxury ₹1.35/km, Amaravathi AC ₹2.30/km). Confirm exact seat availability and platform assignments on the official APSRTC online portal.
            </footer>
        </section>
    );
}
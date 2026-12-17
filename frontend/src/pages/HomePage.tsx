import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Accessibility, ArrowRight, Bot, Bus, Clock3, ExternalLink, FlaskConical, Globe, IndianRupee, Languages, MapPin, MapPinned, MessageCircle, Route, Ticket, WalletCards, Zap } from 'lucide-react';

export default function HomePage() {
    const { t } = useTranslation();

    const quickActions = [
        {
            to: '/assistant',
            icon: <MessageCircle size={28} />,
            label: t('home.action_assistant'),
            desc: 'Journey guidance in your preferred language',
            color: 'var(--army-green)',
            bg: 'var(--army-green-pale)',
            primary: true,
        },
        {
            to: '/planner',
            icon: <Route size={28} />,
            label: t('home.action_plan'),
            desc: 'Route options, estimated fares and walking distance',
            color: 'var(--teal)',
            bg: '#e6f7f4',
        },
        {
            to: '/map',
            icon: <MapPinned size={28} />,
            label: t('home.action_map'),
            desc: 'See simulated bus movement, mapped stops, and your location on the map.',
            color: 'var(--navy)',
            bg: 'var(--army-green-pale)',
        },
        {
            to: '/map',
            icon: <MapPin size={28} />,
            label: t('home.action_stops'),
            desc: 'Find mapped bus stops within walking distance.',
            color: 'var(--ochre)',
            bg: '#f4eee4',
        },
    ];

    const features = [
        { icon: <Languages size={22} />, title: '6 Languages', desc: 'Telugu, Hindi, Tamil, Kannada, Malayalam & English', color: 'var(--teal)', bg: '#e5f1ed' },
        { icon: <Bot size={22} />, title: 'Agentic AI', desc: 'Connects journeys to route, budget, stop, and accessibility tools', color: 'var(--army-green)', bg: 'var(--army-green-pale)' },
        { icon: <Accessibility size={22} />, title: 'Accessible First', desc: 'Screen reader, keyboard, large text, and voice assistance', color: '#537574', bg: '#e8f0ee' },
        { icon: <WalletCards size={22} />, title: 'Budget Tracking', desc: 'Track expenses and stay within your travel budget', color: 'var(--ochre)', bg: '#f4eee4' },
        { icon: <ExternalLink size={22} />, title: 'Official APSRTC Resources', desc: 'Links to official APSRTC tracking and ticketing services', color: '#526b7b', bg: '#e9eff2' },
        { icon: <FlaskConical size={22} />, title: 'Demo Mode — Simulated Data', desc: 'Reproducible demo using simulated bus movement', color: '#887145', bg: '#f3eee2' },
    ];

    return (
        <>
            <section className="home-hero">
                <div className="home-hero-content">
                    <div className="home-hero-layout">
                        <div className="home-hero-copy">
                            <div className="home-hero-eyebrow"><Bus size={16} /> ANDHRA PRADESH · PUBLIC TRANSPORT</div>
                            <h1>{t('home.hero_title')}</h1>
                            <p className="hero-copy">{t('tagline')}</p>
                            <p className="hero-subcopy">{t('home.hero_subtitle')}</p>
                            <div className="home-hero-actions">
                                <Link to="/assistant" className="hero-action-primary">
                                    <MessageCircle size={18} /> Ask the travel assistant <ArrowRight size={16} />
                                </Link>
                                <Link to="/planner" className="hero-action-secondary">
                                    Plan a journey <ArrowRight size={16} />
                                </Link>
                            </div>
                            <div className="home-hero-facts" aria-label="Service information">
                                <span><Globe size={15} /> 6 languages</span>
                                <span><MapPin size={15} /> Mapped stops</span>
                                <span><Bus size={15} /> Demo routes</span>
                            </div>
                        </div>
                        <div className="home-capability-list">
                            <div className="home-capability-heading">
                                <span>BUILT FOR THE WHOLE JOURNEY</span>
                                <MapPinned size={17} />
                            </div>
                            <Link to="/assistant" className="home-capability-item">
                                <span className="capability-icon"><Languages size={20} /></span>
                                <span className="capability-copy"><strong>Travel in your language</strong><small>English, Telugu, Hindi, Tamil, Kannada and Malayalam</small></span>
                                <ArrowRight size={16} />
                            </Link>
                            <Link to="/map" className="home-capability-item">
                                <span className="capability-icon"><MapPinned size={20} /></span>
                                <span className="capability-copy"><strong>Explore mapped stops</strong><small>Nearby OpenStreetMap data where available</small></span>
                                <ArrowRight size={16} />
                            </Link>
                            <Link to="/assistant" className="home-capability-item">
                                <span className="capability-icon"><Accessibility size={20} /></span>
                                <span className="capability-copy"><strong>Use voice assistance</strong><small>Speak or listen in supported browser languages</small></span>
                                <ArrowRight size={16} />
                            </Link>
                        </div>
                    </div>
                </div>
            </section>

            <div className="max-w-5xl mx-auto px-4 py-8">
            {/* Quick Actions — AI Assistant is primary */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-12">
                {quickActions.map((action, i) => (
                    <Link
                        key={i}
                        to={action.to}
                        className={`bs-card bs-card-interactive p-6 flex items-center gap-4 no-underline ${action.primary ? 'ring-2' : ''}`}
                        style={action.primary ? { boxShadow: '0 0 0 2px var(--army-green)' } : {}}
                    >
                        <div
                            className="w-14 h-14 rounded-2xl flex items-center justify-center flex-shrink-0"
                            style={{ background: action.bg, color: action.color }}
                        >
                            {action.icon}
                        </div>
                        <div>
                            <div className="font-bold text-base mb-0.5 flex items-center gap-2" style={{ color: action.color }}>
                                {action.label}
                                {action.primary && (
                                    <span className="text-xs font-semibold px-2 py-0.5 rounded-full" style={{ background: 'var(--army-green)', color: 'white' }}>
                                        ✨ AI
                                    </span>
                                )}
                            </div>
                            <div className="text-xs" style={{ color: 'var(--text-muted)' }}>{action.desc}</div>
                        </div>
                    </Link>
                ))}
            </div>

            {/* AI Highlight Section */}
            <div
                className="bs-card p-6 mb-10"
                style={{ background: 'linear-gradient(135deg, var(--army-green-pale) 0%, #e6f7f4 100%)', border: '1px solid var(--border)' }}
            >
                <div className="flex flex-col md:flex-row items-center gap-6">
                    <div className="text-5xl">🤖</div>
                    <div className="flex-1 text-center md:text-left">
                        <h2 className="text-xl font-bold mb-2" style={{ color: 'var(--army-green-dark)' }}>
                            Meet Your AI Travel Assistant
                        </h2>
                        <p className="text-sm mb-4" style={{ color: 'var(--text-muted)' }}>
                            Ask in your language for route options, nearby stops, budget guidance, or reminders. Results identify when they use sample data.
                        </p>
                        <div className="flex flex-wrap gap-2 justify-center md:justify-start mb-4">
                            {['"Help me get to the hospital"', '"Find a cheap bus to Vizag"', '"Set reminder for 8 AM"', '"Check my budget"'].map(q => (
                                <Link key={q} to="/assistant" className="text-xs px-3 py-1.5 rounded-full font-medium" style={{ background: 'white', color: 'var(--army-green)', border: '1px solid var(--army-green)' }}>
                                    {q}
                                </Link>
                            ))}
                        </div>
                        <Link to="/assistant" className="btn-primary inline-flex">
                            <MessageCircle size={18} />
                            Open AI Assistant
                        </Link>
                    </div>
                </div>
            </div>

            {/* Features Grid */}
            <h2 className="text-xl font-bold text-center mb-6" style={{ color: 'var(--navy)' }}>
                {t('home.how_it_works')}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-10">
                {features.map((f, i) => (
                    <div key={i} className="bs-card p-5">
                        <div className="feature-icon w-11 h-11 rounded-xl flex items-center justify-center mb-3" style={{ background: f.bg, color: f.color }}>
                            {f.icon}
                        </div>
                        <div className="font-semibold text-sm mb-1" style={{ color: 'var(--navy)' }}>{f.title}</div>
                        <div className="text-xs" style={{ color: 'var(--text-muted)' }}>{f.desc}</div>
                    </div>
                ))}
            </div>

            {/* APSRTC Official Resources */}
            <div className="bs-card p-5">
                <h3 className="font-bold mb-3" style={{ color: 'var(--navy)' }}>{t('home.apsrtc_section')}</h3>
                <div className="flex flex-wrap gap-3">
                    <a
                        href="https://apsrtclivetrack.com/#/"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn-secondary text-sm"
                    >
                        <MapPinned size={16} />
                        {t('home.apsrtc_live')}
                        <ExternalLink size={14} />
                    </a>
                    <a
                        href="http://www.apsrtconline.in"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn-secondary text-sm"
                    >
                        <Ticket size={16} />
                        {t('home.apsrtc_book')}
                        <ExternalLink size={14} />
                    </a>
                </div>
                <p className="text-xs mt-3" style={{ color: 'var(--text-muted)' }}>
                    These links open the official APSRTC website in a new tab. Smart Yatra is independent and is not affiliated with or endorsed by APSRTC.
                </p>
            </div>
            <p className="mt-5 text-xs" style={{ color: 'var(--text-muted)' }}>
                Data transparency: Bus movement and some journey data in Demo Mode are simulated. Mapped stop information may come from OpenStreetMap. Official APSRTC services open through external links.
            </p>
            </div>
        </>
    );
}

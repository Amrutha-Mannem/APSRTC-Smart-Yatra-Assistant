import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useState } from 'react';
import { Bus, Map, MessageCircle, Wallet, Bell, Settings, Info, BarChart2, Menu, X, Home, Mic, ShieldAlert, Sun, Moon, Type } from 'lucide-react';
import { useAppStore } from '../store';
import { LANGUAGES } from '../i18n';

export default function Navbar() {
    const { t, i18n } = useTranslation();
    const location = useLocation();
    const {
        language, setLanguage,
        voiceNavActive, setVoiceNavActive,
        highContrast, setHighContrast,
        fontSize, setFontSize,
        activeSafetyTrip
    } = useAppStore();
    const [menuOpen, setMenuOpen] = useState(false);

    const handleLang = (code: string) => {
        setLanguage(code);
        i18n.changeLanguage(code);
    };

    const cycleFontSize = () => {
        if (fontSize === 'normal') setFontSize('large');
        else if (fontSize === 'large') setFontSize('xlarge');
        else setFontSize('normal');
    };

    const links = [
        { to: '/', icon: <Home size={16} />, label: t('nav.home') },
        { to: '/planner', icon: <Bus size={16} />, label: t('nav.planner') },
        { to: '/map', icon: <Map size={16} />, label: t('nav.map') },
        { to: '/assistant', icon: <MessageCircle size={16} />, label: t('nav.assistant'), highlight: true },
        { to: '/budget', icon: <Wallet size={16} />, label: t('nav.budget') },
        { to: '/reminders', icon: <ShieldAlert size={16} />, label: 'Safety & Alerts', badge: activeSafetyTrip ? 'Active' : undefined },
        { to: '/accessibility', icon: <Settings size={16} />, label: t('nav.accessibility') },
        { to: '/demo', icon: <BarChart2 size={16} />, label: 'Simulation & Status' },
        { to: '/about', icon: <Info size={16} />, label: t('nav.about') },
    ];

    return (
        <header
            role="banner"
            style={{
                background: highContrast ? '#000000' : 'var(--army-green-dark)',
                borderBottom: highContrast ? '2px solid #facc15' : '1px solid rgba(255,255,255,0.12)',
                position: 'sticky', top: 0, zIndex: 50,
                boxShadow: '0 4px 20px rgba(5,42,33,0.22)',
            }}
        >
            {/* Top Bar: Language Switcher Strip & Quick Accessibility Tools */}
            <div
                className="px-4 py-1.5 border-b flex flex-wrap items-center justify-between text-xs transition-colors"
                style={{
                    background: highContrast ? '#111827' : 'rgba(0, 0, 0, 0.22)',
                    borderColor: highContrast ? '#facc15' : 'rgba(255, 255, 255, 0.08)'
                }}
            >
                {/* Clearly Visible Language Selection Pills */}
                <div className="flex items-center gap-1.5 overflow-x-auto py-0.5" role="radiogroup" aria-label="Select preferred language">
                    <span className="text-[11px] font-semibold text-amber-300 uppercase tracking-wider mr-1 hidden sm:inline">
                        Language:
                    </span>
                    {LANGUAGES.map((l) => {
                        const isCurrent = language === l.code;
                        return (
                            <button
                                key={l.code}
                                type="button"
                                role="radio"
                                aria-checked={isCurrent}
                                onClick={() => handleLang(l.code)}
                                className={`px-2.5 py-1 rounded-full text-xs font-medium transition-all flex items-center gap-1 ${
                                    isCurrent
                                        ? 'bg-amber-400 text-emerald-950 font-bold shadow-sm scale-105 ring-1 ring-amber-300'
                                        : 'bg-white/10 text-white/90 hover:bg-white/20 hover:text-white'
                                }`}
                            >
                                <span aria-hidden="true">{l.flag}</span>
                                <span>{l.nativeLabel}</span>
                            </button>
                        );
                    })}
                </div>

                {/* Accessibility Bar: Voice Nav Toggle, High Contrast, Font Size, SOS */}
                <div className="flex items-center gap-2 mt-1 sm:mt-0">
                    {/* Voice Assistance Button (For Visually Impaired) */}
                    <button
                        type="button"
                        onClick={() => setVoiceNavActive(!voiceNavActive)}
                        className={`px-2.5 py-1 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-all ${
                            voiceNavActive
                                ? 'bg-amber-400 text-emerald-950 animate-pulse ring-2 ring-amber-200'
                                : 'bg-emerald-800 text-amber-200 hover:bg-emerald-700'
                        }`}
                        title="Voice Navigation (Recommended for visually impaired passengers)"
                        aria-pressed={voiceNavActive}
                    >
                        <Mic size={13} className={voiceNavActive ? 'animate-bounce' : ''} />
                        <span>{voiceNavActive ? 'Voice Active' : '🎙️ Voice Nav'}</span>
                    </button>

                    {/* High Contrast Mode */}
                    <button
                        type="button"
                        onClick={() => setHighContrast(!highContrast)}
                        className="px-2 py-1 rounded bg-white/10 hover:bg-white/20 text-white/90 text-xs flex items-center gap-1 transition-all"
                        title={highContrast ? 'Switch to Normal Contrast' : 'Switch to High Contrast (Yellow/Black)'}
                        aria-label="Toggle High Contrast Mode"
                    >
                        {highContrast ? <Sun size={13} className="text-amber-300" /> : <Moon size={13} />}
                        <span className="hidden md:inline">{highContrast ? 'Normal' : 'High Contrast'}</span>
                    </button>

                    {/* Font Size Scaling */}
                    <button
                        type="button"
                        onClick={cycleFontSize}
                        className="px-2 py-1 rounded bg-white/10 hover:bg-white/20 text-white/90 text-xs flex items-center gap-1 transition-all"
                        title={`Font size: ${fontSize}. Click to resize.`}
                        aria-label={`Change text size. Currently ${fontSize}`}
                    >
                        <Type size={13} />
                        <span className="uppercase text-[10px] font-bold">{fontSize === 'normal' ? 'A' : fontSize === 'large' ? 'A+' : 'A++'}</span>
                    </button>

                    {/* Emergency Safety SOS Shortcut */}
                    <Link
                        to="/reminders"
                        className="px-2.5 py-1 rounded-full bg-red-600 hover:bg-red-500 text-white font-bold text-xs flex items-center gap-1 transition-all shadow-sm"
                        title="Open Emergency Passenger Safety Shield"
                    >
                        <ShieldAlert size={13} />
                        <span>SOS</span>
                    </Link>
                </div>
            </div>

            {/* Main Navigation Bar */}
            <div className="max-w-7xl mx-auto px-4">
                <div className="flex items-center justify-between h-14">
                    {/* Brand Logo */}
                    <Link
                        to="/"
                        aria-label={t('app_name')}
                        className="flex items-center gap-3 font-bold text-sm tracking-tight text-white hover:opacity-95 transition-opacity"
                    >
                        <span
                            className="flex h-9 w-9 items-center justify-center rounded-xl shadow-md"
                            style={{ background: 'var(--saffron)', color: 'var(--army-green-dark)' }}
                        >
                            <Bus size={20} />
                        </span>
                        <div className="leading-none">
                            <span className="text-xs uppercase tracking-widest text-emerald-200 block font-semibold">APSRTC</span>
                            <span className="text-base font-extrabold text-white">Smart <span style={{ color: 'var(--saffron)' }}>Yatra</span></span>
                        </div>
                    </Link>

                    {/* Desktop Navigation Links */}
                    <nav className="hidden xl:flex items-center gap-1" aria-label="Primary navigation">
                        {links.map((link) => {
                            const isActive = location.pathname === link.to;
                            return (
                                <Link
                                    key={link.to}
                                    to={link.to}
                                    className={`nav-link relative ${isActive ? 'active' : ''} ${link.highlight ? 'font-bold' : ''}`}
                                    style={link.highlight && !isActive ? { color: 'var(--saffron)', fontWeight: 700 } : {}}
                                >
                                    {link.icon}
                                    <span>{link.label}</span>
                                    {link.highlight && (
                                        <span className="w-2 h-2 rounded-full animate-pulse" style={{ background: 'var(--saffron)' }} />
                                    )}
                                    {link.badge && (
                                        <span className="ml-1 px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-amber-400 text-emerald-950">
                                            {link.badge}
                                        </span>
                                    )}
                                </Link>
                            );
                        })}
                    </nav>

                    {/* Mobile Hamburger Menu Toggle */}
                    <div className="xl:hidden flex items-center gap-2">
                        <button
                            className="p-2 rounded-lg text-white hover:bg-white/10"
                            onClick={() => setMenuOpen(!menuOpen)}
                            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
                            aria-expanded={menuOpen}
                        >
                            {menuOpen ? <X size={22} /> : <Menu size={22} />}
                        </button>
                    </div>
                </div>

                {/* Mobile Menu Panel */}
                {menuOpen && (
                    <div className="xl:hidden pb-4 pt-2 border-t border-white/10 grid grid-cols-2 sm:grid-cols-3 gap-2" role="menu">
                        {links.map((link) => {
                            const isActive = location.pathname === link.to;
                            return (
                                <Link
                                    key={link.to}
                                    to={link.to}
                                    role="menuitem"
                                    className={`nav-link p-2.5 rounded-lg flex items-center gap-2 text-xs ${isActive ? 'active' : 'bg-white/5'}`}
                                    onClick={() => setMenuOpen(false)}
                                >
                                    {link.icon}
                                    <span className="font-medium truncate">{link.label}</span>
                                </Link>
                            );
                        })}
                    </div>
                )}
            </div>
        </header>
    );
}

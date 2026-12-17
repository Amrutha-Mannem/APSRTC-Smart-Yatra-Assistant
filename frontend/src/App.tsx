import { Routes, Route } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useEffect } from 'react';
import { useAppStore } from './store';
import Navbar from './components/Navbar';
import DemoBanner from './components/DemoBanner';
import VoiceNavigator from './components/VoiceNavigator';
import HomePage from './pages/HomePage';
import JourneyPlannerPage from './pages/JourneyPlannerPage';
import MapPage from './pages/MapPage';
import AssistantPage from './pages/AssistantPage';
import BudgetPage from './pages/BudgetPage';
import RemindersPage from './pages/RemindersPage';
import AccessibilityPage from './pages/AccessibilityPage';
import AboutPage from './pages/AboutPage';
import DemoPage from './pages/DemoPage';

export default function App() {
    const { i18n } = useTranslation();
    const { language, isDemoMode, highContrast, fontSize } = useAppStore();

    useEffect(() => {
        i18n.changeLanguage(language);
    }, [language, i18n]);

    const fontSizeClass = fontSize === 'large' ? 'text-lg' : fontSize === 'xlarge' ? 'text-xl' : 'text-base';

    return (
        <div
            className={`min-h-screen flex flex-col transition-colors ${fontSizeClass} ${highContrast ? 'high-contrast-mode' : ''}`}
            style={{
                background: highContrast ? '#050505' : 'var(--warm-white)',
                color: highContrast ? '#fef08a' : 'var(--navy)',
            }}
        >
            {isDemoMode && <DemoBanner />}
            <Navbar />
            <VoiceNavigator />
            <main className="flex-1">
                <Routes>
                    <Route path="/" element={<HomePage />} />
                    <Route path="/planner" element={<JourneyPlannerPage />} />
                    <Route path="/map" element={<MapPage />} />
                    <Route path="/assistant" element={<AssistantPage />} />
                    <Route path="/budget" element={<BudgetPage />} />
                    <Route path="/reminders" element={<RemindersPage />} />
                    <Route path="/accessibility" element={<AccessibilityPage />} />
                    <Route path="/about" element={<AboutPage />} />
                    <Route path="/demo" element={<DemoPage />} />
                    <Route path="*" element={<HomePage />} />
                </Routes>
            </main>
            <footer
                className="text-center text-xs py-3 px-4 transition-colors"
                style={{
                    color: highContrast ? '#fde047' : 'var(--text-muted)',
                    background: highContrast ? '#111827' : 'transparent',
                    borderTop: highContrast ? '1px solid #facc15' : '1px solid var(--border)'
                }}
            >
                APSRTC Smart Yatra Assistant — Independent accessibility & passenger guidance companion. Official APSRTC live portal: <a href="https://apsrtclivetrack.com/#/" target="_blank" rel="noopener noreferrer" className="underline font-bold">apsrtclivetrack.com</a>
            </footer>
        </div>
    );
}

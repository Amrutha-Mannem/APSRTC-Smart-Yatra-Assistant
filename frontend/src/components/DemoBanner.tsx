import { useAppStore } from '../store';
import { AlertTriangle } from 'lucide-react';

export default function DemoBanner() {
    const { isDemoMode, setDemoMode } = useAppStore();
    if (!isDemoMode) return null;
    return (
        <div className="demo-banner" role="alert" aria-live="polite">
            <AlertTriangle size={14} />
            <span>🎭 DEMO MODE — Bus movement and some journey data are simulated. Not an official APSRTC service.</span>
            <button
                onClick={() => setDemoMode(false)}
                className="ml-3 underline text-xs opacity-80 hover:opacity-100"
                style={{ background: 'none', border: 'none', color: 'var(--army-green-dark)', cursor: 'pointer' }}
                aria-label="Exit demo mode"
            >
                Exit
            </button>
        </div>
    );
}

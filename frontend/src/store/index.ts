import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { SafetyTrip } from '../lib/api';

interface Location { lat: number; lng: number; accuracy?: number; }
export interface ArrivalTarget { id: string; name: string; city: string; lat: number; lng: number; data_source: string; is_sample_data: boolean; }

interface AppState {
    // Language
    language: string;
    setLanguage: (lang: string) => void;
    // Session
    sessionId: string;
    // Location
    location: Location | null;
    locationStatus: 'idle' | 'requesting' | 'granted' | 'denied' | 'error';
    setLocation: (loc: Location | null) => void;
    setLocationStatus: (s: 'idle' | 'requesting' | 'granted' | 'denied' | 'error') => void;
    arrivalTarget: ArrivalTarget | null;
    setArrivalTarget: (target: ArrivalTarget | null) => void;
    // Demo mode
    isDemoMode: boolean;
    setDemoMode: (v: boolean) => void;
    // Budget
    budgetInr: number;
    setBudgetInr: (v: number) => void;
    // Preferences
    maxWalkM: number;
    setMaxWalkM: (v: number) => void;
    wheelchairAccess: boolean;
    setWheelchairAccess: (v: boolean) => void;
    // Accessibility & Visual controls
    highContrast: boolean;
    setHighContrast: (v: boolean) => void;
    fontSize: 'normal' | 'large' | 'xlarge';
    setFontSize: (v: 'normal' | 'large' | 'xlarge') => void;
    voiceNavActive: boolean;
    setVoiceNavActive: (v: boolean) => void;
    // Safety Trip (Dead-man switch)
    activeSafetyTrip: SafetyTrip | null;
    setActiveSafetyTrip: (trip: SafetyTrip | null) => void;
    // Chat
    chatMessages: { id: string; role: 'user' | 'assistant'; content: string; tool_steps?: unknown[]; timestamp: string }[];
    addChatMessage: (msg: Omit<AppState['chatMessages'][0], 'id' | 'timestamp'>) => void;
    clearChat: () => void;
}

const generateId = () => Math.random().toString(36).substring(2, 10);

export const useAppStore = create<AppState>()(
    persist(
        (set) => ({
            language: localStorage.getItem('bussaathi-lang') || 'en',
            setLanguage: (lang) => { set({ language: lang }); localStorage.setItem('bussaathi-lang', lang); },
            sessionId: generateId(),
            location: null,
            locationStatus: 'idle',
            setLocation: (loc) => set({ location: loc }),
            setLocationStatus: (s) => set({ locationStatus: s }),
            arrivalTarget: null,
            setArrivalTarget: (target) => set({ arrivalTarget: target }),
            isDemoMode: true,
            setDemoMode: (v) => set({ isDemoMode: v }),
            budgetInr: 500,
            setBudgetInr: (v) => set({ budgetInr: v }),
            maxWalkM: 1000,
            setMaxWalkM: (v) => set({ maxWalkM: v }),
            wheelchairAccess: false,
            setWheelchairAccess: (v) => set({ wheelchairAccess: v }),
            highContrast: false,
            setHighContrast: (v) => set({ highContrast: v }),
            fontSize: 'normal',
            setFontSize: (v) => set({ fontSize: v }),
            voiceNavActive: false,
            setVoiceNavActive: (v) => set({ voiceNavActive: v }),
            activeSafetyTrip: null,
            setActiveSafetyTrip: (trip) => set({ activeSafetyTrip: trip }),
            chatMessages: [],
            addChatMessage: (msg) => set((state) => ({
                chatMessages: [...state.chatMessages, { ...msg, id: generateId(), timestamp: new Date().toISOString() }]
            })),
            clearChat: () => set({ chatMessages: [] }),
        }),
        {
            name: 'bussaathi-store',
            partialize: (state) => ({
                language: state.language,
                budgetInr: state.budgetInr,
                maxWalkM: state.maxWalkM,
                wheelchairAccess: state.wheelchairAccess,
                isDemoMode: state.isDemoMode,
                arrivalTarget: state.arrivalTarget,
                highContrast: state.highContrast,
                fontSize: state.fontSize,
                activeSafetyTrip: state.activeSafetyTrip,
            }),
        }
    )
);

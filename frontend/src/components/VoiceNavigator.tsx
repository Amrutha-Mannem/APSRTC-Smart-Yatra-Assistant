import { useEffect, useRef, useState, useCallback } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Mic, MicOff, Volume2, VolumeX, X, HelpCircle, Navigation } from 'lucide-react';
import { useAppStore } from '../store';

type SpeechWindow = Window & {
    SpeechRecognition?: any;
    webkitSpeechRecognition?: any;
};

const speechLocales: Record<string, string> = {
    en: 'en-IN',
    te: 'te-IN',
    hi: 'hi-IN',
    ta: 'ta-IN',
    kn: 'kn-IN',
    ml: 'ml-IN',
};

export default function VoiceNavigator() {
    const { t, i18n } = useTranslation();
    const navigate = useNavigate();
    const location = useLocation();
    const { voiceNavActive, setVoiceNavActive, language, setLanguage } = useAppStore();

    const [isListening, setIsListening] = useState(false);
    const [isSpeaking, setIsSpeaking] = useState(false);
    const [lastTranscript, setLastTranscript] = useState('');
    const [statusMessage, setStatusMessage] = useState('');
    const [showHelp, setShowHelp] = useState(false);

    const recognitionRef = useRef<any>(null);
    const isSpeakingRef = useRef(false);

    // Speak helper
    const speak = useCallback((text: string, onEnd?: () => void) => {
        if (!('speechSynthesis' in window)) return;
        window.speechSynthesis.cancel();

        const requestedLocale = speechLocales[language] || 'en-IN';
        const voices = window.speechSynthesis.getVoices();
        const voice = voices.find(v => v.lang.toLowerCase() === requestedLocale.toLowerCase())
            || voices.find(v => v.lang.toLowerCase().startsWith(`${language.toLowerCase()}-`))
            || voices.find(v => v.lang.toLowerCase().startsWith('en-'));

        const cleanText = text.replace(/[*_#`[\]()]/g, '');
        const utterance = new SpeechSynthesisUtterance(cleanText);
        utterance.lang = requestedLocale;
        if (voice) utterance.voice = voice;
        utterance.rate = 1.0;

        utterance.onstart = () => {
            setIsSpeaking(true);
            isSpeakingRef.current = true;
        };
        utterance.onend = () => {
            setIsSpeaking(false);
            isSpeakingRef.current = false;
            onEnd?.();
        };
        utterance.onerror = () => {
            setIsSpeaking(false);
            isSpeakingRef.current = false;
        };

        window.speechSynthesis.speak(utterance);
    }, [language]);

    // Read current page aloud
    const readCurrentScreen = useCallback(() => {
        const heading = document.querySelector('h1')?.textContent || 'Current screen';
        const description = document.querySelector('header p, main p')?.textContent || '';
        const announceText = `${heading}. ${description}. You can speak a command or ask me to read details.`;
        speak(announceText);
    }, [speak]);

    // Handle voice commands
    const handleVoiceCommand = useCallback((rawText: string) => {
        const cmd = rawText.toLowerCase().trim();
        setLastTranscript(rawText);

        // Language switching
        if (cmd.includes('telugu') || cmd.includes('తెలుగు')) {
            setLanguage('te');
            i18n.changeLanguage('te');
            speak('తెలుగు భాషకు మార్చబడింది.');
            return;
        }
        if (cmd.includes('hindi') || cmd.includes('हिंदी')) {
            setLanguage('hi');
            i18n.changeLanguage('hi');
            speak('भाषा हिंदी में बदल दी गई है।');
            return;
        }
        if (cmd.includes('english') || cmd.includes('ఆంగ్లం')) {
            setLanguage('en');
            i18n.changeLanguage('en');
            speak('Language changed to English.');
            return;
        }

        // Screen reader command
        if (cmd.includes('read screen') || cmd.includes('read page') || cmd.includes('చదువు') || cmd.includes('पढ़ो') || cmd.includes('what is here')) {
            readCurrentScreen();
            return;
        }

        // Stop speaking
        if (cmd.includes('stop') || cmd.includes('quiet') || cmd.includes('silence') || cmd.includes('ఆపు') || cmd.includes('रुको')) {
            window.speechSynthesis.cancel();
            setIsSpeaking(false);
            return;
        }

        // Navigation commands
        if (cmd.includes('planner') || cmd.includes('plan') || cmd.includes('journey') || cmd.includes('ప్లానర్') || cmd.includes('यात्रा')) {
            navigate('/planner');
            speak('Navigating to Journey Planner. You can search routes, departure schedules, and bus fares.');
            return;
        }

        if (cmd.includes('map') || cmd.includes('stop') || cmd.includes('bus stop') || cmd.includes('నక్షా') || cmd.includes('నైపధ్యం') || cmd.includes('నక్షం')) {
            navigate('/map');
            speak('Navigating to Bus Map. Showing nearby mapped stops and live moving GPS buses.');
            return;
        }

        if (cmd.includes('assistant') || cmd.includes('ask') || cmd.includes('chat') || cmd.includes('help') || cmd.includes('సహాయం') || cmd.includes('మదత్')) {
            navigate('/assistant');
            speak('Navigating to Smart Yatra Assistant. Ask me anything about missed buses, travel plans, or budget.');
            return;
        }

        if (cmd.includes('budget') || cmd.includes('expense') || cmd.includes('ఖర్చు') || cmd.includes('బడ్జెట్')) {
            navigate('/budget');
            speak('Navigating to Travel Budget and Expense Tracker.');
            return;
        }

        if (cmd.includes('emergency') || cmd.includes('safety') || cmd.includes('alert') || cmd.includes('sos') || cmd.includes('రక్షణ') || cmd.includes('రిమైండర్')) {
            navigate('/reminders');
            speak('Navigating to Passenger Safety Shield and Emergency Alert switch.');
            return;
        }

        if (cmd.includes('accessibility') || cmd.includes('letter') || cmd.includes('mail') || cmd.includes('helpline') || cmd.includes('సౌకర్యాలు')) {
            navigate('/accessibility');
            speak('Navigating to Accessibility and Official Helpline Mail Generator.');
            return;
        }

        if (cmd.includes('demo') || cmd.includes('status') || cmd.includes('simulate') || cmd.includes('సిమ్యులేషన్')) {
            navigate('/demo');
            speak('Navigating to Live Fleet Operations and Simulation Hub.');
            return;
        }

        if (cmd.includes('home') || cmd.includes('హోమ్') || cmd.includes('ముఖ్య')) {
            navigate('/');
            speak('Navigating to Home page.');
            return;
        }

        // Default: If unrecognized, prompt user
        speak(`I heard: "${rawText}". Say "Read screen", "Go to Planner", "Open Map", "Emergency Alert", or "Help" for options.`);
    }, [i18n, navigate, readCurrentScreen, setLanguage, speak]);

    // Start recognition
    const startListening = useCallback(() => {
        const speechWin = window as SpeechWindow;
        const SpeechRec = speechWin.SpeechRecognition || speechWin.webkitSpeechRecognition;

        if (!SpeechRec) {
            setStatusMessage('Voice recognition is not supported in this browser. Please use Google Chrome or Edge.');
            return;
        }

        try {
            recognitionRef.current?.stop();
            const rec = new SpeechRec();
            rec.continuous = true;
            rec.interimResults = false;
            rec.lang = speechLocales[language] || 'en-IN';

            rec.onstart = () => {
                setIsListening(true);
                setStatusMessage('Listening for your voice command… Speak now.');
            };

            rec.onresult = (event: any) => {
                const current = event.resultIndex;
                const transcript = event.results[current][0].transcript;
                if (transcript) {
                    handleVoiceCommand(transcript);
                }
            };

            rec.onerror = (e: any) => {
                if (e.error !== 'no-speech') {
                    setIsListening(false);
                    setStatusMessage(`Microphone: ${e.error}`);
                }
            };

            rec.onend = () => {
                // If voice navigation is still active, restart after speaking ends
                if (voiceNavActive && !isSpeakingRef.current) {
                    try { rec.start(); } catch {}
                } else {
                    setIsListening(false);
                }
            };

            recognitionRef.current = rec;
            rec.start();
        } catch {
            setIsListening(false);
        }
    }, [handleVoiceCommand, language, voiceNavActive]);

    // Toggle voice nav activation
    useEffect(() => {
        if (voiceNavActive) {
            startListening();
            speak('Voice Navigation is active. You can speak commands to navigate through all features. Say "Read screen" anytime to hear the page content.');
        } else {
            recognitionRef.current?.stop();
            window.speechSynthesis?.cancel();
            setIsListening(false);
            setIsSpeaking(false);
        }
        return () => {
            recognitionRef.current?.stop();
            window.speechSynthesis?.cancel();
        };
    }, [voiceNavActive, speak, startListening]);

    // Announce page changes if voiceNav is active
    useEffect(() => {
        if (voiceNavActive) {
            const pageName = location.pathname === '/' ? 'Home' : location.pathname.replace('/', '').toUpperCase();
            speak(`Entered ${pageName} page.`);
        }
    }, [location.pathname, voiceNavActive, speak]);

    if (!voiceNavActive) return null;

    return (
        <aside
            role="region"
            aria-label="Voice Navigation Assistant"
            className="fixed bottom-4 left-4 right-4 md:left-auto md:right-6 md:w-96 z-50 p-4 rounded-2xl shadow-2xl transition-all border backdrop-blur-md"
            style={{
                background: 'rgba(6, 74, 59, 0.96)',
                borderColor: 'var(--saffron)',
                color: 'white',
            }}
        >
            <div className="flex items-center justify-between gap-3 mb-2">
                <div className="flex items-center gap-2">
                    <span className="relative flex h-3 w-3">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-3 w-3 bg-amber-500"></span>
                    </span>
                    <span className="font-bold text-sm tracking-wide text-amber-300 flex items-center gap-1.5">
                        <Navigation size={15} /> Voice Navigation
                    </span>
                </div>
                <div className="flex items-center gap-1">
                    <button
                        onClick={() => setShowHelp(!showHelp)}
                        className="p-1 rounded text-white/80 hover:text-white"
                        title="Voice commands help"
                        aria-label="Show voice commands help"
                    >
                        <HelpCircle size={16} />
                    </button>
                    <button
                        onClick={() => {
                            window.speechSynthesis?.cancel();
                            setIsSpeaking(false);
                        }}
                        className="p-1 rounded text-white/80 hover:text-white"
                        title="Silence voice"
                        aria-label="Silence speech"
                    >
                        {isSpeaking ? <Volume2 size={16} className="text-amber-400 animate-pulse" /> : <VolumeX size={16} />}
                    </button>
                    <button
                        onClick={() => setVoiceNavActive(false)}
                        className="p-1 rounded text-white/80 hover:text-white"
                        title="Close voice navigation"
                        aria-label="Close voice navigation"
                    >
                        <X size={16} />
                    </button>
                </div>
            </div>

            <div className="text-xs text-emerald-100 flex items-center gap-2 py-1">
                {isListening ? (
                    <span className="inline-flex items-center gap-1 text-emerald-300 font-semibold">
                        <Mic size={14} className="animate-pulse" /> Listening…
                    </span>
                ) : (
                    <span className="inline-flex items-center gap-1 text-amber-200">
                        <MicOff size={14} /> Paused
                    </span>
                )}
                <span className="truncate">{lastTranscript ? `"${lastTranscript}"` : statusMessage || 'Speak anytime…'}</span>
            </div>

            <div className="mt-2.5 pt-2 border-t border-white/10 flex items-center justify-between gap-2 text-xs">
                <button
                    onClick={readCurrentScreen}
                    className="flex-1 py-1.5 px-2 rounded-lg font-medium text-center bg-white/10 hover:bg-white/20 transition-all flex items-center justify-center gap-1"
                >
                    <Volume2 size={13} /> Read Screen
                </button>
                <button
                    onClick={() => {
                        if (isListening) {
                            recognitionRef.current?.stop();
                            setIsListening(false);
                        } else {
                            startListening();
                        }
                    }}
                    className="flex-1 py-1.5 px-2 rounded-lg font-medium text-center bg-amber-500 hover:bg-amber-400 text-emerald-950 transition-all flex items-center justify-center gap-1"
                >
                    {isListening ? <MicOff size={13} /> : <Mic size={13} />}
                    {isListening ? 'Mute Mic' : 'Start Mic'}
                </button>
            </div>

            {showHelp && (
                <div className="mt-3 p-2.5 rounded-lg bg-black/40 text-[11px] leading-relaxed border border-white/10 text-white/90">
                    <p className="font-bold text-amber-300 mb-1">Try speaking any of these commands:</p>
                    <ul className="list-disc pl-4 space-y-0.5">
                        <li><strong>"Read screen"</strong> — Reads this page aloud</li>
                        <li><strong>"Go to Planner"</strong> — Finds bus routes & fares</li>
                        <li><strong>"Open Map"</strong> — Bus stops & live moving buses</li>
                        <li><strong>"Ask Assistant"</strong> — Missed buses & budget</li>
                        <li><strong>"Emergency Alert"</strong> — Safety dead-man switch</li>
                        <li><strong>"Switch to Telugu" / "తెలుగు"</strong></li>
                        <li><strong>"Stop"</strong> — Cancels speech</li>
                    </ul>
                </div>
            )}
        </aside>
    );
}

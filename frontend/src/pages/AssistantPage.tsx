import { FormEvent, lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Mic, MicOff, MessageCircle, Send, Trash2, Volume2, VolumeX, Zap, Sparkles, Bike, Car, WalletCards, ShieldAlert, ArrowRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import { chatWithAssistant } from '../lib/api';
import { useAppStore } from '../store';

const ReactMarkdown = lazy(() => import('react-markdown'));

type RecognitionResult = { 0: { transcript: string } };
type RecognitionEvent = { results: ArrayLike<RecognitionResult> };
type RecognitionLike = {
    lang: string;
    interimResults: boolean;
    continuous: boolean;
    onresult: ((event: RecognitionEvent) => void) | null;
    onerror: ((event: { error: string }) => void) | null;
    onend: (() => void) | null;
    start: () => void;
    stop: () => void;
};
type RecognitionConstructor = new () => RecognitionLike;
type SpeechWindow = Window & {
    SpeechRecognition?: RecognitionConstructor;
    webkitSpeechRecognition?: RecognitionConstructor;
};

const speechLocales: Record<string, string> = {
    en: 'en-IN',
    te: 'te-IN',
    hi: 'hi-IN',
    ta: 'ta-IN',
    kn: 'kn-IN',
    ml: 'ml-IN',
};

function getRecognitionConstructor() {
    const speechWindow = window as SpeechWindow;
    return speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition;
}

const SUGGESTED_PROMPTS = [
    {
        label: '⚡ Missed Bus to Guntur',
        prompt: 'I missed my bus from Vijayawada to Guntur. I urgently need to reach by 10 AM, what are my alternative options like Rapido or next bus?',
    },
    {
        label: '💰 Proactive Budget Plan',
        prompt: 'Help me plan my travel budget for this month. What concessions does APSRTC offer?',
    },
    {
        label: '🛵 Rapido vs Bus to Airport',
        prompt: 'I missed my bus from Vijayawada to Gannavaram Airport. Can I book a Rapido bike taxi and how much does it cost?',
    },
    {
        label: '♿ Senior & PwD Concessions',
        prompt: 'What are the official APSRTC concessions for senior citizens and disabled passengers?',
    },
    {
        label: '🚨 Emergency Passenger Safety',
        prompt: 'How does the emergency contact dead-man switch alert feature work when I travel?',
    },
];

export default function AssistantPage() {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const { chatMessages, addChatMessage, clearChat, sessionId, language, location, budgetInr } = useAppStore();
    const [message, setMessage] = useState('');
    const [sending, setSending] = useState(false);
    const [error, setError] = useState('');
    const [voiceNotice, setVoiceNotice] = useState('');
    const [isListening, setIsListening] = useState(false);
    const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);
    const [voiceAvailable, setVoiceAvailable] = useState<boolean | null>(null);
    const bottomRef = useRef<HTMLDivElement>(null);
    const recognitionRef = useRef<RecognitionLike | null>(null);

    useEffect(() => {
        setVoiceAvailable(Boolean(getRecognitionConstructor()));
        return () => {
            recognitionRef.current?.stop();
            window.speechSynthesis?.cancel();
        };
    }, []);

    const speakText = (id: string, content: string, onEnd?: () => void) => {
        if (speakingMessageId === id) {
            window.speechSynthesis.cancel();
            setSpeakingMessageId(null);
            return false;
        }
        if (!('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined') {
            setVoiceNotice(t('assistant.speech_unsupported'));
            return false;
        }

        window.speechSynthesis.cancel();
        const requestedLocale = speechLocales[language] ?? 'en-IN';
        const voices = window.speechSynthesis.getVoices();
        const voice = voices.find(item => item.lang.toLowerCase() === requestedLocale.toLowerCase())
            ?? voices.find(item => item.lang.toLowerCase().startsWith(`${language.toLowerCase()}-`));

        const spokenText = content
            .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
            .replace(/[*_`#>⚡🛵🚖🛺🚆💰📍📅🎓👉]/g, '');
        const utterance = new SpeechSynthesisUtterance(spokenText);
        utterance.lang = requestedLocale;
        if (voice) utterance.voice = voice;
        utterance.onend = () => {
            setSpeakingMessageId(null);
            onEnd?.();
        };
        utterance.onerror = () => {
            setSpeakingMessageId(null);
            setVoiceNotice(t('assistant.speech_unsupported'));
        };
        setVoiceNotice('');
        setSpeakingMessageId(id);
        window.speechSynthesis.speak(utterance);
        return true;
    };

    const sendMessage = async (messageText: string, speakReply = false) => {
        const text = messageText.trim();
        if (!text || sending) return;
        const accessibilityPageIntent = /\b(?:open|go to|take me to|show|change|update)\b.{0,36}\b(?:accessibility|wheelchair settings|accessibility settings)\b|\baccessibility settings\b/i.test(text);
        setMessage('');
        setError('');
        addChatMessage({ role: 'user', content: text });
        setSending(true);
        try {
            const result = await chatWithAssistant({
                message: text,
                history: chatMessages.slice(-10).map(item => ({ role: item.role, content: item.content })),
                session_id: sessionId,
                language,
                context: { passenger_location: location, budget: { total: budgetInr } },
            });
            addChatMessage({ role: 'assistant', content: result.response, tool_steps: result.tool_steps });
            const createdReminder = result.tool_steps.some(step => step.tool === 'create_journey_reminder' && step.status === 'success');
            const usedAccessibility = result.tool_steps.some(step => step.tool === 'search_accessibility_guidance' && step.status === 'success');
            const sectionPath = createdReminder
                ? '/reminders'
                : usedAccessibility || accessibilityPageIntent
                    ? '/accessibility'
                    : null;
            if (speakReply) {
                const plannerPath = result.response.match(/\]\((\/planner(?:\?[^)]+)?)\)/)?.[1];
                if (plannerPath) {
                    const separator = plannerPath.includes('?') ? '&' : '?';
                    const voicePlannerPath = `${plannerPath}${separator}voice=1&language=${encodeURIComponent(language)}`;
                    const spoke = speakText('voice-assistant', result.response, () => navigate(voicePlannerPath));
                    if (!spoke) navigate(voicePlannerPath);
                } else if (sectionPath) {
                    const spoken = speakText('voice-assistant', result.response, () => navigate(sectionPath));
                    if (!spoken) navigate(sectionPath);
                } else {
                    speakText('voice-assistant', result.response);
                }
            } else if (sectionPath) {
                navigate(sectionPath);
            }
        } catch {
            setError('The assistant could not connect. Your message is still in this chat; please try again.');
        } finally {
            setSending(false);
            requestAnimationFrame(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }));
        }
    };

    const send = (event: FormEvent) => {
        event.preventDefault();
        void sendMessage(message);
    };

    const toggleVoiceInput = (voiceFirst = false) => {
        if (isListening) {
            recognitionRef.current?.stop();
            return;
        }

        const Recognition = getRecognitionConstructor();
        if (!Recognition) {
            setVoiceNotice(t('assistant.voice_unsupported'));
            return;
        }

        setVoiceNotice('');
        const recognition = new Recognition();
        recognition.lang = speechLocales[language] ?? 'en-IN';
        recognition.continuous = false;
        recognition.interimResults = false;
        recognition.onresult = event => {
            const transcript = Array.from(event.results)
                .map(result => result[0]?.transcript ?? '')
                .join(' ')
                .trim();
            if (!transcript) return;
            if (voiceFirst) void sendMessage(transcript, true);
            else setMessage(current => `${current.trim()} ${transcript}`.trim());
        };
        recognition.onerror = () => {
            setIsListening(false);
            setVoiceNotice(t('assistant.voice_error'));
        };
        recognition.onend = () => setIsListening(false);

        try {
            recognitionRef.current = recognition;
            recognition.start();
            setIsListening(true);
        } catch {
            setIsListening(false);
            setVoiceNotice(t('assistant.voice_error'));
        }
    };

    const toggleReadAloud = (id: string, content: string) => {
        if (speakingMessageId === id) {
            window.speechSynthesis.cancel();
            setSpeakingMessageId(null);
            return;
        }
        speakText(id, content);
    };

    const handleVoiceAssistant = () => {
        if (speakingMessageId === 'voice-assistant') {
            window.speechSynthesis.cancel();
            setSpeakingMessageId(null);
            return;
        }
        toggleVoiceInput(true);
    };

    return (
        <section className="max-w-4xl mx-auto px-4 py-8 flex flex-col" style={{ minHeight: 'calc(100vh - 150px)' }}>
            <header className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                    <div className="flex items-center gap-2 mb-1">
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-emerald-100 text-emerald-800">
                            AI Passenger Copilot
                        </span>
                        <span className="text-xs text-stone-500 font-medium">Multimodal Missed Bus & Budget Planning</span>
                    </div>
                    <h1 className="text-3xl font-extrabold" style={{ color: 'var(--navy)' }}>Smart Yatra Assistant</h1>
                    <p className="text-sm mt-0.5" style={{ color: 'var(--text-muted)' }}>
                        Intelligent guidance for missed buses, urgent Rapido/cab alternatives, budget planning, and travel concessions.
                    </p>
                </div>
                <button
                    className="btn-ghost flex items-center gap-1.5 text-xs text-stone-500 hover:text-red-700"
                    onClick={clearChat}
                    title="Clear conversation"
                    aria-label="Clear conversation"
                >
                    <Trash2 size={16} /> Clear Chat
                </button>
            </header>

            {/* Quick Suggested Prompts Carousel */}
            <div className="mb-4">
                <span className="text-xs font-semibold text-stone-500 mb-1.5 block flex items-center gap-1">
                    <Sparkles size={13} className="text-amber-500" /> Try Asking:
                </span>
                <div className="flex flex-wrap gap-2">
                    {SUGGESTED_PROMPTS.map((p, idx) => (
                        <button
                            key={idx}
                            type="button"
                            onClick={() => void sendMessage(p.prompt)}
                            disabled={sending}
                            className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-white hover:bg-emerald-50 hover:border-emerald-600 border border-stone-200 text-stone-800 shadow-xs transition-all text-left"
                        >
                            {p.label}
                        </button>
                    ))}
                </div>
            </div>

            {/* Voice Assistant Call to Action Bar */}
            <button
                className={`voice-assistant-cta mb-4 shadow-md ${isListening ? 'is-listening' : ''}`}
                type="button"
                onClick={handleVoiceAssistant}
                disabled={sending}
                aria-label={isListening ? t('assistant.voice_stop') : speakingMessageId === 'voice-assistant' ? t('assistant.stop_speaking') : t('assistant.voice_assistant_button')}
                aria-pressed={isListening || speakingMessageId === 'voice-assistant'}
            >
                <span className="voice-assistant-cta-icon">{isListening ? <MicOff size={28} /> : <Mic size={28} />}</span>
                <span className="voice-assistant-cta-copy">
                    <strong>{sending ? 'Assistant is analyzing options...' : isListening ? 'Listening… speak your query now' : speakingMessageId === 'voice-assistant' ? 'Stop Speaking' : 'Tap to Speak (Voice Assisted)'}</strong>
                    <small>Speak your question in English, Telugu, Hindi, Tamil or Kannada</small>
                </span>
                <span className="voice-assistant-cta-action">{isListening ? <MicOff size={20} /> : <Mic size={20} />}</span>
            </button>

            {/* Chat Messages Container */}
            <div className="bs-card flex-1 p-4 sm:p-6 shadow-md overflow-y-auto" style={{ minHeight: '380px' }} aria-live="polite">
                {chatMessages.length === 0 ? (
                    <div className="grid min-h-64 place-content-center text-center p-6">
                        <div className="h-16 w-16 mx-auto mb-3 rounded-2xl bg-emerald-100 text-emerald-800 grid place-items-center">
                            <MessageCircle size={32} />
                        </div>
                        <h2 className="font-bold text-lg text-stone-900">How can I assist your journey today?</h2>
                        <p className="mt-1 text-sm text-stone-500 max-w-md mx-auto">
                            Ask about: "I missed my bus from Vijayawada to Guntur", "Plan my monthly budget", "Book a Rapido bike taxi", or "Show wheelchair accessible buses".
                        </p>
                    </div>
                ) : chatMessages.map(item => (
                    <div key={item.id} className={`mb-5 ${item.role === 'user' ? 'chat-bubble-user' : 'chat-bubble-assistant'}`}>
                        {item.role === 'assistant' ? (
                            <div className="assistant-markdown prose prose-sm max-w-none">
                                <Suspense fallback={<p>Preparing response...</p>}>
                                    <ReactMarkdown components={{
                                        a: ({ href, children }) => href?.startsWith('/planner')
                                            ? <RouterLink to={href} className="inline-flex items-center gap-1 font-bold text-emerald-700 underline">{children} <ArrowRight size={13} /></RouterLink>
                                            : <a href={href} target="_blank" rel="noreferrer" className="text-emerald-700 underline font-semibold">{children}</a>,
                                    }}>{item.content}</ReactMarkdown>
                                </Suspense>
                            </div>
                        ) : (
                            <p className="whitespace-pre-wrap font-medium">{item.content}</p>
                        )}

                        {/* Read Aloud Button */}
                        {item.role === 'assistant' && (
                            <div className="flex items-center gap-2 mt-2 pt-2 border-t border-stone-100">
                                <button
                                    className="btn-ghost !min-h-7 !px-2.5 !py-1 text-xs text-stone-500 hover:text-emerald-800 flex items-center gap-1"
                                    type="button"
                                    aria-label={speakingMessageId === item.id ? t('assistant.stop_speaking') : t('assistant.read_aloud')}
                                    onClick={() => toggleReadAloud(item.id, item.content)}
                                >
                                    {speakingMessageId === item.id ? <VolumeX size={14} className="text-amber-600" /> : <Volume2 size={14} />}
                                    <span>{speakingMessageId === item.id ? 'Stop Speech' : 'Listen / Read Aloud'}</span>
                                </button>
                            </div>
                        )}

                        {/* Agent Tool Steps Telemetry */}
                        {item.role === 'assistant' && Array.isArray(item.tool_steps) && item.tool_steps.length > 0 && (
                            <details className="mt-3 text-xs bg-stone-50 p-2.5 rounded-lg border border-stone-200">
                                <summary className="cursor-pointer font-semibold text-stone-700 flex items-center justify-between">
                                    <span>⚙️ Agentic reasoning ({item.tool_steps.length} tool steps)</span>
                                    <span className="text-[10px] text-emerald-700 font-bold uppercase">Observed</span>
                                </summary>
                                <pre className="mt-2 overflow-auto whitespace-pre-wrap text-[11px] text-stone-600 bg-white p-2 rounded border border-stone-200">
                                    {JSON.stringify(item.tool_steps, null, 2)}
                                </pre>
                            </details>
                        )}
                    </div>
                ))}
                {sending && (
                    <div className="text-sm font-semibold flex items-center gap-2 py-3" style={{ color: 'var(--teal)' }}>
                        <span className="animate-spin text-lg">⏳</span> Smart Yatra Assistant is calculating travel alternatives...
                    </div>
                )}
                <div ref={bottomRef} />
            </div>

            {error && <p className="mt-2 text-sm text-red-700 bg-red-50 p-2.5 rounded-lg border border-red-200" role="alert">{error}</p>}

            {/* Input Composer */}
            <form onSubmit={send} className="assistant-composer mt-3 flex items-end gap-2">
                <label className="sr-only" htmlFor="assistant-message">Message</label>
                <textarea
                    id="assistant-message"
                    className="bs-input resize-y shadow-xs"
                    rows={2}
                    value={message}
                    onChange={e => setMessage(e.target.value)}
                    placeholder="Type or speak: 'I missed my bus to Guntur', 'Calculate Rapido fare', 'Plan budget'..."
                    onKeyDown={e => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                            e.preventDefault();
                            e.currentTarget.form?.requestSubmit();
                        }
                    }}
                />
                <button
                    className="btn-primary h-12 w-12 !w-12 shrink-0 justify-center !p-0 shadow-md"
                    type="submit"
                    disabled={sending || !message.trim()}
                    aria-label="Send message"
                >
                    <Send size={18} />
                </button>
            </form>

            {(isListening || voiceNotice || voiceAvailable === false) && (
                <p className="mt-2 text-xs" style={{ color: voiceNotice ? '#9a3412' : 'var(--text-muted)' }} role="status" aria-live="polite">
                    {voiceNotice || (isListening ? t('assistant.voice_listening') : t('assistant.voice_unsupported'))}
                </p>
            )}

            <p className="mt-2 text-xs text-stone-500">
                Data Notice: Suggestions combine real AP routes, official fare benchmarks (Palle Velugu ₹0.60/km, Express ₹0.85/km), and multi-modal estimates. Always verify live departure board at depot.
            </p>
        </section>
    );
}
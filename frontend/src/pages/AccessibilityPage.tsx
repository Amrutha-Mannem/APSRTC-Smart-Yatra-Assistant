import { FormEvent, useState } from 'react';
import { Accessibility, Check, Clipboard, Download, ExternalLink, FileText, Ticket, Phone, Mail, Share2, HelpCircle, ShieldCheck, HeartHandshake } from 'lucide-react';
import { useAppStore } from '../store';

const APSRTC_HELPLINES = [
    {
        title: '24/7 Central Call Center & Enquiry',
        phone: '1800-200-2000',
        phoneAlt: '0866-2570005',
        email: 'customercare@apsrtc.gov.in',
        desc: 'Bus timings, platform inquiry, route information, and immediate travel help',
    },
    {
        title: 'Official Grievance & Passenger Support',
        email: 'customercare@apsrtc.gov.in',
        phone: '0866-2570005',
        desc: 'Formal complaints, overcharging, bus cleanliness, staff conduct, and refunds',
    },
    {
        title: 'AP Women Safety & Disha Helpline',
        phone: '1091',
        phoneAlt: '112',
        email: 'disha.helpline@ap.gov.in',
        desc: 'Emergency passenger safety, night travel assistance, and immediate police response',
    },
    {
        title: 'Online Reservation & Pass Support',
        email: 'online.support@apsrtc.gov.in',
        phone: '0866-2570006',
        desc: 'E-ticket cancellation, transaction failure, student/senior citizen concession pass verification',
    },
];

const REGIONAL_DEPOT_OFFICES = [
    { region: 'Vijayawada Region (PNBS)', phone: '0866-2574411', email: 'rm_vja@apsrtc.gov.in' },
    { region: 'Visakhapatnam Region (DBS)', phone: '0891-2746400', email: 'rm_vsp@apsrtc.gov.in' },
    { region: 'Tirupati Central Region', phone: '0877-2289900', email: 'rm_tpt@apsrtc.gov.in' },
    { region: 'Guntur Region (NTR)', phone: '0863-2234000', email: 'rm_gnt@apsrtc.gov.in' },
    { region: 'Kurnool Region', phone: '08518-220022', email: 'rm_knl@apsrtc.gov.in' },
];

export default function AccessibilityPage() {
    const { maxWalkM, setMaxWalkM, wheelchairAccess, setWheelchairAccess, highContrast, setHighContrast } = useAppStore();
    const [saved, setSaved] = useState(false);

    // Request Generator State
    const [targetDepartment, setTargetDepartment] = useState('customercare@apsrtc.gov.in');
    const [targetDeptLabel, setTargetDeptLabel] = useState('APSRTC Customer Care & Official Grievances');
    const [passengerName, setPassengerName] = useState('');
    const [passengerPhone, setPassengerPhone] = useState('');
    const [accessNeed, setAccessNeed] = useState('wheelchair assistance and low-floor bus boarding');
    const [origin, setOrigin] = useState('');
    const [destination, setDestination] = useState('');
    const [travelDate, setTravelDate] = useState('');
    const [busServiceNo, setBusServiceNo] = useState('');
    const [assistanceDetails, setAssistanceDetails] = useState('I require ramp assistance with boarding/alighting and reserved seat accommodation for a passenger with disability.');
    const [requestDraft, setRequestDraft] = useState('');
    const [emailSubject, setEmailSubject] = useState('');
    const [draftNotice, setDraftNotice] = useState('');

    const submit = (event: FormEvent) => {
        event.preventDefault();
        setSaved(true);
        window.setTimeout(() => setSaved(false), 2200);
    };

    const handleDeptChange = (email: string, label: string) => {
        setTargetDepartment(email);
        setTargetDeptLabel(label);
    };

    const generateRequest = (event: FormEvent) => {
        event.preventDefault();
        const passenger = passengerName.trim() || '[Passenger Name]';
        const phone = passengerPhone.trim() || '[Phone Number]';
        const refId = `APSRTC-REQ-${Date.now().toString().slice(-6)}`;
        const subject = `APSRTC Travel Assistance & Accessibility Request [Ref: ${refId}] - ${passenger}`;
        setEmailSubject(subject);

        const tripDesc = origin.trim() && destination.trim()
            ? `Planned Journey: From ${origin.trim()} to ${destination.trim()}${travelDate ? ` on ${travelDate}` : ''}${busServiceNo ? ` (Service: ${busServiceNo.trim()})` : ''}.`
            : 'Planned Journey: Upcoming travel on APSRTC transit services.';

        const letterText = [
            `OFFICIAL PASSENGER ASSISTANCE & GRIEVANCE REQUEST`,
            `Reference No: ${refId}`,
            `Date: ${new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'long', year: 'numeric' })}`,
            `To: The Regional Manager / Customer Care Officer`,
            `APSRTC — ${targetDeptLabel}`,
            `Official Helpline Email: ${targetDepartment}`,
            ``,
            `Subject: ${subject}`,
            ``,
            `Respected Officer,`,
            ``,
            `I am submitting this formal request on behalf of ${passenger} (Contact: ${phone}).`,
            `Accessibility / Assistance Category: ${accessNeed}.`,
            tripDesc,
            ``,
            `Specific Assistance Required:`,
            `${assistanceDetails.trim()}`,
            ``,
            `In accordance with the Rights of Persons with Disabilities Act and APSRTC passenger assistance guidelines, I kindly request:`,
            `1. Confirmation of accessible low-floor bus availability or boarding ramp assistance at the departure platform.`,
            `2. Allocation or priority booking of reserved accessible seating for the passenger (and escort if applicable).`,
            `3. Contact details or notification to the station controller/conductor on duty for this service.`,
            ``,
            `Please confirm the procedures and any advance reporting notice required at the bus station.`,
            ``,
            `Thank you for your assistance and support.`,
            ``,
            `Yours sincerely,`,
            `${passenger}`,
            `Phone: ${phone}`,
            ``,
            `[Generated via APSRTC Smart Yatra Passenger Companion — Reference: ${refId}]`,
        ].join('\n');

        setRequestDraft(letterText);
        setDraftNotice(`Official draft created for ${targetDepartment}. You can now send directly via your Mail app or copy the text.`);
    };

    const openMailApp = () => {
        if (!requestDraft) return;
        const mailtoUrl = `mailto:${encodeURIComponent(targetDepartment)}?subject=${encodeURIComponent(emailSubject)}&body=${encodeURIComponent(requestDraft)}`;
        window.open(mailtoUrl, '_blank');
    };

    const openWhatsApp = () => {
        if (!requestDraft) return;
        const text = encodeURIComponent(`*${emailSubject}*\n\n${requestDraft}`);
        window.open(`https://wa.me/918662570005?text=${text}`, '_blank');
    };

    const copyDraft = async () => {
        if (!requestDraft) return;
        try {
            await navigator.clipboard.writeText(requestDraft);
            setDraftNotice('Draft copied to clipboard! Ready to paste into email or grievance portal.');
        } catch {
            setDraftNotice('Copy is unavailable in this browser. Please select and copy the text box below.');
        }
    };

    const downloadDraft = () => {
        if (!requestDraft) return;
        const url = URL.createObjectURL(new Blob([requestDraft], { type: 'text/plain;charset=utf-8' }));
        const link = document.createElement('a');
        link.href = url;
        link.download = `APSRTC-Accessibility-Request-${Date.now()}.txt`;
        link.click();
        URL.revokeObjectURL(url);
    };

    return (
        <section className="max-w-4xl mx-auto px-4 py-8">
            <header className="mb-6">
                <div className="flex items-center gap-2 mb-1">
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-emerald-100 text-emerald-800">
                        Accessibility & Helplines
                    </span>
                    <span className="text-xs text-stone-500 font-medium">Passenger Rights & Official Assistance</span>
                </div>
                <h1 className="text-3xl font-extrabold" style={{ color: 'var(--navy)' }}>Accessibility & Helpline Desk</h1>
                <p className="mt-1 text-sm" style={{ color: 'var(--text-muted)' }}>
                    Set your accessibility preferences, view official 24/7 APSRTC helplines, and generate formal assistance requests that reach the correct officers.
                </p>
            </header>

            {/* Travel Accessibility Preferences Card */}
            <form onSubmit={submit} className="bs-card divide-y p-5 shadow-sm" style={{ borderColor: 'var(--border)' }}>
                <div className="pb-5">
                    <span className="bs-label">Maximum Comfortable Walking Distance</span>
                    <span className="mt-2 flex items-center gap-3">
                        <input
                            className="w-full accent-emerald-700"
                            type="range"
                            min="100"
                            max="3000"
                            step="100"
                            value={maxWalkM}
                            onChange={e => setMaxWalkM(Number(e.target.value))}
                            aria-label="Maximum walking distance in metres"
                        />
                        <span className="w-24 text-right text-sm font-bold text-emerald-900 bg-emerald-50 px-2 py-1 rounded">
                            {maxWalkM} m (~{Math.round(maxWalkM / 80)} min)
                        </span>
                    </span>
                    <p className="text-xs text-stone-500 mt-1">Bus stops further than this range will be marked with a walking warning.</p>
                </div>

                <div className="py-4 flex flex-col sm:flex-row items-start justify-between gap-4">
                    <label className="flex items-start gap-3 cursor-pointer">
                        <input
                            className="mt-1 h-4 w-4 accent-emerald-700"
                            type="checkbox"
                            checked={wheelchairAccess}
                            onChange={e => setWheelchairAccess(e.target.checked)}
                        />
                        <span>
                            <span className="flex items-center gap-2 font-bold text-sm text-stone-900">
                                <Accessibility size={17} className="text-emerald-700" />
                                Prioritize Wheelchair & Low-Floor Accessible Buses
                            </span>
                            <span className="mt-0.5 block text-xs text-stone-500">
                                Highlights routes with low-floor buses and wheelchair ramps in Vijayawada, Guntur & Vizag.
                            </span>
                        </span>
                    </label>

                    <button className="btn-primary shrink-0 text-xs py-2 px-4 bg-emerald-800" type="submit">
                        {saved ? <Check size={15} /> : null}
                        {saved ? 'Saved on this Device' : 'Save Preferences'}
                    </button>
                </div>
            </form>

            {/* Official APSRTC Helplines Directory Card */}
            <section className="bs-card mt-6 p-6 shadow-sm" aria-labelledby="helpline-directory-title">
                <div className="flex items-center justify-between gap-2 border-b pb-3 mb-4">
                    <div className="flex items-center gap-2">
                        <Phone size={20} className="text-emerald-800" />
                        <h2 id="helpline-directory-title" className="text-lg font-bold" style={{ color: 'var(--navy)' }}>
                            Official APSRTC Helplines & Emergency Numbers
                        </h2>
                    </div>
                    <span className="text-xs font-bold px-2.5 py-0.5 rounded bg-emerald-100 text-emerald-900">24/7 Verified</span>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                    {APSRTC_HELPLINES.map((h, idx) => (
                        <div key={idx} className="p-3.5 rounded-xl bg-stone-50 border border-stone-200">
                            <h3 className="font-bold text-sm text-stone-900">{h.title}</h3>
                            <p className="text-xs text-stone-500 mt-0.5">{h.desc}</p>
                            <div className="mt-2.5 pt-2 border-t border-stone-200 flex flex-wrap gap-2 text-xs">
                                {h.phone && (
                                    <a href={`tel:${h.phone}`} className="inline-flex items-center gap-1 font-bold text-emerald-800 hover:underline">
                                        <Phone size={12} /> {h.phone}
                                    </a>
                                )}
                                {h.phoneAlt && (
                                    <a href={`tel:${h.phoneAlt}`} className="inline-flex items-center gap-1 text-stone-600 hover:underline">
                                        / {h.phoneAlt}
                                    </a>
                                )}
                                {h.email && (
                                    <a href={`mailto:${h.email}`} className="inline-flex items-center gap-1 font-medium text-emerald-700 hover:underline ml-auto">
                                        <Mail size={12} /> {h.email}
                                    </a>
                                )}
                            </div>
                        </div>
                    ))}
                </div>

                {/* Regional Manager Contact Drawer */}
                <div className="mt-4 pt-3 border-t border-stone-200">
                    <span className="text-xs font-bold text-stone-700 block mb-2">Regional Depot Managers & Assistance Desks:</span>
                    <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-3 text-xs">
                        {REGIONAL_DEPOT_OFFICES.map((r, idx) => (
                            <div key={idx} className="p-2 rounded bg-white border border-stone-200">
                                <p className="font-semibold text-stone-800">{r.region}</p>
                                <a href={`tel:${r.phone}`} className="text-emerald-800 hover:underline font-mono text-[11px] block">{r.phone}</a>
                                <a href={`mailto:${r.email}`} className="text-stone-500 hover:underline text-[10px] block">{r.email}</a>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* Official Assistance & Grievance Request Generator */}
            <section className="bs-card mt-6 p-6 shadow-sm" aria-labelledby="request-generator-title">
                <div className="flex items-center justify-between gap-2 border-b pb-3 mb-4">
                    <div className="flex items-center gap-2">
                        <FileText size={20} className="text-emerald-800" />
                        <h2 id="request-generator-title" className="text-lg font-bold" style={{ color: 'var(--navy)' }}>
                            Generate Official Assistance & Grievance Letter
                        </h2>
                    </div>
                    <span className="text-xs text-stone-500 font-medium">Reaches the correct official email</span>
                </div>

                <p className="text-xs text-stone-600 mb-4">
                    Prepare a formal letter to request wheelchair boarding assistance, report a passenger grievance, or verify concession eligibility. Once generated, click <strong>"Open in Mail App"</strong> to send it directly to the designated APSRTC department.
                </p>

                <form onSubmit={generateRequest} className="grid gap-4 sm:grid-cols-2">
                    <label className="bs-label sm:col-span-2">
                        Target Department / Helpline
                        <select
                            className="bs-input mt-1"
                            value={targetDepartment}
                            onChange={e => {
                                const selected = e.target.options[e.target.selectedIndex];
                                handleDeptChange(e.target.value, selected.text);
                            }}
                        >
                            <option value="customercare@apsrtc.gov.in">APSRTC Central Customer Care & Grievance Cell (customercare@apsrtc.gov.in)</option>
                            <option value="rm_vja@apsrtc.gov.in">Vijayawada Regional Depot Manager (rm_vja@apsrtc.gov.in)</option>
                            <option value="rm_vsp@apsrtc.gov.in">Visakhapatnam Regional Depot Manager (rm_vsp@apsrtc.gov.in)</option>
                            <option value="rm_tpt@apsrtc.gov.in">Tirupati Central Depot Manager (rm_tpt@apsrtc.gov.in)</option>
                            <option value="rm_gnt@apsrtc.gov.in">Guntur Regional Depot Manager (rm_gnt@apsrtc.gov.in)</option>
                            <option value="online.support@apsrtc.gov.in">Online Reservation & Pass Support (online.support@apsrtc.gov.in)</option>
                            <option value="disha.helpline@ap.gov.in">Women Safety & Escort Desk (disha.helpline@ap.gov.in)</option>
                        </select>
                    </label>

                    <label className="bs-label">
                        Passenger Full Name
                        <input
                            className="bs-input mt-1"
                            value={passengerName}
                            onChange={e => setPassengerName(e.target.value)}
                            placeholder="Your Name"
                            required
                        />
                    </label>

                    <label className="bs-label">
                        Passenger Phone Number
                        <input
                            className="bs-input mt-1"
                            type="tel"
                            value={passengerPhone}
                            onChange={e => setPassengerPhone(e.target.value)}
                            placeholder="+91 94401 23456"
                            required
                        />
                    </label>

                    <label className="bs-label">
                        Accessibility / Assistance Category
                        <select className="bs-input mt-1" value={accessNeed} onChange={e => setAccessNeed(e.target.value)}>
                            <option value="wheelchair assistance and low-floor bus boarding">Wheelchair assistance / Low-floor bus</option>
                            <option value="visual impairment audio boarding guidance">Visual impairment / Audio guidance</option>
                            <option value="hearing impairment text notification assistance">Hearing impairment / Text assistance</option>
                            <option value="senior citizen priority seating accommodation">Senior citizen priority seating</option>
                            <option value="student bus pass concession verification">Student bus pass verification</option>
                            <option value="passenger grievance regarding delay or staff behavior">Passenger grievance / Service complaint</option>
                            <option value="lost property claim">Lost & Found property claim</option>
                        </select>
                    </label>

                    <label className="bs-label">
                        Bus / Service Number (Optional)
                        <input
                            className="bs-input mt-1"
                            value={busServiceNo}
                            onChange={e => setBusServiceNo(e.target.value)}
                            placeholder="e.g. AP 29 Z 4421 / VJA-VSK-EXP"
                        />
                    </label>

                    <label className="bs-label">
                        Origin (Optional)
                        <input
                            className="bs-input mt-1"
                            value={origin}
                            onChange={e => setOrigin(e.target.value)}
                            placeholder="e.g. Vijayawada Bus Stand"
                        />
                    </label>

                    <label className="bs-label">
                        Destination (Optional)
                        <input
                            className="bs-input mt-1"
                            value={destination}
                            onChange={e => setDestination(e.target.value)}
                            placeholder="e.g. Visakhapatnam DBS"
                        />
                    </label>

                    <label className="bs-label sm:col-span-2">
                        Travel Date (Optional)
                        <input
                            className="bs-input mt-1"
                            type="date"
                            value={travelDate}
                            onChange={e => setTravelDate(e.target.value)}
                        />
                    </label>

                    <label className="bs-label sm:col-span-2">
                        Details of Assistance / Grievance
                        <textarea
                            className="bs-input mt-1"
                            rows={3}
                            value={assistanceDetails}
                            onChange={e => setAssistanceDetails(e.target.value)}
                            placeholder="Describe your boarding assistance requirements or grievance details..."
                            required
                        />
                    </label>

                    <div className="sm:col-span-2 flex items-center justify-between gap-3 pt-2">
                        <button className="btn-primary py-2.5 px-5 bg-emerald-800 hover:bg-emerald-900" type="submit">
                            <FileText size={17} /> Generate Formal Letter
                        </button>
                        <span className="text-xs text-stone-500">Includes official APSRTC grievance formatting</span>
                    </div>
                </form>

                {/* Generated Output Letter Preview */}
                {requestDraft && (
                    <div className="mt-6 pt-5 border-t border-stone-200">
                        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                            <div>
                                <span className="text-xs font-bold text-emerald-800 uppercase tracking-wide">
                                    Letter Generated for: {targetDepartment}
                                </span>
                                <p className="text-xs text-stone-500">Ready to dispatch to official APSRTC helpline</p>
                            </div>
                            <div className="flex flex-wrap gap-2">
                                <button
                                    className="btn-primary py-1.5 px-3 text-xs bg-emerald-700 hover:bg-emerald-800 flex items-center gap-1.5"
                                    type="button"
                                    onClick={openMailApp}
                                    title="Open directly in your default email client (Gmail/Outlook)"
                                >
                                    <Mail size={14} /> Open in Mail App
                                </button>
                                <button
                                    className="btn-secondary py-1.5 px-3 text-xs flex items-center gap-1.5 text-emerald-800 border-emerald-700"
                                    type="button"
                                    onClick={openWhatsApp}
                                    title="Send via WhatsApp official helpdesk"
                                >
                                    <Share2 size={14} /> WhatsApp
                                </button>
                                <button
                                    className="btn-secondary py-1.5 px-2.5 text-xs flex items-center gap-1"
                                    type="button"
                                    onClick={() => void copyDraft()}
                                >
                                    <Clipboard size={14} /> Copy
                                </button>
                                <button
                                    className="btn-secondary py-1.5 px-2.5 text-xs flex items-center gap-1"
                                    type="button"
                                    onClick={downloadDraft}
                                >
                                    <Download size={14} /> Download (.txt)
                                </button>
                            </div>
                        </div>

                        <textarea
                            className="bs-input font-mono text-xs leading-relaxed p-3 bg-stone-50"
                            rows={14}
                            value={requestDraft}
                            onChange={e => setRequestDraft(e.target.value)}
                            aria-label="Editable accessibility request letter draft"
                        />

                        {draftNotice && (
                            <p className="mt-2 text-xs font-medium text-emerald-800 bg-emerald-50 p-2.5 rounded-lg border border-emerald-200" role="status">
                                {draftNotice}
                            </p>
                        )}
                    </div>
                )}
            </section>
        </section>
    );
}
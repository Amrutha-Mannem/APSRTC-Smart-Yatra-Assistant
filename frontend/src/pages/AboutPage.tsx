import { ExternalLink, Heart, ShieldCheck } from 'lucide-react';

export default function AboutPage() {
    return (
        <section className="max-w-3xl mx-auto px-4 py-8">
            <header className="mb-6">
                <p className="text-xs font-bold uppercase tracking-wide" style={{ color: 'var(--teal)' }}>ABOUT</p>
                <h1 className="text-3xl font-bold" style={{ color: 'var(--navy)' }}>APSRTC Smart Yatra Assistant</h1>
                <p className="mt-2 text-base" style={{ color: 'var(--text-muted)' }}>A multilingual travel companion for planning bus journeys in Andhra Pradesh.</p>
            </header>
            <div className="grid gap-4 sm:grid-cols-2">
                <article className="bs-card p-5"><Heart size={21} style={{ color: 'var(--teal)' }} /><h2 className="mt-3 font-bold">Plan with confidence</h2><p className="mt-1 text-sm" style={{ color: 'var(--text-muted)' }}>Explore route options, nearby stops, reminders, and trip spending in one place.</p></article>
                <article className="bs-card p-5"><ShieldCheck size={21} style={{ color: 'var(--teal)' }} /><h2 className="mt-3 font-bold">Know the data source</h2><p className="mt-1 text-sm" style={{ color: 'var(--text-muted)' }}>This independent demo is not affiliated with APSRTC. Sample transit details are not live schedules.</p></article>
            </div>
            <div className="mt-5 border-t pt-5" style={{ borderColor: 'var(--border)' }}>
                <h2 className="font-bold">Official APSRTC Resources</h2>
                <div className="mt-3 flex flex-wrap gap-3">
                    <a className="btn-secondary text-sm" href="https://apsrtclivetrack.com/#/" target="_blank" rel="noreferrer">Official Live Bus Tracking <ExternalLink size={14} /></a>
                    <a className="btn-secondary text-sm" href="http://www.apsrtconline.in" target="_blank" rel="noreferrer">Official Ticket Booking <ExternalLink size={14} /></a>
                </div>
                <p className="mt-3 text-xs" style={{ color: 'var(--text-muted)' }}>These links open the official APSRTC website in a new tab. Smart Yatra is an independent project and is not affiliated with or endorsed by APSRTC.</p>
            </div>
        </section>
    );
}
import { FormEvent, useEffect, useState } from 'react';
import { Plus, Trash2, Wallet } from 'lucide-react';
import { createExpense, deleteExpense, getExpenses, setBudget } from '../lib/api';
import { useAppStore } from '../store';

interface Expense { id: string; description: string; amount_inr: number; category: string; is_estimate: boolean; created_at: string; }
interface ExpenseSummary { expenses: Expense[]; total_spent: number; budget: number; remaining: number; over_budget: boolean; }

export default function BudgetPage() {
    const { sessionId, budgetInr, setBudgetInr } = useAppStore();
    const [data, setData] = useState<ExpenseSummary | null>(null);
    const [budgetInput, setBudgetInput] = useState(String(budgetInr));
    const [description, setDescription] = useState('');
    const [amount, setAmount] = useState('');
    const [category, setCategory] = useState('bus_fare');
    const [error, setError] = useState('');

    const refresh = async () => {
        try {
            const result = await getExpenses(sessionId) as ExpenseSummary;
            setData(result);
            setBudgetInr(result.budget);
            setBudgetInput(String(result.budget));
        } catch {
            setError('Could not load expenses. Check that the APSRTC Smart Yatra Assistant API is running.');
        }
    };
    useEffect(() => { void refresh(); }, [sessionId]);

    const saveBudget = async (event: FormEvent) => {
        event.preventDefault();
        const value = Number(budgetInput);
        if (!Number.isFinite(value) || value < 0) return;
        try {
            await setBudget(sessionId, value);
            setBudgetInr(value);
            await refresh();
            setError('');
        } catch { setError('Could not update your budget.'); }
    };
    const addExpense = async (event: FormEvent) => {
        event.preventDefault();
        const value = Number(amount);
        if (!description.trim() || !Number.isFinite(value) || value <= 0) return;
        try {
            await createExpense(sessionId, { description: description.trim(), amount_inr: value, category });
            setDescription('');
            setAmount('');
            await refresh();
            setError('');
        } catch { setError('Could not save this expense.'); }
    };
    const removeExpense = async (id: string) => {
        try { await deleteExpense(sessionId, id); await refresh(); }
        catch { setError('Could not remove this expense.'); }
    };

    return (
        <section className="max-w-4xl mx-auto px-4 py-8">
            <header className="mb-6">
                <p className="text-xs font-bold uppercase tracking-wide" style={{ color: 'var(--teal)' }}>YOUR TRIP</p>
                <h1 className="text-3xl font-bold" style={{ color: 'var(--navy)' }}>Travel budget</h1>
            </header>
            {error && <p className="mb-4 text-sm text-red-700" role="alert">{error}</p>}
            <div className="grid gap-4 sm:grid-cols-3">
                <div className="bs-card p-5"><p className="text-xs" style={{ color: 'var(--text-muted)' }}>Spent</p><p className="mt-1 text-2xl font-bold">₹{data?.total_spent ?? 0}</p></div>
                <div className="bs-card p-5"><p className="text-xs" style={{ color: 'var(--text-muted)' }}>Budget</p><p className="mt-1 text-2xl font-bold">₹{data?.budget ?? budgetInr}</p></div>
                <div className="bs-card p-5"><p className="text-xs" style={{ color: 'var(--text-muted)' }}>Remaining</p><p className="mt-1 text-2xl font-bold" style={{ color: data?.over_budget ? '#b42318' : 'var(--teal)' }}>₹{data?.remaining ?? budgetInr}</p></div>
            </div>
            <form onSubmit={saveBudget} className="bs-card mt-4 flex flex-wrap items-end gap-3 p-5">
                <label className="bs-label flex-1">Trip budget (₹)<input className="bs-input mt-1" type="number" min="0" step="1" value={budgetInput} onChange={e => setBudgetInput(e.target.value)} required /></label>
                <button className="btn-secondary" type="submit">Update budget</button>
            </form>
            <form onSubmit={addExpense} className="bs-card mt-4 grid gap-3 p-5 sm:grid-cols-[1fr_130px_150px_auto] sm:items-end">
                <label className="bs-label">Expense<input className="bs-input mt-1" value={description} onChange={e => setDescription(e.target.value)} placeholder="Bus ticket" required /></label>
                <label className="bs-label">Amount (₹)<input className="bs-input mt-1" type="number" min="0.01" step="0.01" value={amount} onChange={e => setAmount(e.target.value)} required /></label>
                <label className="bs-label">Category<select className="bs-input mt-1" value={category} onChange={e => setCategory(e.target.value)}><option value="bus_fare">Bus fare</option><option value="food">Food</option><option value="other">Other</option></select></label>
                <button className="btn-primary" type="submit"><Plus size={17} />Add</button>
            </form>
            <div className="mt-6">
                <h2 className="mb-2 flex items-center gap-2 font-bold"><Wallet size={18} />Expenses</h2>
                {data?.expenses.length ? data.expenses.map(expense => (
                    <div key={expense.id} className="flex items-center justify-between gap-3 border-b py-3" style={{ borderColor: 'var(--border)' }}>
                        <div><p className="font-medium">{expense.description}</p><p className="text-xs" style={{ color: 'var(--text-muted)' }}>{expense.category.replace('_', ' ')} · {new Date(expense.created_at).toLocaleDateString()}</p></div>
                        <div className="flex items-center gap-3"><strong>₹{expense.amount_inr}</strong><button className="btn-ghost p-2" onClick={() => void removeExpense(expense.id)} aria-label={`Delete ${expense.description}`}><Trash2 size={16} /></button></div>
                    </div>
                )) : <p className="py-5 text-sm" style={{ color: 'var(--text-muted)' }}>No expenses recorded yet.</p>}
            </div>
            <p className="mt-5 text-xs" style={{ color: 'var(--text-muted)' }}>Demo expenses are held in server memory and may reset when the backend restarts.</p>
        </section>
    );
}
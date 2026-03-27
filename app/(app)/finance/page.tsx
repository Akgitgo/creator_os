'use client'

import { useState, useEffect, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import type { Transaction } from '@/types'
import { Plus, X, Save, Trash2, TrendingUp, TrendingDown, DollarSign, AlertTriangle } from 'lucide-react'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts'

const CATEGORIES_INCOME = ['Brand Deal', 'AdSense', 'Affiliate', 'Merchandise', 'Speaking', 'Consulting', 'Other']
const CATEGORIES_EXPENSE = ['Equipment', 'Software', 'Marketing', 'Travel', 'Studio', 'Team', 'Tax', 'Misc']

const EMPTY: Omit<Transaction, 'id' | 'user_id' | 'created_at'> = {
  brand_deal_id: null, type: 'income', category: 'Brand Deal',
  amount: 0, currency: 'INR', description: '', date: new Date().toISOString().split('T')[0],
  invoice_url: null, tax_amount: 0, is_recurring: false,
}

export default function FinancePage() {
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState<typeof EMPTY>(EMPTY)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [userId, setUserId] = useState('')
  const [filterType, setFilterType] = useState<'all' | 'income' | 'expense'>('all')
  const [filterMonth, setFilterMonth] = useState(new Date().toISOString().slice(0, 7))
  const supabase = createClient()

  const load = useCallback(async (uid: string) => {
    const { data } = await supabase.from('transactions').select('*').eq('user_id', uid).order('date', { ascending: false })
    if (data) setTransactions(data)
  }, [supabase])

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user) { setUserId(user.id); load(user.id) }
    })
  }, [supabase, load])

  const openNew = (type: 'income' | 'expense' = 'income') => {
    setEditing({ ...EMPTY, type, category: type === 'income' ? 'Brand Deal' : 'Equipment' })
    setEditingId(null)
    setShowForm(true)
  }

  const openEdit = (t: Transaction) => {
    setEditing({ brand_deal_id: t.brand_deal_id, type: t.type, category: t.category, amount: t.amount, currency: t.currency, description: t.description, date: t.date, invoice_url: t.invoice_url, tax_amount: t.tax_amount, is_recurring: t.is_recurring })
    setEditingId(t.id)
    setShowForm(true)
  }

  const save = async () => {
    if (!editing.amount) return
    setSaving(true)
    if (!editingId) {
      const { data } = await supabase.from('transactions').insert({ ...editing, user_id: userId }).select().single()
      if (data) setTransactions(p => [data, ...p])
    } else {
      const { data } = await supabase.from('transactions').update(editing).eq('id', editingId).select().single()
      if (data) setTransactions(p => p.map(x => x.id === data.id ? data : x))
    }
    setSaving(false)
    setShowForm(false)
  }

  const del = async (id: string) => {
    await supabase.from('transactions').delete().eq('id', id)
    setTransactions(p => p.filter(x => x.id !== id))
    setShowForm(false)
  }

  // Compute stats
  const thisMonthTx = transactions.filter(t => t.date.startsWith(filterMonth))
  const income = thisMonthTx.filter(t => t.type === 'income').reduce((s, t) => s + Number(t.amount), 0)
  const expenses = thisMonthTx.filter(t => t.type === 'expense').reduce((s, t) => s + Number(t.amount), 0)
  const net = income - expenses
  const pendingTax = thisMonthTx.reduce((s, t) => s + Number(t.tax_amount || 0), 0)

  // Chart data — last 6 months
  const chartData = Array.from({ length: 6 }, (_, i) => {
    const d = new Date()
    d.setMonth(d.getMonth() - (5 - i))
    const m = d.toISOString().slice(0, 7)
    const label = d.toLocaleDateString('en-IN', { month: 'short' })
    const inc = transactions.filter(t => t.type === 'income' && t.date.startsWith(m)).reduce((s, t) => s + Number(t.amount), 0)
    const exp = transactions.filter(t => t.type === 'expense' && t.date.startsWith(m)).reduce((s, t) => s + Number(t.amount), 0)
    return { month: label, income: inc, expenses: exp }
  })

  // Income by category
  const incomeByCategory = CATEGORIES_INCOME.map(cat => ({
    name: cat,
    value: transactions.filter(t => t.type === 'income' && t.category === cat && t.date.startsWith(filterMonth)).reduce((s, t) => s + Number(t.amount), 0)
  })).filter(c => c.value > 0)

  const filtered = transactions
    .filter(t => t.date.startsWith(filterMonth))
    .filter(t => filterType === 'all' || t.type === filterType)

  const months = Array.from(new Set(transactions.map(t => t.date.slice(0, 7)))).sort().reverse().slice(0, 12)

  return (
    <div className="max-w-7xl mx-auto fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Finance</h1>
          <p className="text-sm text-gray-500 mt-0.5">Track income, expenses and tax obligations</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => openNew('income')} className="btn-primary">
            <Plus className="w-4 h-4" /> Add income
          </button>
          <button onClick={() => openNew('expense')} className="btn-secondary">
            <Plus className="w-4 h-4" /> Add expense
          </button>
        </div>
      </div>

      {/* Month selector */}
      <div className="flex items-center gap-2 mb-5 flex-wrap">
        {months.length === 0
          ? <select className="input w-40" value={filterMonth} onChange={e => setFilterMonth(e.target.value)}>
              <option value={filterMonth}>{new Date(filterMonth + '-01').toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}</option>
            </select>
          : months.map(m => (
            <button key={m} onClick={() => setFilterMonth(m)} className={`text-sm px-3 py-1.5 rounded-lg border transition-colors ${filterMonth === m ? 'bg-brand-600 text-white border-brand-600' : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'}`}>
              {new Date(m + '-01').toLocaleDateString('en-IN', { month: 'short', year: '2-digit' })}
            </button>
          ))
        }
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <div className="stat-card">
          <div className="flex items-center gap-2 mb-1.5">
            <TrendingUp className="w-4 h-4 text-green-500" />
            <span className="text-xs text-gray-500 font-medium">Income</span>
          </div>
          <p className="text-xl font-semibold text-green-700">₹{income.toLocaleString('en-IN')}</p>
        </div>
        <div className="stat-card">
          <div className="flex items-center gap-2 mb-1.5">
            <TrendingDown className="w-4 h-4 text-red-500" />
            <span className="text-xs text-gray-500 font-medium">Expenses</span>
          </div>
          <p className="text-xl font-semibold text-red-700">₹{expenses.toLocaleString('en-IN')}</p>
        </div>
        <div className="stat-card">
          <div className="flex items-center gap-2 mb-1.5">
            <DollarSign className="w-4 h-4 text-brand-500" />
            <span className="text-xs text-gray-500 font-medium">Net Profit</span>
          </div>
          <p className={`text-xl font-semibold ${net >= 0 ? 'text-brand-700' : 'text-red-700'}`}>₹{net.toLocaleString('en-IN')}</p>
        </div>
        <div className="stat-card">
          <div className="flex items-center gap-2 mb-1.5">
            <AlertTriangle className="w-4 h-4 text-yellow-500" />
            <span className="text-xs text-gray-500 font-medium">Tax Provision</span>
          </div>
          <p className="text-xl font-semibold text-yellow-700">₹{pendingTax.toLocaleString('en-IN')}</p>
        </div>
      </div>

      {/* Charts row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 mb-6">
        <div className="card lg:col-span-2">
          <h2 className="section-title">6-month overview</h2>
          <div className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} barSize={14} barGap={4}>
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#9ca3af' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#9ca3af' }} axisLine={false} tickLine={false} tickFormatter={v => `₹${(v / 1000).toFixed(0)}k`} />
                <Tooltip formatter={(v: number) => [`₹${v.toLocaleString('en-IN')}`, '']} />
                <Bar dataKey="income" fill="#22c55e" radius={[3, 3, 0, 0]} name="Income" />
                <Bar dataKey="expenses" fill="#ef4444" radius={[3, 3, 0, 0]} name="Expenses" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card">
          <h2 className="section-title">Income sources</h2>
          {incomeByCategory.length === 0
            ? <p className="text-sm text-gray-400 text-center py-8">No income this month</p>
            : <div className="space-y-3">
                {incomeByCategory.sort((a, b) => b.value - a.value).map(c => (
                  <div key={c.name}>
                    <div className="flex justify-between text-sm mb-1">
                      <span className="text-gray-600">{c.name}</span>
                      <span className="font-medium text-gray-900">₹{c.value.toLocaleString('en-IN')}</span>
                    </div>
                    <div className="h-1.5 bg-gray-100 rounded-full">
                      <div className="h-full bg-green-500 rounded-full" style={{ width: `${Math.min(100, (c.value / income) * 100)}%` }} />
                    </div>
                  </div>
                ))}
              </div>
          }
        </div>
      </div>

      {/* Transactions table */}
      <div className="card">
        <div className="flex items-center justify-between mb-4">
          <h2 className="section-title mb-0">Transactions</h2>
          <div className="flex gap-1">
            {(['all', 'income', 'expense'] as const).map(f => (
              <button key={f} onClick={() => setFilterType(f)} className={`text-xs px-3 py-1.5 rounded-lg border transition-colors capitalize ${filterType === f ? 'bg-brand-600 text-white border-brand-600' : 'bg-white text-gray-600 border-gray-200'}`}>{f}</button>
            ))}
          </div>
        </div>

        {filtered.length === 0
          ? <div className="text-center py-10 text-gray-400">
              <DollarSign className="w-8 h-8 mx-auto mb-2 opacity-30" />
              <p className="text-sm">No transactions for this period</p>
              <button onClick={() => openNew()} className="btn-primary mt-3 text-xs">Add transaction</button>
            </div>
          : <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-gray-100 text-xs text-gray-400 uppercase">
                    <th className="text-left py-2 px-3">Date</th>
                    <th className="text-left py-2 px-3">Description</th>
                    <th className="text-left py-2 px-3">Category</th>
                    <th className="text-right py-2 px-3">Amount</th>
                    <th className="text-right py-2 px-3">Tax</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map(t => (
                    <tr key={t.id} onClick={() => openEdit(t)} className="border-b border-gray-50 hover:bg-gray-50 cursor-pointer">
                      <td className="py-3 px-3 text-xs text-gray-400">{new Date(t.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</td>
                      <td className="py-3 px-3 text-sm text-gray-800">{t.description || '—'}</td>
                      <td className="py-3 px-3 text-xs text-gray-500">{t.category}</td>
                      <td className={`py-3 px-3 text-sm font-semibold text-right ${t.type === 'income' ? 'text-green-700' : 'text-red-700'}`}>
                        {t.type === 'income' ? '+' : '-'}₹{Number(t.amount).toLocaleString('en-IN')}
                      </td>
                      <td className="py-3 px-3 text-xs text-right text-yellow-600">
                        {t.tax_amount ? `₹${Number(t.tax_amount).toLocaleString('en-IN')}` : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
        }
      </div>

      {/* Form */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md">
            <div className="flex items-center justify-between p-5 border-b border-gray-100">
              <h2 className="font-semibold text-gray-900">{editingId ? 'Edit' : 'Add'} {editing.type}</h2>
              <div className="flex gap-2">
                {editingId && <button onClick={() => del(editingId)} className="btn-ghost text-red-500"><Trash2 className="w-4 h-4" /></button>}
                <button onClick={() => setShowForm(false)}><X className="w-5 h-5 text-gray-400" /></button>
              </div>
            </div>
            <div className="p-5 space-y-4">
              <div className="flex rounded-lg overflow-hidden border border-gray-200">
                {(['income', 'expense'] as const).map(t => (
                  <button key={t} onClick={() => setEditing(x => ({ ...x, type: t, category: t === 'income' ? 'Brand Deal' : 'Equipment' }))} className={`flex-1 py-2 text-sm font-medium capitalize transition-colors ${editing.type === t ? (t === 'income' ? 'bg-green-600 text-white' : 'bg-red-500 text-white') : 'text-gray-500 hover:bg-gray-50'}`}>{t}</button>
                ))}
              </div>
              <div>
                <label className="label">Amount (₹) *</label>
                <input type="number" className="input" value={editing.amount || ''} onChange={e => setEditing(x => ({ ...x, amount: Number(e.target.value) }))} placeholder="50000" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label">Category</label>
                  <select className="input" value={editing.category || ''} onChange={e => setEditing(x => ({ ...x, category: e.target.value }))}>
                    {(editing.type === 'income' ? CATEGORIES_INCOME : CATEGORIES_EXPENSE).map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div>
                  <label className="label">Date</label>
                  <input type="date" className="input" value={editing.date} onChange={e => setEditing(x => ({ ...x, date: e.target.value }))} />
                </div>
              </div>
              <div>
                <label className="label">Description</label>
                <input className="input" value={editing.description || ''} onChange={e => setEditing(x => ({ ...x, description: e.target.value }))} placeholder="Brand deal payment — Acme Corp" />
              </div>
              <div>
                <label className="label">Tax amount (₹)</label>
                <input type="number" className="input" value={editing.tax_amount || ''} onChange={e => setEditing(x => ({ ...x, tax_amount: Number(e.target.value) }))} placeholder="9000 (18% GST)" />
              </div>
              <div className="flex items-center gap-2">
                <input type="checkbox" id="recurring" checked={editing.is_recurring} onChange={e => setEditing(x => ({ ...x, is_recurring: e.target.checked }))} className="rounded" />
                <label htmlFor="recurring" className="text-sm text-gray-700">Recurring transaction</label>
              </div>
            </div>
            <div className="px-5 pb-5">
              <button onClick={save} disabled={saving || !editing.amount} className="btn-primary w-full justify-center">
                <Save className="w-4 h-4" />
                {saving ? 'Saving...' : 'Save transaction'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

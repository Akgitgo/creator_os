'use client'

import { useState, useEffect, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import type { AnalyticsEntry, Goal } from '@/types'
import { Plus, X, Save, TrendingUp, TrendingDown, Target, BarChart3 } from 'lucide-react'
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, AreaChart, Area } from 'recharts'

const PLATFORMS = ['instagram', 'youtube', 'tiktok', 'twitter', 'linkedin']

const PLATFORM_COLORS: Record<string, string> = {
  instagram: '#e1306c',
  youtube: '#ff0000',
  tiktok: '#69c9d0',
  twitter: '#1da1f2',
  linkedin: '#0077b5',
}

const EMPTY_ENTRY = {
  platform: 'instagram', date: new Date().toISOString().split('T')[0],
  followers: 0, following: 0, posts_count: 0, views: 0, likes: 0,
  comments: 0, shares: 0, reach: 0, impressions: 0, engagement_rate: 0,
}

const EMPTY_GOAL: Omit<Goal, 'id' | 'user_id' | 'created_at' | 'updated_at' | 'is_completed' | 'completed_at'> = {
  title: '', description: null, category: 'growth', target_value: null,
  current_value: 0, unit: null, deadline: null,
}

export default function AnalyticsPage() {
  const [entries, setEntries] = useState<AnalyticsEntry[]>([])
  const [goals, setGoals] = useState<Goal[]>([])
  const [selectedPlatform, setSelectedPlatform] = useState('instagram')
  const [showEntryForm, setShowEntryForm] = useState(false)
  const [showGoalForm, setShowGoalForm] = useState(false)
  const [editingEntry, setEditingEntry] = useState(EMPTY_ENTRY)
  const [editingGoal, setEditingGoal] = useState(EMPTY_GOAL)
  const [editingGoalId, setEditingGoalId] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [userId, setUserId] = useState('')
  const supabase = createClient()

  const load = useCallback(async (uid: string) => {
    const [{ data: e }, { data: g }] = await Promise.all([
      supabase.from('analytics_entries').select('*').eq('user_id', uid).order('date', { ascending: true }).limit(90),
      supabase.from('goals').select('*').eq('user_id', uid).order('created_at', { ascending: false }),
    ])
    if (e) setEntries(e)
    if (g) setGoals(g)
  }, [supabase])

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user) { setUserId(user.id); load(user.id) }
    })
  }, [supabase, load])

  const saveEntry = async () => {
    setSaving(true)
    const { data } = await supabase.from('analytics_entries').upsert({ ...editingEntry, user_id: userId }, { onConflict: 'user_id,platform,date' }).select().single()
    if (data) setEntries(e => { const rest = e.filter(x => !(x.platform === data.platform && x.date === data.date)); return [...rest, data].sort((a, b) => a.date.localeCompare(b.date)) })
    setSaving(false)
    setShowEntryForm(false)
  }

  const saveGoal = async () => {
    if (!editingGoal.title) return
    setSaving(true)
    if (!editingGoalId) {
      const { data } = await supabase.from('goals').insert({ ...editingGoal, user_id: userId }).select().single()
      if (data) setGoals(g => [data, ...g])
    } else {
      const { data } = await supabase.from('goals').update(editingGoal).eq('id', editingGoalId).select().single()
      if (data) setGoals(g => g.map(x => x.id === data.id ? data : x))
    }
    setSaving(false)
    setShowGoalForm(false)
  }

  const updateGoalProgress = async (id: string, val: number) => {
    const isCompleted = goals.find(g => g.id === id)?.target_value === val
    await supabase.from('goals').update({ current_value: val, ...(isCompleted ? { is_completed: true, completed_at: new Date().toISOString() } : {}) }).eq('id', id)
    setGoals(g => g.map(x => x.id === id ? { ...x, current_value: val } : x))
  }

  const deleteGoal = async (id: string) => {
    await supabase.from('goals').delete().eq('id', id)
    setGoals(g => g.filter(x => x.id !== id))
  }

  const platformEntries = entries.filter(e => e.platform === selectedPlatform)
  const latest = platformEntries[platformEntries.length - 1]
  const prev = platformEntries[platformEntries.length - 2]

  const diff = (key: keyof AnalyticsEntry) => {
    if (!latest || !prev) return null
    const a = Number(latest[key] || 0)
    const b = Number(prev[key] || 0)
    if (b === 0) return null
    return ((a - b) / b * 100).toFixed(1)
  }

  const chartData = platformEntries.slice(-30).map(e => ({
    date: new Date(e.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
    followers: e.followers,
    engagement: Number(e.engagement_rate),
    views: e.views,
  }))

  return (
    <div className="max-w-7xl mx-auto fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Analytics</h1>
          <p className="text-sm text-gray-500 mt-0.5">Track your growth across all platforms</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => { setEditingGoal(EMPTY_GOAL); setEditingGoalId(null); setShowGoalForm(true) }} className="btn-secondary">
            <Target className="w-4 h-4" /> Add goal
          </button>
          <button onClick={() => { setEditingEntry({ ...EMPTY_ENTRY, platform: selectedPlatform }); setShowEntryForm(true) }} className="btn-primary">
            <Plus className="w-4 h-4" /> Log metrics
          </button>
        </div>
      </div>

      {/* Platform tabs */}
      <div className="flex gap-2 mb-5 flex-wrap">
        {PLATFORMS.map(p => (
          <button key={p} onClick={() => setSelectedPlatform(p)} style={selectedPlatform === p ? { backgroundColor: PLATFORM_COLORS[p], borderColor: PLATFORM_COLORS[p], color: 'white' } : {}} className={`text-sm px-4 py-1.5 rounded-lg border transition-colors capitalize ${selectedPlatform !== p ? 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50' : ''}`}>
            {p}
          </button>
        ))}
      </div>

      {/* Stats cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        {[
          { key: 'followers', label: 'Followers' },
          { key: 'views', label: 'Views' },
          { key: 'engagement_rate', label: 'Eng. Rate', suffix: '%' },
          { key: 'reach', label: 'Reach' },
        ].map(({ key, label, suffix }) => {
          const val = latest ? Number(latest[key as keyof AnalyticsEntry] || 0) : 0
          const d = diff(key as keyof AnalyticsEntry)
          return (
            <div key={key} className="stat-card">
              <p className="text-xs text-gray-500 mb-1">{label}</p>
              <p className="text-xl font-semibold text-gray-900">{val.toLocaleString('en-IN')}{suffix}</p>
              {d !== null && (
                <p className={`text-xs flex items-center gap-0.5 mt-1 ${Number(d) >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                  {Number(d) >= 0 ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                  {d}% from last entry
                </p>
              )}
            </div>
          )
        })}
      </div>

      {/* Charts */}
      {chartData.length > 1 ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 mb-6">
          <div className="card">
            <h2 className="section-title">Follower growth</h2>
            <div className="h-48">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData}>
                  <defs>
                    <linearGradient id="fg" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={PLATFORM_COLORS[selectedPlatform]} stopOpacity={0.2} />
                      <stop offset="95%" stopColor={PLATFORM_COLORS[selectedPlatform]} stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#9ca3af' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 10, fill: '#9ca3af' }} axisLine={false} tickLine={false} tickFormatter={v => v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v} />
                  <Tooltip formatter={(v: number) => [v.toLocaleString('en-IN'), 'Followers']} />
                  <Area type="monotone" dataKey="followers" stroke={PLATFORM_COLORS[selectedPlatform]} strokeWidth={2} fill="url(#fg)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
          <div className="card">
            <h2 className="section-title">Engagement rate</h2>
            <div className="h-48">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData}>
                  <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#9ca3af' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 10, fill: '#9ca3af' }} axisLine={false} tickLine={false} tickFormatter={v => `${v}%`} />
                  <Tooltip formatter={(v: number) => [`${v}%`, 'Engagement']} />
                  <Line type="monotone" dataKey="engagement" stroke="#7c78e8" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      ) : (
        <div className="card text-center py-12 mb-6">
          <BarChart3 className="w-10 h-10 text-brand-300 mx-auto mb-3" />
          <p className="text-gray-400 mb-2">Log your first metrics to see charts</p>
          <button onClick={() => { setEditingEntry({ ...EMPTY_ENTRY, platform: selectedPlatform }); setShowEntryForm(true) }} className="btn-primary text-sm">Log metrics now</button>
        </div>
      )}

      {/* Goals */}
      <div className="card">
        <div className="flex items-center justify-between mb-4">
          <h2 className="section-title mb-0 flex items-center gap-2"><Target className="w-4 h-4 text-brand-500" /> Goals</h2>
          <button onClick={() => { setEditingGoal(EMPTY_GOAL); setEditingGoalId(null); setShowGoalForm(true) }} className="btn-ghost text-sm">
            <Plus className="w-4 h-4" />
          </button>
        </div>
        {goals.length === 0
          ? <p className="text-sm text-gray-400 text-center py-6">Set your first growth goal!</p>
          : <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {goals.map(g => {
                const pct = g.target_value ? Math.min(100, Math.round((g.current_value / g.target_value) * 100)) : 0
                return (
                  <div key={g.id} className={`p-4 rounded-xl border ${g.is_completed ? 'border-green-200 bg-green-50' : 'border-gray-200'}`}>
                    <div className="flex items-start justify-between mb-2">
                      <div>
                        <p className="font-medium text-gray-900">{g.title}</p>
                        <p className="text-xs text-gray-400 capitalize">{g.category}{g.deadline ? ` · Due ${new Date(g.deadline).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}` : ''}</p>
                      </div>
                      <div className="flex gap-1">
                        <button onClick={() => { setEditingGoal({ title: g.title, description: g.description, category: g.category, target_value: g.target_value, current_value: g.current_value, unit: g.unit, deadline: g.deadline }); setEditingGoalId(g.id); setShowGoalForm(true) }} className="p-1 rounded hover:bg-gray-100 text-gray-400">✏️</button>
                        <button onClick={() => deleteGoal(g.id)} className="p-1 rounded hover:bg-red-50 text-gray-400">🗑️</button>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 mb-2">
                      <div className="flex-1 h-2 bg-gray-200 rounded-full overflow-hidden">
                        <div className="h-full bg-brand-500 rounded-full transition-all" style={{ width: `${pct}%` }} />
                      </div>
                      <span className="text-sm font-medium text-gray-700">{pct}%</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <p className="text-xs text-gray-400">{g.current_value.toLocaleString()} / {g.target_value?.toLocaleString()} {g.unit}</p>
                      {!g.is_completed && (
                        <input
                          type="number"
                          className="w-24 text-xs input py-1"
                          placeholder="Update progress"
                          onBlur={e => { if (e.target.value) { updateGoalProgress(g.id, Number(e.target.value)); e.target.value = '' } }}
                        />
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
        }
      </div>

      {/* Entry form */}
      {showEntryForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-5 border-b border-gray-100">
              <h2 className="font-semibold text-gray-900">Log analytics</h2>
              <button onClick={() => setShowEntryForm(false)}><X className="w-5 h-5 text-gray-400" /></button>
            </div>
            <div className="p-5 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label">Platform</label>
                  <select className="input" value={editingEntry.platform} onChange={e => setEditingEntry(x => ({ ...x, platform: e.target.value }))}>
                    {PLATFORMS.map(p => <option key={p} value={p} className="capitalize">{p}</option>)}
                  </select>
                </div>
                <div>
                  <label className="label">Date</label>
                  <input type="date" className="input" value={editingEntry.date} onChange={e => setEditingEntry(x => ({ ...x, date: e.target.value }))} />
                </div>
              </div>
              {[
                { key: 'followers', label: 'Followers' },
                { key: 'views', label: 'Views' },
                { key: 'likes', label: 'Likes' },
                { key: 'comments', label: 'Comments' },
                { key: 'shares', label: 'Shares' },
                { key: 'reach', label: 'Reach' },
                { key: 'impressions', label: 'Impressions' },
                { key: 'engagement_rate', label: 'Engagement Rate (%)' },
              ].map(({ key, label }) => (
                <div key={key}>
                  <label className="label">{label}</label>
                  <input type="number" className="input" value={(editingEntry as Record<string, number>)[key] || ''} onChange={e => setEditingEntry(x => ({ ...x, [key]: Number(e.target.value) }))} placeholder="0" />
                </div>
              ))}
            </div>
            <div className="px-5 pb-5">
              <button onClick={saveEntry} disabled={saving} className="btn-primary w-full justify-center">
                <Save className="w-4 h-4" /> {saving ? 'Saving...' : 'Save metrics'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Goal form */}
      {showGoalForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md">
            <div className="flex items-center justify-between p-5 border-b border-gray-100">
              <h2 className="font-semibold text-gray-900">{editingGoalId ? 'Edit' : 'New'} goal</h2>
              <button onClick={() => setShowGoalForm(false)}><X className="w-5 h-5 text-gray-400" /></button>
            </div>
            <div className="p-5 space-y-4">
              <div><label className="label">Goal title *</label><input className="input" value={editingGoal.title} onChange={e => setEditingGoal(x => ({ ...x, title: e.target.value }))} placeholder="Reach 100K followers" /></div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label">Category</label>
                  <select className="input" value={editingGoal.category} onChange={e => setEditingGoal(x => ({ ...x, category: e.target.value as Goal['category'] }))}>
                    {['growth', 'revenue', 'content', 'wellness', 'brand', 'skills'].map(c => <option key={c} value={c} className="capitalize">{c}</option>)}
                  </select>
                </div>
                <div><label className="label">Unit</label><input className="input" value={editingGoal.unit || ''} onChange={e => setEditingGoal(x => ({ ...x, unit: e.target.value }))} placeholder="followers, ₹, videos" /></div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="label">Target value</label><input type="number" className="input" value={editingGoal.target_value || ''} onChange={e => setEditingGoal(x => ({ ...x, target_value: Number(e.target.value) }))} placeholder="100000" /></div>
                <div><label className="label">Current value</label><input type="number" className="input" value={editingGoal.current_value} onChange={e => setEditingGoal(x => ({ ...x, current_value: Number(e.target.value) }))} /></div>
              </div>
              <div><label className="label">Deadline</label><input type="date" className="input" value={editingGoal.deadline || ''} onChange={e => setEditingGoal(x => ({ ...x, deadline: e.target.value || null }))} /></div>
            </div>
            <div className="px-5 pb-5">
              <button onClick={saveGoal} disabled={saving || !editingGoal.title} className="btn-primary w-full justify-center">
                <Save className="w-4 h-4" /> {saving ? 'Saving...' : 'Save goal'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

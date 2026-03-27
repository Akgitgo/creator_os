'use client'

import { useState, useEffect, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import type { WellnessLog } from '@/types'
import { Heart, Save, TrendingUp, Moon, Sparkles } from 'lucide-react'
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts'

const MOODS = [
  { value: 1, emoji: '😞', label: 'Rough' },
  { value: 2, emoji: '😕', label: 'Low' },
  { value: 3, emoji: '😐', label: 'Okay' },
  { value: 4, emoji: '😊', label: 'Good' },
  { value: 5, emoji: '🤩', label: 'Amazing' },
]

const AFFIRMATIONS = [
  "You're doing an incredible job. Your content matters.",
  "Rest is productive. Taking breaks makes better content.",
  "Comparison is the thief of joy. Your journey is unique.",
  "One great piece of content beats ten mediocre ones.",
  "Your audience loves you for being you — not perfect.",
  "It's okay to set boundaries with brands and collaborations.",
  "Small consistent steps compound into massive growth.",
  "You don't have to be on every platform. Focus wins.",
]

const BURNOUT_TIPS = [
  { icon: '📵', title: 'Digital detox', desc: 'Schedule 2-hour blocks daily with no social media' },
  { icon: '🧘', title: 'Content batching', desc: 'Film 5 videos in one session, post over 2 weeks' },
  { icon: '💬', title: 'Delegate engagement', desc: 'Hire a VA for DM replies and comment management' },
  { icon: '🎯', title: 'Say no more', desc: 'Decline deals that don\'t align with your values' },
  { icon: '🌿', title: 'Nature breaks', desc: '20-minute outdoor walks reset creative energy' },
  { icon: '🔋', title: 'Energy audit', desc: 'Track which content type energizes vs drains you' },
]

export default function WellnessPage() {
  const [logs, setLogs] = useState<WellnessLog[]>([])
  const [todayLog, setTodayLog] = useState<Partial<WellnessLog>>({})
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [userId, setUserId] = useState('')
  const [affirmation] = useState(AFFIRMATIONS[Math.floor(Math.random() * AFFIRMATIONS.length)])
  const [burnoutScore, setBurnoutScore] = useState<number | null>(null)
  const supabase = createClient()

  const today = new Date().toISOString().split('T')[0]

  const load = useCallback(async (uid: string) => {
    const { data } = await supabase.from('wellness_logs').select('*').eq('user_id', uid).order('date', { ascending: false }).limit(30)
    if (data) {
      setLogs(data)
      const todayEntry = data.find(l => l.date === today)
      if (todayEntry) setTodayLog(todayEntry)
    }
  }, [supabase, today])

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user) { setUserId(user.id); load(user.id) }
    })
  }, [supabase, load])

  useEffect(() => {
    if (logs.length >= 3) {
      const recent = logs.slice(0, 7)
      const avgMood = recent.filter(l => l.mood).reduce((s, l) => s + (l.mood || 0), 0) / recent.filter(l => l.mood).length
      const avgStress = recent.filter(l => l.stress).reduce((s, l) => s + (l.stress || 0), 0) / recent.filter(l => l.stress).length
      const avgEnergy = recent.filter(l => l.energy).reduce((s, l) => s + (l.energy || 0), 0) / recent.filter(l => l.energy).length
      const score = Math.round((avgMood + (6 - avgStress) + avgEnergy) / 3 * 20)
      setBurnoutScore(score)
    }
  }, [logs])

  const saveLog = async () => {
    setSaving(true)
    const existingId = logs.find(l => l.date === today)?.id
    if (existingId) {
      const { data } = await supabase.from('wellness_logs').update({ ...todayLog, date: today }).eq('id', existingId).select().single()
      if (data) setLogs(l => l.map(x => x.id === data.id ? data : x))
    } else {
      const { data } = await supabase.from('wellness_logs').insert({ ...todayLog, user_id: userId, date: today }).select().single()
      if (data) setLogs(l => [data, ...l])
    }
    setSaving(false)
    setSaved(true)
    setTimeout(() => setSaved(false), 3000)
  }

  const chartData = logs.slice(0, 14).reverse().map(l => ({
    date: new Date(l.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
    mood: l.mood,
    energy: l.energy,
    stress: l.stress,
  }))

  const avgMood7d = logs.slice(0, 7).filter(l => l.mood).length > 0
    ? (logs.slice(0, 7).filter(l => l.mood).reduce((s, l) => s + (l.mood || 0), 0) / logs.slice(0, 7).filter(l => l.mood).length).toFixed(1)
    : null

  const burnoutLevel = burnoutScore === null ? null : burnoutScore >= 70 ? 'healthy' : burnoutScore >= 45 ? 'moderate' : 'risk'
  const burnoutConfig = {
    healthy: { label: 'You\'re thriving! 🌟', color: 'text-green-700', bg: 'bg-green-50 border-green-200' },
    moderate: { label: 'Watch your energy ⚠️', color: 'text-yellow-700', bg: 'bg-yellow-50 border-yellow-200' },
    risk: { label: 'Burnout risk detected 🔴', color: 'text-red-700', bg: 'bg-red-50 border-red-200' },
  }

  return (
    <div className="max-w-5xl mx-auto fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Wellness</h1>
          <p className="text-sm text-gray-500 mt-0.5">Track your mental health and prevent creator burnout</p>
        </div>
      </div>

      {/* Daily affirmation */}
      <div className="card gradient-hero text-white mb-6">
        <div className="flex items-start gap-3">
          <Sparkles className="w-5 h-5 text-yellow-300 shrink-0 mt-0.5" />
          <p className="text-base font-medium leading-relaxed">{affirmation}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Today's check-in */}
        <div className="lg:col-span-2 space-y-5">
          <div className="card">
            <h2 className="section-title flex items-center gap-2"><Heart className="w-4 h-4 text-pink-500" /> Today&apos;s check-in</h2>

            <div className="space-y-5">
              {/* Mood */}
              <div>
                <label className="label">How are you feeling? *</label>
                <div className="flex gap-2">
                  {MOODS.map(m => (
                    <button
                      key={m.value}
                      onClick={() => setTodayLog(x => ({ ...x, mood: m.value }))}
                      className={`flex-1 py-2.5 rounded-xl text-center text-xl transition-all ${todayLog.mood === m.value ? 'bg-brand-100 ring-2 ring-brand-400 scale-105' : 'bg-gray-50 hover:bg-gray-100'}`}
                    >
                      {m.emoji}
                      <p className="text-xs text-gray-500 mt-1">{m.label}</p>
                    </button>
                  ))}
                </div>
              </div>

              {/* Energy / Stress / Creativity sliders */}
              {[
                { key: 'energy', label: 'Energy level', emoji: '⚡', color: 'accent-yellow-500' },
                { key: 'stress', label: 'Stress level', emoji: '😰', color: 'accent-red-500' },
                { key: 'creativity', label: 'Creativity', emoji: '🎨', color: 'accent-purple-500' },
              ].map(({ key, label, emoji, color }) => (
                <div key={key}>
                  <div className="flex justify-between mb-2">
                    <label className="label mb-0">{emoji} {label}</label>
                    <span className="text-sm font-medium text-gray-700">{(todayLog as Record<string, number>)[key] || 0}/5</span>
                  </div>
                  <input
                    type="range"
                    min={1} max={5} step={1}
                    value={(todayLog as Record<string, number>)[key] || 0}
                    onChange={e => setTodayLog(x => ({ ...x, [key]: Number(e.target.value) }))}
                    className={`w-full h-2 rounded-full ${color}`}
                  />
                  <div className="flex justify-between text-xs text-gray-300 mt-0.5">
                    <span>Low</span><span>High</span>
                  </div>
                </div>
              ))}

              {/* Sleep */}
              <div>
                <label className="label"><Moon className="w-3.5 h-3.5 inline mr-1" />Hours slept</label>
                <input
                  type="number"
                  min={0} max={12} step={0.5}
                  className="input w-28"
                  value={todayLog.sleep_hours || ''}
                  onChange={e => setTodayLog(x => ({ ...x, sleep_hours: Number(e.target.value) }))}
                  placeholder="7.5"
                />
              </div>

              <div>
                <label className="label">🙏 What are you grateful for today?</label>
                <textarea className="input resize-none" rows={2} value={todayLog.gratitude || ''} onChange={e => setTodayLog(x => ({ ...x, gratitude: e.target.value }))} placeholder="I'm grateful for..." />
              </div>

              <div>
                <label className="label">📓 Private notes</label>
                <textarea className="input resize-none" rows={2} value={todayLog.notes || ''} onChange={e => setTodayLog(x => ({ ...x, notes: e.target.value }))} placeholder="How was your day really?" />
              </div>

              <button onClick={saveLog} disabled={saving || !todayLog.mood} className={`btn-primary w-full justify-center ${saved ? 'bg-green-600 hover:bg-green-600' : ''}`}>
                <Save className="w-4 h-4" />
                {saved ? '✓ Saved!' : saving ? 'Saving...' : 'Save check-in'}
              </button>
            </div>
          </div>

          {/* 14-day chart */}
          {chartData.length > 1 && (
            <div className="card">
              <h2 className="section-title">14-day wellbeing trend</h2>
              <div className="h-48">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData}>
                    <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#9ca3af' }} axisLine={false} tickLine={false} />
                    <YAxis domain={[0, 5]} ticks={[1, 2, 3, 4, 5]} tick={{ fontSize: 10, fill: '#9ca3af' }} axisLine={false} tickLine={false} />
                    <Tooltip />
                    <Line type="monotone" dataKey="mood" stroke="#ec4899" strokeWidth={2} dot={false} name="Mood" />
                    <Line type="monotone" dataKey="energy" stroke="#eab308" strokeWidth={2} dot={false} name="Energy" />
                    <Line type="monotone" dataKey="stress" stroke="#ef4444" strokeWidth={1.5} dot={false} strokeDasharray="4 2" name="Stress" />
                  </LineChart>
                </ResponsiveContainer>
              </div>
              <div className="flex gap-4 mt-2">
                <div className="flex items-center gap-1.5 text-xs text-gray-500"><div className="w-3 h-0.5 bg-pink-500 rounded" /> Mood</div>
                <div className="flex items-center gap-1.5 text-xs text-gray-500"><div className="w-3 h-0.5 bg-yellow-500 rounded" /> Energy</div>
                <div className="flex items-center gap-1.5 text-xs text-gray-500"><div className="w-3 h-0.5 bg-red-400 rounded" style={{ background: 'repeating-linear-gradient(90deg,#f87171 0,#f87171 4px,transparent 4px,transparent 6px)' }} /> Stress</div>
              </div>
            </div>
          )}
        </div>

        {/* Right panel */}
        <div className="space-y-4">
          {/* Burnout score */}
          <div className="card">
            <h2 className="section-title flex items-center gap-2"><TrendingUp className="w-4 h-4 text-brand-500" /> Wellness score</h2>
            {burnoutScore === null ? (
              <p className="text-sm text-gray-400">Log 3+ days to see your score</p>
            ) : (
              <>
                <div className="flex items-center justify-center my-4">
                  <div className="relative w-24 h-24">
                    <svg viewBox="0 0 36 36" className="w-24 h-24 -rotate-90">
                      <path d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" fill="none" stroke="#e5e7eb" strokeWidth="3" />
                      <path d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" fill="none" stroke={burnoutLevel === 'healthy' ? '#22c55e' : burnoutLevel === 'moderate' ? '#eab308' : '#ef4444'} strokeWidth="3" strokeDasharray={`${burnoutScore}, 100`} />
                    </svg>
                    <div className="absolute inset-0 flex items-center justify-center">
                      <span className="text-2xl font-bold text-gray-900">{burnoutScore}</span>
                    </div>
                  </div>
                </div>
                <div className={`px-3 py-2 rounded-lg border text-center ${burnoutConfig[burnoutLevel!].bg}`}>
                  <p className={`text-sm font-medium ${burnoutConfig[burnoutLevel!].color}`}>{burnoutConfig[burnoutLevel!].label}</p>
                </div>
              </>
            )}
            {avgMood7d && (
              <div className="mt-3 pt-3 border-t border-gray-100">
                <p className="text-xs text-gray-500">7-day avg mood: <span className="font-medium text-gray-900">{avgMood7d}/5</span></p>
              </div>
            )}
          </div>

          {/* Burnout prevention tips */}
          <div className="card">
            <h2 className="section-title">Burnout prevention</h2>
            <div className="space-y-3">
              {BURNOUT_TIPS.map(tip => (
                <div key={tip.title} className="flex items-start gap-3">
                  <span className="text-lg">{tip.icon}</span>
                  <div>
                    <p className="text-sm font-medium text-gray-800">{tip.title}</p>
                    <p className="text-xs text-gray-500">{tip.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Streak */}
          <div className="card">
            <h2 className="section-title">Check-in streak 🔥</h2>
            <div className="flex flex-wrap gap-1.5">
              {Array.from({ length: 14 }, (_, i) => {
                const d = new Date()
                d.setDate(d.getDate() - (13 - i))
                const ds = d.toISOString().split('T')[0]
                const logged = logs.some(l => l.date === ds)
                return (
                  <div key={ds} className={`w-7 h-7 rounded-md flex items-center justify-center text-xs ${logged ? 'bg-brand-600 text-white' : 'bg-gray-100 text-gray-300'}`}>
                    {logged ? '✓' : d.getDate()}
                  </div>
                )
              })}
            </div>
            <p className="text-xs text-gray-400 mt-2">Last 14 days</p>
          </div>
        </div>
      </div>
    </div>
  )
}

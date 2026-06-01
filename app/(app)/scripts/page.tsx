'use client'

import { useState, useEffect, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import type { Script } from '@/types'
import { Plus, X, Save, Trash2, Sparkles, Star, Copy, CheckCheck, Search } from 'lucide-react'

const PLATFORMS = ['instagram', 'youtube', 'tiktok', 'twitter', 'linkedin', 'podcast']

const EMPTY: Script = {
  id: '', user_id: '', title: '', topic: null, platform: 'instagram',
  duration_seconds: null, hook: null, content: null, call_to_action: null,
  tags: [], is_ai_generated: false, is_favorite: false, created_at: '', updated_at: '',
}

export default function ScriptsPage() {
  const [scripts, setScripts] = useState<Script[]>([])
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState<Script>(EMPTY)
  const [isNew, setIsNew] = useState(true)
  const [saving, setSaving] = useState(false)
  const [userId, setUserId] = useState('')
  const [search, setSearch] = useState('')
  const [copied, setCopied] = useState<string | null>(null)
  const [aiLoading, setAiLoading] = useState(false)
  const [aiTopic, setAiTopic] = useState('')
  const [aiPlatform, setAiPlatform] = useState('instagram')
  const [aiDuration, setAiDuration] = useState(60)
  const [showAiPanel, setShowAiPanel] = useState(false)
  const [filterFav, setFilterFav] = useState(false)
  const supabase = createClient()

  const load = useCallback(async (uid: string) => {
    const { data } = await supabase.from('scripts').select('*').eq('user_id', uid).order('created_at', { ascending: false })
    if (data) setScripts(data)
  }, [supabase])

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user) { setUserId(user.id); load(user.id) }
    })
  }, [supabase, load])

  const openNew = () => { setEditing(EMPTY); setIsNew(true); setShowForm(true) }
  const openEdit = (s: Script) => { setEditing(s); setIsNew(false); setShowForm(true) }

  const save = async () => {
    if (!editing.title.trim()) return
    setSaving(true)

    // Remove empty id and timestamps so DB defaults handle them
    const { id, created_at, updated_at, ...rest } = editing
    const payload = { ...rest, user_id: userId }

    if (isNew) {
      const { data, error } = await supabase.from('scripts').insert(payload).select().single()
      if (data) setScripts(p => [data, ...p])
      if (error) console.error(error)
    } else {
      const { data, error } = await supabase.from('scripts').update(payload).eq('id', editing.id).select().single()
      if (data) setScripts(p => p.map(x => x.id === data.id ? data : x))
      if (error) console.error(error)
    }
    setSaving(false)
    setShowForm(false)
  }

  const deleteScript = async (id: string) => {
    await supabase.from('scripts').delete().eq('id', id)
    setScripts(p => p.filter(x => x.id !== id))
    setShowForm(false)
  }

  const toggleFav = async (id: string, val: boolean) => {
    await supabase.from('scripts').update({ is_favorite: !val }).eq('id', id)
    setScripts(p => p.map(x => x.id === id ? { ...x, is_favorite: !val } : x))
  }

  const copyScript = (text: string, id: string) => {
    navigator.clipboard.writeText(text)
    setCopied(id)
    setTimeout(() => setCopied(null), 2000)
  }

  const generateScript = async () => {
    if (!aiTopic) return
    setAiLoading(true)
    try {
      const res = await fetch('/api/gemini', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: `Write a complete ${aiDuration}-second script for ${aiPlatform} about: "${aiTopic}". 
Return ONLY a JSON with these fields:
- title: catchy video title
- hook: first 3-5 seconds attention-grabbing opening line
- content: full script broken into sections with [SECTION] markers, include timing cues
- call_to_action: closing CTA line
- tags: array of 5-7 relevant hashtags

The script should be conversational, engaging, and optimized for ${aiPlatform}.`,
          type: 'script'
        })
      })
      const data = await res.json()
      if (data.result) {
        try {
          const parsed = JSON.parse(data.result.replace(/```json|```/g, '').trim())
          setEditing({
            ...EMPTY,
            title: parsed.title || aiTopic,
            topic: aiTopic,
            platform: aiPlatform,
            duration_seconds: aiDuration,
            hook: Array.isArray(parsed.hook) || typeof parsed.hook === 'object' ? JSON.stringify(parsed.hook) : (parsed.hook || null),
            content: Array.isArray(parsed.content) || typeof parsed.content === 'object' ? JSON.stringify(parsed.content, null, 2) : (parsed.content || null),
            call_to_action: Array.isArray(parsed.call_to_action) || typeof parsed.call_to_action === 'object' ? JSON.stringify(parsed.call_to_action) : (parsed.call_to_action || null),
            tags: parsed.tags || [],
            is_ai_generated: true,
          })
          setShowAiPanel(false)
          setShowForm(true)
          setIsNew(true)
        } catch {
          setEditing({ ...EMPTY, title: aiTopic, topic: aiTopic, platform: aiPlatform, content: data.result, is_ai_generated: true })
          setShowAiPanel(false)
          setShowForm(true)
          setIsNew(true)
        }
      }
    } catch {}
    setAiLoading(false)
  }

  const filtered = scripts
    .filter(s => filterFav ? s.is_favorite : true)
    .filter(s => search ? (s.title.toLowerCase().includes(search.toLowerCase()) || s.topic?.toLowerCase().includes(search.toLowerCase())) : true)

  const fullText = (s: Script) => [s.hook, s.content, s.call_to_action].filter(Boolean).join('\n\n')

  return (
    <div className="max-w-7xl mx-auto fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Scripts</h1>
          <p className="text-sm text-gray-500 mt-0.5">AI-powered script library for all your content</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => setShowAiPanel(true)} className="btn-primary">
            <Sparkles className="w-4 h-4" /> AI Script Writer
          </button>
          <button onClick={openNew} className="btn-secondary">
            <Plus className="w-4 h-4" /> Blank script
          </button>
        </div>
      </div>

      {/* Search & filter */}
      <div className="flex items-center gap-3 mb-5">
        <div className="flex items-center gap-2 bg-white border border-gray-200 rounded-lg px-3 py-2 flex-1 max-w-sm">
          <Search className="w-4 h-4 text-gray-400" />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search scripts..." className="bg-transparent text-sm outline-none flex-1" />
        </div>
        <button onClick={() => setFilterFav(!filterFav)} className={`flex items-center gap-1.5 text-sm px-3 py-2 rounded-lg border transition-colors ${filterFav ? 'bg-yellow-50 border-yellow-200 text-yellow-700' : 'bg-white border-gray-200 text-gray-600'}`}>
          <Star className={`w-4 h-4 ${filterFav ? 'fill-yellow-400 text-yellow-400' : ''}`} />
          Favorites
        </button>
      </div>

      {/* Scripts grid */}
      {filtered.length === 0 ? (
        <div className="card text-center py-16">
          <Sparkles className="w-10 h-10 text-brand-300 mx-auto mb-3" />
          <p className="text-gray-500 mb-2">No scripts yet. Let AI write your first one!</p>
          <button onClick={() => setShowAiPanel(true)} className="btn-primary">Generate with AI</button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map(script => (
            <div key={script.id} className="card cursor-pointer hover:shadow-md transition-shadow hover:border-brand-200 flex flex-col" onClick={() => openEdit(script)}>
              <div className="flex items-start justify-between mb-2">
                <h3 className="font-medium text-gray-900 leading-tight flex-1 pr-2 line-clamp-2">{script.title}</h3>
                <button
                  onClick={e => { e.stopPropagation(); toggleFav(script.id, script.is_favorite) }}
                  className="shrink-0 mt-0.5"
                >
                  <Star className={`w-4 h-4 ${script.is_favorite ? 'fill-yellow-400 text-yellow-400' : 'text-gray-300 hover:text-yellow-400'}`} />
                </button>
              </div>

              {script.hook && (
                <p className="text-xs text-brand-600 bg-brand-50 rounded-lg px-2.5 py-1.5 mb-3 line-clamp-2">
                  🎣 {script.hook}
                </p>
              )}

              {script.content && (
                <p className="text-xs text-gray-500 line-clamp-3 flex-1">{script.content}</p>
              )}

              <div className="flex items-center justify-between mt-3 pt-3 border-t border-gray-100">
                <div className="flex items-center gap-2">
                  <span className="badge bg-gray-100 text-gray-600 capitalize text-xs">{script.platform}</span>
                  {script.is_ai_generated && <span className="badge bg-purple-100 text-purple-700 text-xs">AI</span>}
                  {script.duration_seconds && <span className="text-xs text-gray-400">{Math.floor(script.duration_seconds / 60)}:{String(script.duration_seconds % 60).padStart(2, '0')}</span>}
                </div>
                <button
                  onClick={e => { e.stopPropagation(); copyScript(fullText(script), script.id) }}
                  className="p-1 rounded hover:bg-gray-100"
                >
                  {copied === script.id ? <CheckCheck className="w-3.5 h-3.5 text-green-600" /> : <Copy className="w-3.5 h-3.5 text-gray-400" />}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* AI Generator panel */}
      {showAiPanel && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-6">
            <div className="flex items-center justify-between mb-5">
              <h2 className="font-semibold text-gray-900 flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-purple-500" /> AI Script Generator
              </h2>
              <button onClick={() => setShowAiPanel(false)}><X className="w-5 h-5 text-gray-400" /></button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="label">What&apos;s your content about? *</label>
                <textarea className="input resize-none" rows={3} value={aiTopic} onChange={e => setAiTopic(e.target.value)} placeholder="e.g. How I gained 10K followers in 30 days using Reels..." />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label">Platform</label>
                  <select className="input" value={aiPlatform} onChange={e => setAiPlatform(e.target.value)}>
                    {PLATFORMS.map(p => <option key={p} value={p} className="capitalize">{p}</option>)}
                  </select>
                </div>
                <div>
                  <label className="label">Duration (seconds)</label>
                  <select className="input" value={aiDuration} onChange={e => setAiDuration(Number(e.target.value))}>
                    <option value={30}>30 sec — Reel</option>
                    <option value={60}>60 sec — Short</option>
                    <option value={90}>90 sec — Reel</option>
                    <option value={180}>3 min — Video</option>
                    <option value={300}>5 min — Video</option>
                    <option value={600}>10 min — Video</option>
                    <option value={900}>15 min — Video</option>
                  </select>
                </div>
              </div>
              <button onClick={generateScript} disabled={aiLoading || !aiTopic.trim()} className="btn-primary w-full justify-center py-3">
                <Sparkles className="w-4 h-4" />
                {aiLoading ? 'Writing your script...' : 'Generate script'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Script editor */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex">
          <div className="flex-1 bg-black/30" onClick={() => setShowForm(false)} />
          <div className="w-full max-w-lg bg-white shadow-xl flex flex-col">
            <div className="flex items-center justify-between p-4 border-b border-gray-100">
              <h2 className="font-semibold text-gray-900">{isNew ? 'New script' : 'Edit script'}</h2>
              <div className="flex items-center gap-2">
                {!isNew && <button onClick={() => deleteScript(editing.id)} className="btn-ghost text-red-500"><Trash2 className="w-4 h-4" /></button>}
                <button onClick={() => copyScript(fullText(editing), 'form')} className="btn-ghost">
                  {copied === 'form' ? <CheckCheck className="w-4 h-4 text-green-600" /> : <Copy className="w-4 h-4" />}
                </button>
                <button onClick={() => setShowForm(false)}><X className="w-5 h-5 text-gray-400" /></button>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              <div>
                <label className="label">Title *</label>
                <input className="input" value={editing.title} onChange={e => setEditing(x => ({ ...x, title: e.target.value }))} placeholder="Script title" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label">Platform</label>
                  <select className="input" value={editing.platform || 'instagram'} onChange={e => setEditing(x => ({ ...x, platform: e.target.value }))}>
                    {PLATFORMS.map(p => <option key={p} value={p} className="capitalize">{p}</option>)}
                  </select>
                </div>
                <div>
                  <label className="label">Duration (seconds)</label>
                  <input type="number" className="input" value={editing.duration_seconds || ''} onChange={e => setEditing(x => ({ ...x, duration_seconds: e.target.value ? Number(e.target.value) : null }))} placeholder="60" />
                </div>
              </div>
              <div>
                <label className="label">🎣 Hook (first 3–5 seconds)</label>
                <textarea className="input resize-none" rows={2} value={editing.hook || ''} onChange={e => setEditing(x => ({ ...x, hook: e.target.value }))} placeholder="Stop scrolling! What if I told you..." />
              </div>
              <div>
                <label className="label">📝 Full script</label>
                <textarea className="input resize-none" rows={12} value={editing.content || ''} onChange={e => setEditing(x => ({ ...x, content: e.target.value }))} placeholder="Your full script here..." />
              </div>
              <div>
                <label className="label">📣 Call to action</label>
                <input className="input" value={editing.call_to_action || ''} onChange={e => setEditing(x => ({ ...x, call_to_action: e.target.value }))} placeholder="Follow for more, link in bio..." />
              </div>
              <div>
                <label className="label">Tags</label>
                <input className="input" value={editing.tags.join(', ')} onChange={e => setEditing(x => ({ ...x, tags: e.target.value.split(',').map(t => t.trim()).filter(Boolean) }))} placeholder="#reels, #creator" />
              </div>
            </div>
            <div className="p-4 border-t border-gray-100">
              <button onClick={save} disabled={saving || !editing.title.trim()} className="btn-primary w-full justify-center">
                <Save className="w-4 h-4" />
                {saving ? 'Saving...' : 'Save script'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

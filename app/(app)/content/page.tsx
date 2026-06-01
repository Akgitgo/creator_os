'use client'

import { useState, useEffect, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import type { ContentPost } from '@/types'
import { Plus, X, Sparkles, Instagram, Youtube, Twitter, Linkedin, Video, Save, Trash2, LayoutGrid, List } from 'lucide-react'

const PLATFORMS = ['instagram', 'youtube', 'tiktok', 'twitter', 'linkedin', 'facebook', 'threads']
const STATUSES: ContentPost['status'][] = ['idea', 'scripting', 'recording', 'editing', 'scheduled', 'published']

const statusConfig = {
  idea: { label: 'Ideas', color: 'bg-gray-100', badge: 'bg-gray-100 text-gray-600' },
  scripting: { label: 'Scripting', color: 'bg-blue-50', badge: 'bg-blue-100 text-blue-700' },
  recording: { label: 'Recording', color: 'bg-yellow-50', badge: 'bg-yellow-100 text-yellow-700' },
  editing: { label: 'Editing', color: 'bg-orange-50', badge: 'bg-orange-100 text-orange-700' },
  scheduled: { label: 'Scheduled', color: 'bg-purple-50', badge: 'bg-purple-100 text-purple-700' },
  published: { label: 'Published', color: 'bg-green-50', badge: 'bg-green-100 text-green-700' },
}

const platformIcon: Record<string, React.ReactNode> = {
  instagram: <Instagram className="w-3.5 h-3.5" />,
  youtube: <Youtube className="w-3.5 h-3.5" />,
  twitter: <Twitter className="w-3.5 h-3.5" />,
  linkedin: <Linkedin className="w-3.5 h-3.5" />,
  tiktok: <Video className="w-3.5 h-3.5" />,
}

const EMPTY: ContentPost = {
  id: '', user_id: '', title: '', description: null, content: null,
  platform: 'instagram', status: 'idea', scheduled_at: null, published_at: null,
  tags: [], media_urls: [], notes: null, ai_generated: false,
  created_at: '', updated_at: '',
}

export default function ContentPage() {
  const [posts, setPosts] = useState<ContentPost[]>([])
  const [view, setView] = useState<'kanban' | 'list'>('kanban')
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState<ContentPost>(EMPTY)
  const [isNew, setIsNew] = useState(true)
  const [saving, setSaving] = useState(false)
  const [aiLoading, setAiLoading] = useState(false)
  const [userId, setUserId] = useState('')
  const [filterPlatform, setFilterPlatform] = useState('all')
  const supabase = createClient()

  const load = useCallback(async (uid: string) => {
    const { data } = await supabase.from('content_posts').select('*').eq('user_id', uid).order('created_at', { ascending: false })
    if (data) setPosts(data)
  }, [supabase])

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user) { setUserId(user.id); load(user.id) }
    })
  }, [supabase, load])

  const openNew = (status: ContentPost['status'] = 'idea') => {
    setEditing({ ...EMPTY, status })
    setIsNew(true)
    setShowForm(true)
  }

  const openEdit = (post: ContentPost) => {
    setEditing(post)
    setIsNew(false)
    setShowForm(true)
  }

  const save = async () => {
    if (!editing.title.trim()) return
    setSaving(true)

    // Remove empty id and timestamps so DB defaults handle them
    const { id, created_at, updated_at, ...rest } = editing
    const payload = { ...rest, user_id: userId }

    if (isNew) {
      const { data, error } = await supabase.from('content_posts').insert(payload).select().single()
      if (data) setPosts(p => [data, ...p])
      if (error) console.error(error)
    } else {
      const { data, error } = await supabase.from('content_posts').update(payload).eq('id', editing.id).select().single()
      if (data) setPosts(p => p.map(x => x.id === data.id ? data : x))
      if (error) console.error(error)
    }
    setSaving(false)
    setShowForm(false)
  }

  const deletePost = async (id: string) => {
    await supabase.from('content_posts').delete().eq('id', id)
    setPosts(p => p.filter(x => x.id !== id))
    setShowForm(false)
  }

  const generateIdea = async () => {
    setAiLoading(true)
    try {
      const res = await fetch('/api/gemini', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: `Generate a creative and engaging content idea for ${editing.platform || 'social media'}. Return a JSON with: title (catchy headline), description (2-sentence brief), content (full script outline), tags (array of 5 hashtags).`,
          type: 'content_idea'
        })
      })
      const data = await res.json()
      if (data.result) {
        try {
          const parsed = JSON.parse(data.result.replace(/```json|```/g, '').trim())
          const contentStr = typeof parsed.content === 'string' ? parsed.content : JSON.stringify(parsed.content, null, 2)
          setEditing(e => ({ ...e, ...parsed, content: contentStr, ai_generated: true }))
        } catch {
          setEditing(e => ({ ...e, description: data.result, ai_generated: true }))
        }
      }
    } catch {}
    setAiLoading(false)
  }

  const filteredPosts = filterPlatform === 'all' ? posts : posts.filter(p => p.platform === filterPlatform)

  return (
    <div className="max-w-full fade-in">
      {/* Header */}
      <div className="page-header">
        <div>
          <h1 className="page-title">Content</h1>
          <p className="text-sm text-gray-500 mt-0.5">Plan, track, and manage your content pipeline</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center bg-gray-100 rounded-lg p-1">
            <button onClick={() => setView('kanban')} className={`p-1.5 rounded-md transition-colors ${view === 'kanban' ? 'bg-white shadow-sm' : 'text-gray-500'}`}>
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button onClick={() => setView('list')} className={`p-1.5 rounded-md transition-colors ${view === 'list' ? 'bg-white shadow-sm' : 'text-gray-500'}`}>
              <List className="w-4 h-4" />
            </button>
          </div>
          <select value={filterPlatform} onChange={e => setFilterPlatform(e.target.value)} className="input w-auto text-sm py-1.5">
            <option value="all">All platforms</option>
            {PLATFORMS.map(p => <option key={p} value={p}>{p}</option>)}
          </select>
          <button onClick={() => openNew()} className="btn-primary">
            <Plus className="w-4 h-4" /> New content
          </button>
        </div>
      </div>

      {/* Kanban view */}
      {view === 'kanban' && (
        <div className="flex gap-4 overflow-x-auto pb-4">
          {STATUSES.map(status => {
            const cols = filteredPosts.filter(p => p.status === status)
            const cfg = statusConfig[status]
            return (
              <div key={status} className={`kanban-col flex-shrink-0 w-64 ${cfg.color}`}>
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-xs font-semibold text-gray-600 uppercase tracking-wide">{cfg.label}</h3>
                  <div className="flex items-center gap-1">
                    <span className="text-xs bg-white rounded-full px-2 py-0.5 text-gray-500">{cols.length}</span>
                    <button onClick={() => openNew(status)} className="w-5 h-5 rounded flex items-center justify-center hover:bg-white text-gray-400 hover:text-gray-600">
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <div className="space-y-2">
                  {cols.map(post => (
                    <div
                      key={post.id}
                      onClick={() => openEdit(post)}
                      className="bg-white rounded-lg p-3 shadow-sm cursor-pointer hover:shadow-md transition-shadow border border-transparent hover:border-brand-100"
                    >
                      <p className="text-sm font-medium text-gray-900 leading-tight mb-1.5 line-clamp-2">{post.title}</p>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1 text-gray-400 text-xs">
                          {platformIcon[post.platform] || <Video className="w-3.5 h-3.5" />}
                          <span className="capitalize">{post.platform}</span>
                        </div>
                        {post.scheduled_at && (
                          <span className="text-xs text-gray-400">
                            {new Date(post.scheduled_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                          </span>
                        )}
                      </div>
                      {post.tags.length > 0 && (
                        <div className="flex gap-1 mt-2 flex-wrap">
                          {post.tags.slice(0, 2).map(t => (
                            <span key={t} className="text-xs bg-brand-50 text-brand-600 px-1.5 py-0.5 rounded">{t}</span>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* List view */}
      {view === 'list' && (
        <div className="card">
          {filteredPosts.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-gray-400">No content yet. Start planning!</p>
              <button onClick={() => openNew()} className="btn-primary mt-3 text-sm">Add first content</button>
            </div>
          ) : (
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-100 text-xs text-gray-400 uppercase">
                  <th className="text-left py-2 px-3">Title</th>
                  <th className="text-left py-2 px-3">Platform</th>
                  <th className="text-left py-2 px-3">Status</th>
                  <th className="text-left py-2 px-3">Scheduled</th>
                </tr>
              </thead>
              <tbody>
                {filteredPosts.map(post => (
                  <tr
                    key={post.id}
                    onClick={() => openEdit(post)}
                    className="border-b border-gray-50 hover:bg-gray-50 cursor-pointer"
                  >
                    <td className="py-3 px-3 text-sm font-medium text-gray-900">{post.title}</td>
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-1 text-xs text-gray-500 capitalize">
                        {platformIcon[post.platform]}{post.platform}
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <span className={`badge ${statusConfig[post.status]?.badge}`}>{post.status}</span>
                    </td>
                    <td className="py-3 px-3 text-xs text-gray-400">
                      {post.scheduled_at ? new Date(post.scheduled_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* Slide-out form */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex">
          <div className="flex-1 bg-black/30" onClick={() => setShowForm(false)} />
          <div className="w-full max-w-lg bg-white shadow-xl flex flex-col overflow-hidden">
            <div className="flex items-center justify-between p-4 border-b border-gray-100">
              <h2 className="font-semibold text-gray-900">{isNew ? 'New content' : 'Edit content'}</h2>
              <div className="flex items-center gap-2">
                {!isNew && (
                  <button onClick={() => deletePost(editing.id)} className="btn-ghost text-red-500 hover:bg-red-50">
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
                <button onClick={() => setShowForm(false)}>
                  <X className="w-5 h-5 text-gray-400" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {/* AI Generate */}
              <button
                onClick={generateIdea}
                disabled={aiLoading}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-gradient-to-r from-purple-500 to-brand-600 text-white rounded-lg text-sm font-medium hover:opacity-90 transition disabled:opacity-50"
              >
                <Sparkles className="w-4 h-4" />
                {aiLoading ? 'Generating idea...' : 'Generate with AI'}
              </button>

              <div>
                <label className="label">Title *</label>
                <input className="input" value={editing.title} onChange={e => setEditing(x => ({ ...x, title: e.target.value }))} placeholder="Your content title" />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label">Platform</label>
                  <select className="input" value={editing.platform} onChange={e => setEditing(x => ({ ...x, platform: e.target.value as ContentPost['platform'] }))}>
                    {PLATFORMS.map(p => <option key={p} value={p} className="capitalize">{p}</option>)}
                  </select>
                </div>
                <div>
                  <label className="label">Status</label>
                  <select className="input" value={editing.status} onChange={e => setEditing(x => ({ ...x, status: e.target.value as ContentPost['status'] }))}>
                    {STATUSES.map(s => <option key={s} value={s}>{statusConfig[s].label}</option>)}
                  </select>
                </div>
              </div>

              <div>
                <label className="label">Description</label>
                <textarea className="input resize-none" rows={3} value={editing.description || ''} onChange={e => setEditing(x => ({ ...x, description: e.target.value }))} placeholder="Brief overview..." />
              </div>

              <div>
                <label className="label">Script / Content</label>
                <textarea className="input resize-none" rows={6} value={editing.content || ''} onChange={e => setEditing(x => ({ ...x, content: e.target.value }))} placeholder="Full script or content outline..." />
              </div>

              <div>
                <label className="label">Schedule date</label>
                <input type="datetime-local" className="input" value={editing.scheduled_at ? editing.scheduled_at.slice(0, 16) : ''} onChange={e => setEditing(x => ({ ...x, scheduled_at: e.target.value || null }))} />
              </div>

              <div>
                <label className="label">Tags (comma separated)</label>
                <input className="input" value={editing.tags.join(', ')} onChange={e => setEditing(x => ({ ...x, tags: e.target.value.split(',').map(t => t.trim()).filter(Boolean) }))} placeholder="#reels, #creator, #sponsored" />
              </div>

              <div>
                <label className="label">Notes</label>
                <textarea className="input resize-none" rows={2} value={editing.notes || ''} onChange={e => setEditing(x => ({ ...x, notes: e.target.value }))} placeholder="Internal notes..." />
              </div>
            </div>

            <div className="p-4 border-t border-gray-100">
              <button onClick={save} disabled={saving || !editing.title.trim()} className="btn-primary w-full justify-center">
                <Save className="w-4 h-4" />
                {saving ? 'Saving...' : 'Save content'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

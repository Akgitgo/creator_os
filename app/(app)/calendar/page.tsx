'use client'

import { useState, useEffect, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import type { ContentPost, Reminder, Meeting } from '@/types'
import { Plus, X, Save, Trash2, ChevronLeft, ChevronRight, Bell, Calendar, Video, Link as LinkIcon } from 'lucide-react'

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

const EMPTY_REMINDER = {
  title: '', description: '', reminder_type: 'general' as Reminder['reminder_type'],
  due_at: '', is_completed: false, priority: 'medium' as Reminder['priority'],
  related_brand_deal_id: null, related_content_post_id: null,
}

export default function CalendarPage() {
  const [posts, setPosts] = useState<ContentPost[]>([])
  const [reminders, setReminders] = useState<Reminder[]>([])
  const [meetings, setMeetings] = useState<Meeting[]>([])
  const [currentDate, setCurrentDate] = useState(new Date())
  const [selectedDate, setSelectedDate] = useState<string | null>(null)
  const [showReminderForm, setShowReminderForm] = useState(false)
  const [showMeetingForm, setShowMeetingForm] = useState(false)
  const [editingReminder, setEditingReminder] = useState(EMPTY_REMINDER)
  const [editingReminderId, setEditingReminderId] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [userId, setUserId] = useState('')
  const [profile, setProfile] = useState<{ calendly_url?: string } | null>(null)
  const [showCalendly, setShowCalendly] = useState(false)
  const [newMeeting, setNewMeeting] = useState({ title: '', invitee_name: '', invitee_email: '', meeting_at: '', duration_minutes: 30, meeting_url: '', notes: '' })
  const supabase = createClient()

  const load = useCallback(async (uid: string) => {
    const year = currentDate.getFullYear()
    const month = String(currentDate.getMonth() + 1).padStart(2, '0')
    const start = `${year}-${month}-01`
    const end = `${year}-${month}-31`
    const [{ data: p }, { data: r }, { data: m }, { data: prof }] = await Promise.all([
      supabase.from('content_posts').select('*').eq('user_id', uid).not('scheduled_at', 'is', null).gte('scheduled_at', start).lte('scheduled_at', end + 'T23:59:59'),
      supabase.from('reminders').select('*').eq('user_id', uid).eq('is_completed', false).order('due_at', { ascending: true }),
      supabase.from('meetings').select('*').eq('user_id', uid).order('meeting_at', { ascending: false }).limit(10),
      supabase.from('profiles').select('calendly_url').eq('id', uid).single(),
    ])
    if (p) setPosts(p)
    if (r) setReminders(r)
    if (m) setMeetings(m)
    if (prof) setProfile(prof)
  }, [supabase, currentDate])

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user) { setUserId(user.id); load(user.id) }
    })
  }, [supabase, load])

  const year = currentDate.getFullYear()
  const month = currentDate.getMonth()
  const firstDay = new Date(year, month, 1).getDay()
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const today = new Date().toISOString().split('T')[0]

  const getDateStr = (day: number) => `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`

  const postsOnDate = (dateStr: string) => posts.filter(p => p.scheduled_at?.startsWith(dateStr))
  const remindersOnDate = (dateStr: string) => reminders.filter(r => r.due_at.startsWith(dateStr))
  const meetingsOnDate = (dateStr: string) => meetings.filter(m => m.meeting_at?.startsWith(dateStr))

  const selectedPosts = selectedDate ? postsOnDate(selectedDate) : []
  const selectedReminders = selectedDate ? remindersOnDate(selectedDate) : []
  const selectedMeetings = selectedDate ? meetingsOnDate(selectedDate) : []

  const saveReminder = async () => {
    if (!editingReminder.title || !editingReminder.due_at) return
    setSaving(true)
    if (!editingReminderId) {
      const { data } = await supabase.from('reminders').insert({ ...editingReminder, user_id: userId }).select().single()
      if (data) setReminders(r => [...r, data])
    } else {
      const { data } = await supabase.from('reminders').update(editingReminder).eq('id', editingReminderId).select().single()
      if (data) setReminders(r => r.map(x => x.id === data.id ? data : x))
    }
    setSaving(false)
    setShowReminderForm(false)
    setEditingReminder(EMPTY_REMINDER)
    setEditingReminderId(null)
  }

  const completeReminder = async (id: string) => {
    await supabase.from('reminders').update({ is_completed: true, completed_at: new Date().toISOString() }).eq('id', id)
    setReminders(r => r.filter(x => x.id !== id))
  }

  const deleteReminder = async (id: string) => {
    await supabase.from('reminders').delete().eq('id', id)
    setReminders(r => r.filter(x => x.id !== id))
    setShowReminderForm(false)
  }

  const saveMeeting = async () => {
    if (!newMeeting.title) return
    setSaving(true)
    const { data } = await supabase.from('meetings').insert({ ...newMeeting, user_id: userId }).select().single()
    if (data) setMeetings(m => [data, ...m])
    setSaving(false)
    setShowMeetingForm(false)
    setNewMeeting({ title: '', invitee_name: '', invitee_email: '', meeting_at: '', duration_minutes: 30, meeting_url: '', notes: '' })
  }

  const priorityColor = { urgent: 'text-red-600', high: 'text-orange-500', medium: 'text-yellow-500', low: 'text-gray-400' }

  const upcomingReminders = reminders.filter(r => new Date(r.due_at) >= new Date()).slice(0, 8)
  const overdueReminders = reminders.filter(r => new Date(r.due_at) < new Date())

  return (
    <div className="max-w-7xl mx-auto fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Calendar</h1>
          <p className="text-sm text-gray-500 mt-0.5">Content schedule, reminders & meetings</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => { setShowCalendly(true) }} className="btn-secondary">
            <LinkIcon className="w-4 h-4" /> Calendly
          </button>
          <button onClick={() => setShowMeetingForm(true)} className="btn-secondary">
            <Video className="w-4 h-4" /> Add meeting
          </button>
          <button onClick={() => { setEditingReminder({ ...EMPTY_REMINDER, due_at: selectedDate ? `${selectedDate}T09:00` : '' }); setEditingReminderId(null); setShowReminderForm(true) }} className="btn-primary">
            <Bell className="w-4 h-4" /> Add reminder
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Calendar */}
        <div className="lg:col-span-2 card">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-gray-900">{MONTHS[month]} {year}</h2>
            <div className="flex gap-1">
              <button onClick={() => setCurrentDate(new Date(year, month - 1, 1))} className="p-1.5 rounded-lg hover:bg-gray-100"><ChevronLeft className="w-4 h-4" /></button>
              <button onClick={() => setCurrentDate(new Date())} className="px-3 py-1 text-xs rounded-lg hover:bg-gray-100 text-gray-600">Today</button>
              <button onClick={() => setCurrentDate(new Date(year, month + 1, 1))} className="p-1.5 rounded-lg hover:bg-gray-100"><ChevronRight className="w-4 h-4" /></button>
            </div>
          </div>

          <div className="grid grid-cols-7 mb-2">
            {DAYS.map(d => <div key={d} className="text-center text-xs font-medium text-gray-400 py-1">{d}</div>)}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {Array.from({ length: firstDay }).map((_, i) => <div key={`e${i}`} />)}
            {Array.from({ length: daysInMonth }, (_, i) => {
              const day = i + 1
              const dateStr = getDateStr(day)
              const isToday = dateStr === today
              const isSelected = dateStr === selectedDate
              const hasPosts = postsOnDate(dateStr).length > 0
              const hasReminders = remindersOnDate(dateStr).length > 0
              const hasMeetings = meetingsOnDate(dateStr).length > 0
              return (
                <button
                  key={day}
                  onClick={() => setSelectedDate(isSelected ? null : dateStr)}
                  className={`relative aspect-square flex flex-col items-center justify-center rounded-xl text-sm font-medium transition-all ${isSelected ? 'bg-brand-600 text-white shadow-sm' : isToday ? 'bg-brand-50 text-brand-700 ring-2 ring-brand-200' : 'hover:bg-gray-50 text-gray-700'}`}
                >
                  {day}
                  {(hasPosts || hasReminders || hasMeetings) && (
                    <div className="flex gap-0.5 absolute bottom-1">
                      {hasPosts && <div className="w-1 h-1 rounded-full bg-purple-400" />}
                      {hasReminders && <div className="w-1 h-1 rounded-full bg-orange-400" />}
                      {hasMeetings && <div className="w-1 h-1 rounded-full bg-blue-400" />}
                    </div>
                  )}
                </button>
              )
            })}
          </div>

          {/* Legend */}
          <div className="flex items-center gap-4 mt-4 pt-3 border-t border-gray-100">
            <div className="flex items-center gap-1.5 text-xs text-gray-500"><div className="w-2 h-2 rounded-full bg-purple-400" /> Content</div>
            <div className="flex items-center gap-1.5 text-xs text-gray-500"><div className="w-2 h-2 rounded-full bg-orange-400" /> Reminder</div>
            <div className="flex items-center gap-1.5 text-xs text-gray-500"><div className="w-2 h-2 rounded-full bg-blue-400" /> Meeting</div>
          </div>

          {/* Selected date details */}
          {selectedDate && (
            <div className="mt-4 pt-4 border-t border-gray-100">
              <h3 className="font-medium text-gray-900 mb-3">
                {new Date(selectedDate + 'T12:00:00').toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}
              </h3>
              {selectedPosts.length === 0 && selectedReminders.length === 0 && selectedMeetings.length === 0
                ? <p className="text-sm text-gray-400">Nothing scheduled. Add a reminder?</p>
                : <div className="space-y-2">
                    {selectedPosts.map(p => (
                      <div key={p.id} className="flex items-center gap-2 p-2 rounded-lg bg-purple-50">
                        <div className="w-2 h-2 rounded-full bg-purple-400 shrink-0" />
                        <span className="text-sm text-purple-800">{p.title}</span>
                        <span className="ml-auto text-xs text-purple-500 capitalize">{p.platform}</span>
                      </div>
                    ))}
                    {selectedReminders.map(r => (
                      <div key={r.id} className="flex items-center gap-2 p-2 rounded-lg bg-orange-50">
                        <div className="w-2 h-2 rounded-full bg-orange-400 shrink-0" />
                        <span className="text-sm text-orange-800">{r.title}</span>
                        <button onClick={() => completeReminder(r.id)} className="ml-auto text-xs text-green-600 hover:underline">Done</button>
                      </div>
                    ))}
                    {selectedMeetings.map(m => (
                      <div key={m.id} className="flex items-center gap-2 p-2 rounded-lg bg-blue-50">
                        <div className="w-2 h-2 rounded-full bg-blue-400 shrink-0" />
                        <span className="text-sm text-blue-800">{m.title}</span>
                        {m.invitee_name && <span className="ml-auto text-xs text-blue-500">{m.invitee_name}</span>}
                      </div>
                    ))}
                  </div>
              }
            </div>
          )}
        </div>

        {/* Sidebar */}
        <div className="space-y-5">
          {/* Overdue */}
          {overdueReminders.length > 0 && (
            <div className="card border-red-200 bg-red-50">
              <h2 className="section-title text-red-700">⚠️ Overdue ({overdueReminders.length})</h2>
              <div className="space-y-2">
                {overdueReminders.map(r => (
                  <div key={r.id} className="flex items-start gap-2">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-red-800 truncate">{r.title}</p>
                      <p className="text-xs text-red-500">{new Date(r.due_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</p>
                    </div>
                    <button onClick={() => completeReminder(r.id)} className="text-xs text-green-700 bg-green-100 rounded px-2 py-0.5 shrink-0">Done</button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Upcoming reminders */}
          <div className="card">
            <h2 className="section-title flex items-center gap-2"><Bell className="w-4 h-4 text-brand-500" /> Upcoming</h2>
            {upcomingReminders.length === 0
              ? <p className="text-sm text-gray-400">All clear! No upcoming reminders.</p>
              : <div className="space-y-2">
                  {upcomingReminders.map(r => (
                    <div key={r.id} className="flex items-start gap-2 p-2 rounded-lg hover:bg-gray-50 group">
                      <button onClick={() => completeReminder(r.id)} className="mt-0.5 w-4 h-4 rounded border-2 border-gray-300 hover:border-green-500 shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-gray-800 truncate">{r.title}</p>
                        <p className="text-xs text-gray-400">
                          {new Date(r.due_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                        </p>
                      </div>
                      <span className={`text-xs font-medium ${priorityColor[r.priority]}`}>{r.priority}</span>
                    </div>
                  ))}
                </div>
            }
          </div>

          {/* Recent meetings */}
          {meetings.length > 0 && (
            <div className="card">
              <h2 className="section-title flex items-center gap-2"><Video className="w-4 h-4 text-brand-500" /> Meetings</h2>
              <div className="space-y-2">
                {meetings.slice(0, 4).map(m => (
                  <div key={m.id} className="p-2 rounded-lg hover:bg-gray-50">
                    <p className="text-sm font-medium text-gray-800">{m.title}</p>
                    <p className="text-xs text-gray-400">{m.invitee_name || 'No invitee'} • {m.duration_minutes} min</p>
                    {m.meeting_at && <p className="text-xs text-gray-400">{new Date(m.meeting_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</p>}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Calendly panel */}
      {showCalendly && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-xl max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between p-5 border-b border-gray-100">
              <h2 className="font-semibold text-gray-900">📅 Calendly Integration</h2>
              <button onClick={() => setShowCalendly(false)}><X className="w-5 h-5 text-gray-400" /></button>
            </div>
            <div className="p-5 space-y-4">
              {profile?.calendly_url ? (
                <>
                  <div className="p-4 bg-green-50 rounded-xl border border-green-200">
                    <p className="text-sm font-medium text-green-800 mb-1">Your Calendly is connected ✅</p>
                    <a href={profile.calendly_url} target="_blank" rel="noopener noreferrer" className="text-sm text-green-700 hover:underline break-all">{profile.calendly_url}</a>
                  </div>
                  <div className="rounded-xl overflow-hidden border border-gray-200" style={{ height: 600 }}>
                    <iframe src={`${profile.calendly_url}?embed_domain=creatorOS&embed_type=Inline`} width="100%" height="600" frameBorder="0" title="Schedule a meeting" />
                  </div>
                </>
              ) : (
                <div className="text-center py-8">
                  <Calendar className="w-12 h-12 text-brand-400 mx-auto mb-4" />
                  <h3 className="font-semibold text-gray-900 mb-2">Connect your Calendly</h3>
                  <p className="text-sm text-gray-500 mb-4">Let brands and collaborators book meetings with you directly.</p>
                  <div className="space-y-3">
                    <div>
                      <label className="label text-left">Your Calendly URL</label>
                      <input
                        className="input"
                        placeholder="https://calendly.com/yourname"
                        id="cal-url"
                      />
                    </div>
                    <button
                      onClick={async () => {
                        const url = (document.getElementById('cal-url') as HTMLInputElement)?.value
                        if (url && userId) {
                          await supabase.from('profiles').update({ calendly_url: url }).eq('id', userId)
                          setProfile(p => p ? { ...p, calendly_url: url } : { calendly_url: url })
                        }
                      }}
                      className="btn-primary w-full justify-center"
                    >
                      Save Calendly URL
                    </button>
                    <p className="text-xs text-gray-400">Get your URL at <a href="https://calendly.com" target="_blank" rel="noopener noreferrer" className="text-brand-500 hover:underline">calendly.com</a> → Sign up free → Copy your profile link</p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Reminder form */}
      {showReminderForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md">
            <div className="flex items-center justify-between p-5 border-b border-gray-100">
              <h2 className="font-semibold text-gray-900">{editingReminderId ? 'Edit' : 'New'} reminder</h2>
              <div className="flex gap-2">
                {editingReminderId && <button onClick={() => deleteReminder(editingReminderId)} className="btn-ghost text-red-500"><Trash2 className="w-4 h-4" /></button>}
                <button onClick={() => setShowReminderForm(false)}><X className="w-5 h-5 text-gray-400" /></button>
              </div>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <label className="label">Title *</label>
                <input className="input" value={editingReminder.title} onChange={e => setEditingReminder(x => ({ ...x, title: e.target.value }))} placeholder="Send invoice to Brand Inc." />
              </div>
              <div>
                <label className="label">Description</label>
                <input className="input" value={editingReminder.description || ''} onChange={e => setEditingReminder(x => ({ ...x, description: e.target.value }))} placeholder="Additional details..." />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label">Type</label>
                  <select className="input" value={editingReminder.reminder_type} onChange={e => setEditingReminder(x => ({ ...x, reminder_type: e.target.value as Reminder['reminder_type'] }))}>
                    {['general', 'brand_deadline', 'follow_up', 'payment', 'content', 'meeting'].map(t => <option key={t} value={t} className="capitalize">{t.replace('_', ' ')}</option>)}
                  </select>
                </div>
                <div>
                  <label className="label">Priority</label>
                  <select className="input" value={editingReminder.priority} onChange={e => setEditingReminder(x => ({ ...x, priority: e.target.value as Reminder['priority'] }))}>
                    {['low', 'medium', 'high', 'urgent'].map(p => <option key={p} value={p} className="capitalize">{p}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label className="label">Due date & time *</label>
                <input type="datetime-local" className="input" value={editingReminder.due_at} onChange={e => setEditingReminder(x => ({ ...x, due_at: e.target.value }))} />
              </div>
            </div>
            <div className="px-5 pb-5">
              <button onClick={saveReminder} disabled={saving || !editingReminder.title || !editingReminder.due_at} className="btn-primary w-full justify-center">
                <Save className="w-4 h-4" /> {saving ? 'Saving...' : 'Save reminder'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Meeting form */}
      {showMeetingForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md">
            <div className="flex items-center justify-between p-5 border-b border-gray-100">
              <h2 className="font-semibold text-gray-900">Log meeting</h2>
              <button onClick={() => setShowMeetingForm(false)}><X className="w-5 h-5 text-gray-400" /></button>
            </div>
            <div className="p-5 space-y-4">
              <div><label className="label">Meeting title *</label><input className="input" value={newMeeting.title} onChange={e => setNewMeeting(x => ({ ...x, title: e.target.value }))} placeholder="Brand sync with Acme Corp" /></div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="label">Invitee name</label><input className="input" value={newMeeting.invitee_name} onChange={e => setNewMeeting(x => ({ ...x, invitee_name: e.target.value }))} placeholder="Priya Sharma" /></div>
                <div><label className="label">Invitee email</label><input type="email" className="input" value={newMeeting.invitee_email} onChange={e => setNewMeeting(x => ({ ...x, invitee_email: e.target.value }))} placeholder="brand@email.com" /></div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="label">Date & time</label><input type="datetime-local" className="input" value={newMeeting.meeting_at} onChange={e => setNewMeeting(x => ({ ...x, meeting_at: e.target.value }))} /></div>
                <div><label className="label">Duration (min)</label><input type="number" className="input" value={newMeeting.duration_minutes} onChange={e => setNewMeeting(x => ({ ...x, duration_minutes: Number(e.target.value) }))} /></div>
              </div>
              <div><label className="label">Meeting link</label><input className="input" value={newMeeting.meeting_url} onChange={e => setNewMeeting(x => ({ ...x, meeting_url: e.target.value }))} placeholder="https://meet.google.com/..." /></div>
              <div><label className="label">Notes</label><textarea className="input resize-none" rows={2} value={newMeeting.notes} onChange={e => setNewMeeting(x => ({ ...x, notes: e.target.value }))} /></div>
            </div>
            <div className="px-5 pb-5">
              <button onClick={saveMeeting} disabled={saving || !newMeeting.title} className="btn-primary w-full justify-center">
                <Save className="w-4 h-4" /> {saving ? 'Saving...' : 'Save meeting'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

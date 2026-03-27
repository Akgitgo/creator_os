'use client'

import { useState, useEffect } from 'react'
import { Bell, Search, X, Settings } from 'lucide-react'
import type { Profile } from '@/types'
import type { User } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/client'
import Link from 'next/link'
import Image from 'next/image'

interface Reminder {
  id: string
  title: string
  due_at: string
  priority: string
  is_completed: boolean
}

export default function TopBar({ profile, user }: { profile: Profile | null; user: User }) {
  const [reminders, setReminders] = useState<Reminder[]>([])
  const [showNotifications, setShowNotifications] = useState(false)
  const supabase = createClient()

  useEffect(() => {
    const fetchReminders = async () => {
      const { data } = await supabase
        .from('reminders')
        .select('id, title, due_at, priority, is_completed')
        .eq('user_id', user.id)
        .eq('is_completed', false)
        .lte('due_at', new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString())
        .order('due_at', { ascending: true })
        .limit(10)
      if (data) setReminders(data)
    }
    fetchReminders()
  }, [user.id, supabase])

  const unread = reminders.length

  const priorityColor: Record<string, string> = {
    urgent: 'bg-red-100 text-red-700',
    high: 'bg-orange-100 text-orange-700',
    medium: 'bg-yellow-100 text-yellow-700',
    low: 'bg-gray-100 text-gray-600',
  }

  return (
    <header className="h-14 bg-white border-b border-gray-200 px-6 flex items-center justify-between shrink-0 z-10">
      {/* Search placeholder */}
      <div className="flex items-center gap-2 bg-gray-50 border border-gray-200 rounded-lg px-3 py-1.5 w-64">
        <Search className="w-4 h-4 text-gray-400" />
        <input
          type="text"
          placeholder="Search..."
          className="bg-transparent text-sm text-gray-600 placeholder-gray-400 outline-none flex-1"
        />
      </div>

      <div className="flex items-center gap-3">
        {/* Notifications */}
        <div className="relative">
          <button
            onClick={() => setShowNotifications(!showNotifications)}
            className="relative p-2 rounded-lg hover:bg-gray-100 transition-colors"
          >
            <Bell className="w-5 h-5 text-gray-500" />
            {unread > 0 && (
              <span className="absolute top-1 right-1 w-4 h-4 bg-red-500 rounded-full flex items-center justify-center text-[9px] text-white font-bold">
                {unread > 9 ? '9+' : unread}
              </span>
            )}
          </button>

          {showNotifications && (
            <div className="absolute right-0 top-10 w-80 bg-white rounded-xl border border-gray-200 shadow-lg z-50">
              <div className="flex items-center justify-between p-4 border-b border-gray-100">
                <h3 className="font-semibold text-sm text-gray-900">Upcoming reminders</h3>
                <button onClick={() => setShowNotifications(false)}>
                  <X className="w-4 h-4 text-gray-400" />
                </button>
              </div>
              {reminders.length === 0 ? (
                <div className="p-6 text-center text-sm text-gray-400">
                  All clear! No upcoming reminders.
                </div>
              ) : (
                <div className="max-h-72 overflow-y-auto divide-y divide-gray-50">
                  {reminders.map((r) => (
                    <div key={r.id} className="p-3 hover:bg-gray-50">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-medium text-gray-800 leading-tight">{r.title}</p>
                        <span className={`badge ${priorityColor[r.priority] || 'bg-gray-100 text-gray-600'} shrink-0 text-xs`}>
                          {r.priority}
                        </span>
                      </div>
                      <p className="text-xs text-gray-400 mt-0.5">
                        {new Date(r.due_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                      </p>
                    </div>
                  ))}
                </div>
              )}
              <div className="p-3 border-t border-gray-100">
                <Link href="/calendar" className="text-xs text-brand-600 hover:underline" onClick={() => setShowNotifications(false)}>
                  View all in calendar →
                </Link>
              </div>
            </div>
          )}
        </div>

        {/* Avatar + Settings */}
        <Link href="/dashboard" className="flex items-center gap-2">
          {profile?.avatar_url ? (
            <Image src={profile.avatar_url} alt="Avatar" width={32} height={32} className="rounded-full" />
          ) : (
            <div className="w-8 h-8 bg-brand-100 rounded-full flex items-center justify-center">
              <span className="text-brand-700 text-xs font-semibold">
                {(profile?.full_name || user.email || 'U')[0].toUpperCase()}
              </span>
            </div>
          )}
        </Link>
      </div>
    </header>
  )
}

import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { DollarSign, FileText, Briefcase, Bell, TrendingUp, CheckCircle, Clock, AlertCircle } from 'lucide-react'
import Link from 'next/link'

export default async function DashboardPage() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const uid = user.id

  // Parallel fetch all dashboard data
  const [
    { data: profile },
    { data: recentPosts },
    { data: activeDeals },
    { data: upcomingReminders },
    { data: transactions },
    { data: goals },
    { data: wellnessLogs },
  ] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', uid).single(),
    supabase.from('content_posts').select('*').eq('user_id', uid).order('created_at', { ascending: false }).limit(5),
    supabase.from('brand_deals').select('*').eq('user_id', uid).not('status', 'in', '("completed","rejected")').order('deadline', { ascending: true }).limit(5),
    supabase.from('reminders').select('*').eq('user_id', uid).eq('is_completed', false).order('due_at', { ascending: true }).limit(6),
    supabase.from('transactions').select('*').eq('user_id', uid).gte('date', new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0]),
    supabase.from('goals').select('*').eq('user_id', uid).eq('is_completed', false).limit(4),
    supabase.from('wellness_logs').select('*').eq('user_id', uid).order('date', { ascending: false }).limit(7),
  ])

  const monthIncome = (transactions || []).filter(t => t.type === 'income').reduce((sum, t) => sum + Number(t.amount), 0)
  const monthExpenses = (transactions || []).filter(t => t.type === 'expense').reduce((sum, t) => sum + Number(t.amount), 0)
  const activeDealsValue = (activeDeals || []).reduce((sum, d) => sum + Number(d.deal_value || 0), 0)
  const avgMood = wellnessLogs && wellnessLogs.length > 0
    ? (wellnessLogs.reduce((s, l) => s + (l.mood || 0), 0) / wellnessLogs.filter(l => l.mood).length).toFixed(1)
    : null

  const statusColor: Record<string, string> = {
    idea: 'bg-gray-100 text-gray-600',
    scripting: 'bg-blue-100 text-blue-700',
    recording: 'bg-yellow-100 text-yellow-700',
    editing: 'bg-orange-100 text-orange-700',
    scheduled: 'bg-purple-100 text-purple-700',
    published: 'bg-green-100 text-green-700',
    prospect: 'bg-gray-100 text-gray-600',
    outreach_sent: 'bg-blue-100 text-blue-700',
    negotiating: 'bg-yellow-100 text-yellow-700',
    contracted: 'bg-purple-100 text-purple-700',
    in_progress: 'bg-orange-100 text-orange-700',
    delivered: 'bg-teal-100 text-teal-700',
    completed: 'bg-green-100 text-green-700',
  }

  const priorityIcon: Record<string, React.ReactNode> = {
    urgent: <AlertCircle className="w-3.5 h-3.5 text-red-500" />,
    high: <AlertCircle className="w-3.5 h-3.5 text-orange-500" />,
    medium: <Clock className="w-3.5 h-3.5 text-yellow-500" />,
    low: <Clock className="w-3.5 h-3.5 text-gray-400" />,
  }

  const firstName = profile?.full_name?.split(' ')[0] || 'Creator'
  const hour = new Date().getHours()
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'

  return (
    <div className="max-w-7xl mx-auto fade-in">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-semibold text-gray-900">{greeting}, {firstName} 👋</h1>
        <p className="text-gray-500 text-sm mt-1">
          {new Date().toLocaleDateString('en-IN', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
        </p>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div className="stat-card">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-gray-500 uppercase tracking-wide">Monthly Income</span>
            <div className="w-8 h-8 bg-green-50 rounded-lg flex items-center justify-center">
              <DollarSign className="w-4 h-4 text-green-600" />
            </div>
          </div>
          <p className="text-2xl font-semibold text-gray-900">₹{monthIncome.toLocaleString('en-IN')}</p>
          <p className="text-xs text-gray-400 mt-0.5">Expenses: ₹{monthExpenses.toLocaleString('en-IN')}</p>
        </div>

        <div className="stat-card">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-gray-500 uppercase tracking-wide">Active Deals</span>
            <div className="w-8 h-8 bg-brand-50 rounded-lg flex items-center justify-center">
              <Briefcase className="w-4 h-4 text-brand-600" />
            </div>
          </div>
          <p className="text-2xl font-semibold text-gray-900">{(activeDeals || []).length}</p>
          <p className="text-xs text-gray-400 mt-0.5">Pipeline: ₹{activeDealsValue.toLocaleString('en-IN')}</p>
        </div>

        <div className="stat-card">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-gray-500 uppercase tracking-wide">Content Queue</span>
            <div className="w-8 h-8 bg-purple-50 rounded-lg flex items-center justify-center">
              <FileText className="w-4 h-4 text-purple-600" />
            </div>
          </div>
          <p className="text-2xl font-semibold text-gray-900">
            {(recentPosts || []).filter(p => p.status !== 'published').length}
          </p>
          <p className="text-xs text-gray-400 mt-0.5">pieces in progress</p>
        </div>

        <div className="stat-card">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-gray-500 uppercase tracking-wide">Wellness Score</span>
            <div className="w-8 h-8 bg-pink-50 rounded-lg flex items-center justify-center">
              <TrendingUp className="w-4 h-4 text-pink-600" />
            </div>
          </div>
          <p className="text-2xl font-semibold text-gray-900">{avgMood ? `${avgMood}/5` : '—'}</p>
          <p className="text-xs text-gray-400 mt-0.5">7-day avg mood</p>
        </div>
      </div>

      {/* Main 3-column grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">

        {/* Reminders */}
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h2 className="section-title mb-0 flex items-center gap-2">
              <Bell className="w-4 h-4 text-brand-500" /> Reminders
            </h2>
            <Link href="/calendar" className="text-xs text-brand-600 hover:underline">View all</Link>
          </div>
          {(upcomingReminders || []).length === 0 ? (
            <p className="text-sm text-gray-400 text-center py-6">No upcoming reminders 🎉</p>
          ) : (
            <div className="space-y-2">
              {(upcomingReminders || []).map((r) => {
                const due = new Date(r.due_at)
                const isOverdue = due < new Date()
                return (
                  <div key={r.id} className="flex items-start gap-2.5 p-2.5 rounded-lg hover:bg-gray-50">
                    <div className="mt-0.5">{priorityIcon[r.priority] || <Clock className="w-3.5 h-3.5 text-gray-400" />}</div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-gray-800 truncate">{r.title}</p>
                      <p className={`text-xs mt-0.5 ${isOverdue ? 'text-red-500' : 'text-gray-400'}`}>
                        {isOverdue ? 'Overdue — ' : ''}
                        {due.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} at{' '}
                        {due.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                      </p>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        {/* Brand Deals */}
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h2 className="section-title mb-0 flex items-center gap-2">
              <Briefcase className="w-4 h-4 text-brand-500" /> Brand Deals
            </h2>
            <Link href="/brands" className="text-xs text-brand-600 hover:underline">Manage</Link>
          </div>
          {(activeDeals || []).length === 0 ? (
            <div className="text-center py-6">
              <p className="text-sm text-gray-400 mb-2">No active deals yet</p>
              <Link href="/brands" className="btn-primary text-xs">Add first deal</Link>
            </div>
          ) : (
            <div className="space-y-2">
              {(activeDeals || []).map((deal) => (
                <div key={deal.id} className="flex items-center justify-between p-2.5 rounded-lg hover:bg-gray-50">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-gray-800 truncate">{deal.brand_name}</p>
                    <p className="text-xs text-gray-400">
                      {deal.deal_value ? `₹${Number(deal.deal_value).toLocaleString('en-IN')}` : 'Value TBD'}
                    </p>
                  </div>
                  <span className={`badge ml-2 ${statusColor[deal.status] || 'bg-gray-100 text-gray-600'}`}>
                    {deal.status.replace('_', ' ')}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Goals */}
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h2 className="section-title mb-0 flex items-center gap-2">
              <CheckCircle className="w-4 h-4 text-brand-500" /> Goals
            </h2>
          </div>
          {(goals || []).length === 0 ? (
            <p className="text-sm text-gray-400 text-center py-6">Set your first goal!</p>
          ) : (
            <div className="space-y-4">
              {(goals || []).map((goal) => {
                const pct = goal.target_value ? Math.min(100, Math.round((goal.current_value / goal.target_value) * 100)) : 0
                return (
                  <div key={goal.id}>
                    <div className="flex justify-between mb-1">
                      <span className="text-sm font-medium text-gray-800">{goal.title}</span>
                      <span className="text-xs text-gray-500">{pct}%</span>
                    </div>
                    <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-brand-500 rounded-full transition-all duration-700"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <p className="text-xs text-gray-400 mt-1">
                      {goal.current_value} / {goal.target_value} {goal.unit}
                    </p>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        {/* Recent Content */}
        <div className="card lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <h2 className="section-title mb-0 flex items-center gap-2">
              <FileText className="w-4 h-4 text-brand-500" /> Recent Content
            </h2>
            <Link href="/content" className="text-xs text-brand-600 hover:underline">View all</Link>
          </div>
          {(recentPosts || []).length === 0 ? (
            <div className="text-center py-8">
              <p className="text-sm text-gray-400 mb-2">No content yet. Start creating!</p>
              <Link href="/content" className="btn-primary text-xs">Add content</Link>
            </div>
          ) : (
            <div className="space-y-2">
              {(recentPosts || []).map((post) => (
                <div key={post.id} className="flex items-center justify-between p-2.5 rounded-lg hover:bg-gray-50">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-gray-800 truncate">{post.title}</p>
                    <p className="text-xs text-gray-400 capitalize">{post.platform}</p>
                  </div>
                  <div className="flex items-center gap-2 ml-3">
                    <span className={`badge ${statusColor[post.status] || 'bg-gray-100 text-gray-600'}`}>
                      {post.status}
                    </span>
                    {post.scheduled_at && (
                      <span className="text-xs text-gray-400">
                        {new Date(post.scheduled_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Quick Actions */}
        <div className="card">
          <h2 className="section-title">Quick Actions</h2>
          <div className="space-y-2">
            {[
              { href: '/content', label: '➕ New content idea', color: 'hover:bg-brand-50' },
              { href: '/brands', label: '🤝 Add brand deal', color: 'hover:bg-green-50' },
              { href: '/scripts', label: '✍️ Write a script', color: 'hover:bg-yellow-50' },
              { href: '/finance', label: '💸 Log a transaction', color: 'hover:bg-blue-50' },
              { href: '/wellness', label: '❤️ Log mood today', color: 'hover:bg-pink-50' },
              { href: '/ai', label: '🤖 Ask AI assistant', color: 'hover:bg-purple-50' },
            ].map(({ href, label, color }) => (
              <Link
                key={href}
                href={href}
                className={`block px-4 py-2.5 rounded-lg text-sm text-gray-700 font-medium transition-colors ${color}`}
              >
                {label}
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

'use client'

import { useState, useEffect, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import type { BrandDeal } from '@/types'
import { Plus, X, Save, Trash2, Mail, Copy, CheckCheck, Sparkles, ExternalLink, Phone, Globe } from 'lucide-react'

const STATUSES: BrandDeal['status'][] = ['prospect', 'outreach_sent', 'negotiating', 'contracted', 'in_progress', 'delivered', 'completed', 'rejected']
const DEAL_TYPES = ['sponsored_post', 'ambassador', 'affiliate', 'product_review', 'event', 'ugc']
const PAYMENT_STATUSES = ['pending', 'invoiced', 'partially_paid', 'paid', 'overdue']

const statusConfig: Record<string, { label: string; color: string }> = {
  prospect: { label: 'Prospect', color: 'bg-gray-100 text-gray-600' },
  outreach_sent: { label: 'Outreach Sent', color: 'bg-blue-100 text-blue-700' },
  negotiating: { label: 'Negotiating', color: 'bg-yellow-100 text-yellow-700' },
  contracted: { label: 'Contracted', color: 'bg-purple-100 text-purple-700' },
  in_progress: { label: 'In Progress', color: 'bg-orange-100 text-orange-700' },
  delivered: { label: 'Delivered', color: 'bg-teal-100 text-teal-700' },
  completed: { label: 'Completed', color: 'bg-green-100 text-green-700' },
  rejected: { label: 'Rejected', color: 'bg-red-100 text-red-700' },
}

const payColor: Record<string, string> = {
  pending: 'bg-gray-100 text-gray-600',
  invoiced: 'bg-blue-100 text-blue-700',
  partially_paid: 'bg-yellow-100 text-yellow-700',
  paid: 'bg-green-100 text-green-700',
  overdue: 'bg-red-100 text-red-700',
}

const EMPTY: BrandDeal = {
  id: '', user_id: '', brand_name: '', brand_logo_url: null, contact_name: null,
  contact_email: null, contact_phone: null, website: null, deal_type: 'sponsored_post',
  status: 'prospect', deal_value: null, currency: 'INR', deadline: null,
  deliverables: null, contract_url: null, notes: null, payment_status: 'pending',
  payment_due_date: null, payment_terms: null, outreach_date: null, follow_up_date: null,
  created_at: '', updated_at: '',
}

export default function BrandsPage() {
  const [deals, setDeals] = useState<BrandDeal[]>([])
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState<BrandDeal>(EMPTY)
  const [isNew, setIsNew] = useState(true)
  const [saving, setSaving] = useState(false)
  const [userId, setUserId] = useState('')
  const [filterStatus, setFilterStatus] = useState('all')
  const [activeTab, setActiveTab] = useState<'details' | 'outreach' | 'payments'>('details')
  const [outreachTemplate, setOutreachTemplate] = useState('')
  const [generatingOutreach, setGeneratingOutreach] = useState(false)
  const [copied, setCopied] = useState(false)
  const supabase = createClient()

  const load = useCallback(async (uid: string) => {
    const { data } = await supabase.from('brand_deals').select('*').eq('user_id', uid).order('created_at', { ascending: false })
    if (data) setDeals(data)
  }, [supabase])

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user) { setUserId(user.id); load(user.id) }
    })
  }, [supabase, load])

  const openNew = () => { setEditing(EMPTY); setIsNew(true); setShowForm(true); setActiveTab('details'); setOutreachTemplate('') }
  const openEdit = (d: BrandDeal) => { setEditing(d); setIsNew(false); setShowForm(true); setActiveTab('details') }

  const save = async () => {
    if (!editing.brand_name.trim()) return
    setSaving(true)
    if (isNew) {
      const { data } = await supabase.from('brand_deals').insert({ ...editing, user_id: userId }).select().single()
      if (data) setDeals(p => [data, ...p])
    } else {
      const { data } = await supabase.from('brand_deals').update(editing).eq('id', editing.id).select().single()
      if (data) setDeals(p => p.map(x => x.id === data.id ? data : x))
    }
    setSaving(false)
    setShowForm(false)
  }

  const deleteDeal = async (id: string) => {
    await supabase.from('brand_deals').delete().eq('id', id)
    setDeals(p => p.filter(x => x.id !== id))
    setShowForm(false)
  }

  const generateOutreach = async () => {
    setGeneratingOutreach(true)
    try {
      const res = await fetch('/api/gemini', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: `Write a professional but personable cold outreach email for a content creator approaching ${editing.brand_name}${editing.website ? ` (${editing.website})` : ''} for a ${editing.deal_type?.replace(/_/g, ' ')} collaboration. The email should: introduce the creator, express genuine interest in the brand, briefly mention the value they can provide, and suggest a call. Keep it under 200 words, conversational and not salesy. Subject line included.`,
          type: 'outreach'
        })
      })
      const data = await res.json()
      if (data.result) setOutreachTemplate(data.result)
    } catch {}
    setGeneratingOutreach(false)
  }

  const copyOutreach = () => {
    navigator.clipboard.writeText(outreachTemplate)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const filteredDeals = filterStatus === 'all' ? deals : deals.filter(d => d.status === filterStatus)
  const pipeline = deals.filter(d => !['completed', 'rejected'].includes(d.status))
  const pipelineValue = pipeline.reduce((s, d) => s + Number(d.deal_value || 0), 0)
  const pendingPayments = deals.filter(d => ['invoiced', 'overdue'].includes(d.payment_status))
  const pendingValue = pendingPayments.reduce((s, d) => s + Number(d.deal_value || 0), 0)

  return (
    <div className="max-w-7xl mx-auto fade-in">
      {/* Header */}
      <div className="page-header">
        <div>
          <h1 className="page-title">Brand Deals</h1>
          <p className="text-sm text-gray-500 mt-0.5">Manage your entire brand collaboration pipeline</p>
        </div>
        <button onClick={openNew} className="btn-primary">
          <Plus className="w-4 h-4" /> Add deal
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        {[
          { label: 'Total deals', value: deals.length.toString(), color: 'text-gray-900' },
          { label: 'Pipeline value', value: `₹${pipelineValue.toLocaleString('en-IN')}`, color: 'text-brand-700' },
          { label: 'Pending payment', value: `₹${pendingValue.toLocaleString('en-IN')}`, color: 'text-yellow-700' },
          { label: 'Completed', value: deals.filter(d => d.status === 'completed').length.toString(), color: 'text-green-700' },
        ].map(({ label, value, color }) => (
          <div key={label} className="stat-card">
            <p className="text-xs text-gray-500 mb-1">{label}</p>
            <p className={`text-xl font-semibold ${color}`}>{value}</p>
          </div>
        ))}
      </div>

      {/* Filter */}
      <div className="flex gap-2 mb-5 flex-wrap">
        <button onClick={() => setFilterStatus('all')} className={`text-sm px-3 py-1.5 rounded-lg border transition-colors ${filterStatus === 'all' ? 'bg-brand-600 text-white border-brand-600' : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'}`}>
          All ({deals.length})
        </button>
        {STATUSES.map(s => {
          const count = deals.filter(d => d.status === s).length
          if (count === 0) return null
          return (
            <button key={s} onClick={() => setFilterStatus(s)} className={`text-sm px-3 py-1.5 rounded-lg border transition-colors ${filterStatus === s ? 'bg-brand-600 text-white border-brand-600' : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'}`}>
              {statusConfig[s].label} ({count})
            </button>
          )
        })}
      </div>

      {/* Deals grid */}
      {filteredDeals.length === 0 ? (
        <div className="card text-center py-16">
          <p className="text-gray-400 mb-3">No brand deals found. Start building your pipeline!</p>
          <button onClick={openNew} className="btn-primary">Add first deal</button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredDeals.map(deal => (
            <div
              key={deal.id}
              onClick={() => openEdit(deal)}
              className="card cursor-pointer hover:shadow-md transition-shadow hover:border-brand-200"
            >
              <div className="flex items-start justify-between mb-3">
                <div>
                  <h3 className="font-semibold text-gray-900">{deal.brand_name}</h3>
                  {deal.contact_name && <p className="text-xs text-gray-400">{deal.contact_name}</p>}
                </div>
                <span className={`badge ${statusConfig[deal.status]?.color}`}>
                  {statusConfig[deal.status]?.label}
                </span>
              </div>

              <div className="space-y-1.5 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-500">Type</span>
                  <span className="text-gray-800 capitalize">{deal.deal_type?.replace(/_/g, ' ')}</span>
                </div>
                {deal.deal_value && (
                  <div className="flex justify-between">
                    <span className="text-gray-500">Value</span>
                    <span className="font-medium text-gray-900">₹{Number(deal.deal_value).toLocaleString('en-IN')}</span>
                  </div>
                )}
                {deal.deadline && (
                  <div className="flex justify-between">
                    <span className="text-gray-500">Deadline</span>
                    <span className={`text-sm ${new Date(deal.deadline) < new Date() ? 'text-red-600' : 'text-gray-800'}`}>
                      {new Date(deal.deadline).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                    </span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-gray-500">Payment</span>
                  <span className={`badge text-xs ${payColor[deal.payment_status]}`}>{deal.payment_status.replace(/_/g, ' ')}</span>
                </div>
              </div>

              {deal.follow_up_date && new Date(deal.follow_up_date) > new Date() && (
                <div className="mt-3 pt-3 border-t border-gray-100 text-xs text-yellow-600">
                  Follow up: {new Date(deal.follow_up_date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Slide-out form */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex">
          <div className="flex-1 bg-black/30" onClick={() => setShowForm(false)} />
          <div className="w-full max-w-lg bg-white shadow-xl flex flex-col overflow-hidden">
            <div className="flex items-center justify-between p-4 border-b border-gray-100">
              <h2 className="font-semibold text-gray-900">{isNew ? 'New brand deal' : editing.brand_name}</h2>
              <div className="flex items-center gap-2">
                {!isNew && (
                  <button onClick={() => deleteDeal(editing.id)} className="btn-ghost text-red-500 hover:bg-red-50">
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
                <button onClick={() => setShowForm(false)}><X className="w-5 h-5 text-gray-400" /></button>
              </div>
            </div>

            {/* Tabs */}
            <div className="flex border-b border-gray-100">
              {(['details', 'outreach', 'payments'] as const).map(tab => (
                <button key={tab} onClick={() => setActiveTab(tab)} className={`flex-1 py-2.5 text-sm font-medium capitalize transition-colors ${activeTab === tab ? 'text-brand-700 border-b-2 border-brand-600' : 'text-gray-500 hover:text-gray-700'}`}>
                  {tab}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {activeTab === 'details' && (
                <>
                  <div>
                    <label className="label">Brand name *</label>
                    <input className="input" value={editing.brand_name} onChange={e => setEditing(x => ({ ...x, brand_name: e.target.value }))} placeholder="Brand Inc." />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="label">Status</label>
                      <select className="input" value={editing.status} onChange={e => setEditing(x => ({ ...x, status: e.target.value as BrandDeal['status'] }))}>
                        {STATUSES.map(s => <option key={s} value={s}>{statusConfig[s].label}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="label">Deal type</label>
                      <select className="input" value={editing.deal_type} onChange={e => setEditing(x => ({ ...x, deal_type: e.target.value as BrandDeal['deal_type'] }))}>
                        {DEAL_TYPES.map(t => <option key={t} value={t} className="capitalize">{t.replace(/_/g, ' ')}</option>)}
                      </select>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="label">Deal value (₹)</label>
                      <input type="number" className="input" value={editing.deal_value || ''} onChange={e => setEditing(x => ({ ...x, deal_value: e.target.value ? Number(e.target.value) : null }))} placeholder="50000" />
                    </div>
                    <div>
                      <label className="label">Deadline</label>
                      <input type="date" className="input" value={editing.deadline ? editing.deadline.split('T')[0] : ''} onChange={e => setEditing(x => ({ ...x, deadline: e.target.value || null }))} />
                    </div>
                  </div>
                  <div>
                    <label className="label">Contact name</label>
                    <input className="input" value={editing.contact_name || ''} onChange={e => setEditing(x => ({ ...x, contact_name: e.target.value }))} placeholder="Priya Sharma" />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="label">Email</label>
                      <input type="email" className="input" value={editing.contact_email || ''} onChange={e => setEditing(x => ({ ...x, contact_email: e.target.value }))} placeholder="brand@email.com" />
                    </div>
                    <div>
                      <label className="label">Phone</label>
                      <input className="input" value={editing.contact_phone || ''} onChange={e => setEditing(x => ({ ...x, contact_phone: e.target.value }))} placeholder="+91 9876543210" />
                    </div>
                  </div>
                  <div>
                    <label className="label">Website</label>
                    <input className="input" value={editing.website || ''} onChange={e => setEditing(x => ({ ...x, website: e.target.value }))} placeholder="https://brand.com" />
                  </div>
                  <div>
                    <label className="label">Deliverables</label>
                    <textarea className="input resize-none" rows={3} value={editing.deliverables || ''} onChange={e => setEditing(x => ({ ...x, deliverables: e.target.value }))} placeholder="3 Reels, 5 Stories, 1 YT Short..." />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="label">Outreach date</label>
                      <input type="date" className="input" value={editing.outreach_date ? editing.outreach_date.split('T')[0] : ''} onChange={e => setEditing(x => ({ ...x, outreach_date: e.target.value || null }))} />
                    </div>
                    <div>
                      <label className="label">Follow up date</label>
                      <input type="date" className="input" value={editing.follow_up_date ? editing.follow_up_date.split('T')[0] : ''} onChange={e => setEditing(x => ({ ...x, follow_up_date: e.target.value || null }))} />
                    </div>
                  </div>
                  <div>
                    <label className="label">Notes</label>
                    <textarea className="input resize-none" rows={3} value={editing.notes || ''} onChange={e => setEditing(x => ({ ...x, notes: e.target.value }))} placeholder="Internal notes about this deal..." />
                  </div>
                  {/* Contact actions */}
                  {(editing.contact_email || editing.contact_phone || editing.website) && (
                    <div className="flex gap-2 flex-wrap">
                      {editing.contact_email && (
                        <a href={`mailto:${editing.contact_email}`} className="btn-secondary text-xs">
                          <Mail className="w-3.5 h-3.5" /> Email
                        </a>
                      )}
                      {editing.contact_phone && (
                        <a href={`tel:${editing.contact_phone}`} className="btn-secondary text-xs">
                          <Phone className="w-3.5 h-3.5" /> Call
                        </a>
                      )}
                      {editing.website && (
                        <a href={editing.website} target="_blank" rel="noopener noreferrer" className="btn-secondary text-xs">
                          <Globe className="w-3.5 h-3.5" /> Website
                        </a>
                      )}
                    </div>
                  )}
                </>
              )}

              {activeTab === 'outreach' && (
                <div className="space-y-4">
                  <p className="text-sm text-gray-500">Generate a personalized outreach email for {editing.brand_name || 'this brand'}.</p>
                  <button onClick={generateOutreach} disabled={generatingOutreach} className="btn-primary w-full justify-center">
                    <Sparkles className="w-4 h-4" />
                    {generatingOutreach ? 'Generating...' : 'Generate outreach email'}
                  </button>
                  {outreachTemplate && (
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <label className="label mb-0">Generated email</label>
                        <button onClick={copyOutreach} className="btn-ghost text-xs">
                          {copied ? <CheckCheck className="w-3.5 h-3.5 text-green-600" /> : <Copy className="w-3.5 h-3.5" />}
                          {copied ? 'Copied!' : 'Copy'}
                        </button>
                      </div>
                      <textarea
                        className="input resize-none font-mono text-xs"
                        rows={14}
                        value={outreachTemplate}
                        onChange={e => setOutreachTemplate(e.target.value)}
                      />
                      {editing.contact_email && (
                        <a
                          href={`mailto:${editing.contact_email}?body=${encodeURIComponent(outreachTemplate)}`}
                          className="btn-primary mt-2 w-full justify-center"
                        >
                          <Mail className="w-4 h-4" /> Open in mail app
                        </a>
                      )}
                    </div>
                  )}
                  <div>
                    <label className="label">Contract URL</label>
                    <div className="flex gap-2">
                      <input className="input flex-1" value={editing.contract_url || ''} onChange={e => setEditing(x => ({ ...x, contract_url: e.target.value }))} placeholder="https://drive.google.com/..." />
                      {editing.contract_url && (
                        <a href={editing.contract_url} target="_blank" rel="noopener noreferrer" className="btn-secondary">
                          <ExternalLink className="w-4 h-4" />
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'payments' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="label">Payment status</label>
                      <select className="input" value={editing.payment_status} onChange={e => setEditing(x => ({ ...x, payment_status: e.target.value as BrandDeal['payment_status'] }))}>
                        {PAYMENT_STATUSES.map(s => <option key={s} value={s} className="capitalize">{s.replace(/_/g, ' ')}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="label">Payment due date</label>
                      <input type="date" className="input" value={editing.payment_due_date ? editing.payment_due_date.split('T')[0] : ''} onChange={e => setEditing(x => ({ ...x, payment_due_date: e.target.value || null }))} />
                    </div>
                  </div>
                  <div>
                    <label className="label">Payment terms</label>
                    <input className="input" value={editing.payment_terms || ''} onChange={e => setEditing(x => ({ ...x, payment_terms: e.target.value }))} placeholder="50% upfront, 50% on delivery" />
                  </div>
                  {editing.deal_value && (
                    <div className={`p-4 rounded-xl border ${editing.payment_status === 'paid' ? 'border-green-200 bg-green-50' : editing.payment_status === 'overdue' ? 'border-red-200 bg-red-50' : 'border-gray-200 bg-gray-50'}`}>
                      <p className="text-sm font-medium text-gray-700 mb-1">Deal Value</p>
                      <p className="text-2xl font-bold text-gray-900">₹{Number(editing.deal_value).toLocaleString('en-IN')}</p>
                      <p className={`text-sm mt-1 capitalize ${editing.payment_status === 'paid' ? 'text-green-700' : editing.payment_status === 'overdue' ? 'text-red-700' : 'text-gray-500'}`}>
                        Status: {editing.payment_status.replace(/_/g, ' ')}
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="p-4 border-t border-gray-100">
              <button onClick={save} disabled={saving || !editing.brand_name.trim()} className="btn-primary w-full justify-center">
                <Save className="w-4 h-4" />
                {saving ? 'Saving...' : 'Save deal'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

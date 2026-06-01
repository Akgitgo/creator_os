'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Sparkles, Send, Plus, Trash2, MessageSquare, X } from 'lucide-react'

type Message = { role: 'user' | 'assistant'; content: string; timestamp: string }
type Conversation = { id: string; title: string | null; messages: Message[]; created_at: string }

const QUICK_PROMPTS = [
  { label: '🎯 Content ideas', prompt: 'Give me 10 viral content ideas for a lifestyle creator on Instagram and Reels' },
  { label: '✍️ Write a script', prompt: 'Write a 60-second hook-first script for a productivity video' },
  { label: '🤝 Brand pitch email', prompt: 'Write a professional cold outreach email to approach a skincare brand for collaboration' },
  { label: '📊 Caption ideas', prompt: 'Write 5 engaging Instagram captions for a fashion post with CTAs' },
  { label: '💰 Rate calculator', prompt: 'Help me calculate my rates for brand deals based on 50K Instagram followers' },
  { label: '📈 Growth strategy', prompt: 'What is the best 30-day content strategy to grow from 10K to 25K followers?' },
  { label: '🧘 Burnout help', prompt: 'I am feeling burned out as a content creator. Give me a realistic recovery plan' },
  { label: '🔥 Trend research', prompt: 'What are the biggest content trends right now in 2025 that creators should jump on?' },
]

export default function AIPage() {
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [activeId, setActiveId] = useState<string | null>(null)
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [userId, setUserId] = useState('')
  const [saving, setSaving] = useState(false)
  const bottomRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const supabase = createClient()

  const load = useCallback(async (uid: string) => {
    const { data } = await supabase.from('ai_conversations').select('id, title, messages, created_at').eq('user_id', uid).order('updated_at', { ascending: false }).limit(20)
    if (data) setConversations(data)
  }, [supabase])

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user) { setUserId(user.id); load(user.id) }
    })
  }, [supabase, load])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const newConversation = () => {
    setActiveId(null)
    setMessages([])
  }

  const loadConversation = (conv: Conversation) => {
    setActiveId(conv.id)
    setMessages(conv.messages || [])
  }

  const deleteConversation = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation()
    await supabase.from('ai_conversations').delete().eq('id', id)
    setConversations(c => c.filter(x => x.id !== id))
    if (activeId === id) { setActiveId(null); setMessages([]) }
  }

  const saveConversation = async (msgs: Message[], convId: string | null) => {
    setSaving(true)
    const title = msgs[0]?.content?.slice(0, 50) + (msgs[0]?.content?.length > 50 ? '...' : '')
    if (convId) {
      await supabase.from('ai_conversations').update({ messages: msgs, title }).eq('id', convId)
    } else {
      const { data } = await supabase.from('ai_conversations').insert({ user_id: userId, messages: msgs, title }).select('id, title, messages, created_at').single()
      if (data) {
        setActiveId(data.id)
        setConversations(c => [data, ...c])
        setSaving(false)
        return data.id
      }
    }
    setSaving(false)
    return convId
  }

  const sendMessage = async (content?: string) => {
    const userMsg = content || input.trim()
    if (!userMsg || loading) return
    setInput('')

    const newMsg: Message = { role: 'user', content: userMsg, timestamp: new Date().toISOString() }
    const newMessages = [...messages, newMsg]
    setMessages(newMessages)
    setLoading(true)

    try {
      const res = await fetch('/api/gemini', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: userMsg,
          history: messages.slice(-10),
          type: 'chat',
          systemContext: 'You are CreatorOS AI — an expert assistant for content creators and influencers. You specialize in content strategy, brand deals, scriptwriting, social media growth, mental health for creators, and financial planning for influencers. Be specific, actionable, and conversational. Use bullet points when listing multiple items. Keep answers concise but complete.',
        })
      })
      const data = await res.json()
      const assistantMsg: Message = { role: 'assistant', content: data.result || 'Sorry, I had trouble responding. Please try again.', timestamp: new Date().toISOString() }
      const finalMessages = [...newMessages, assistantMsg]
      setMessages(finalMessages)
      const newId = await saveConversation(finalMessages, activeId)
      if (newId && newId !== activeId) setActiveId(newId as string)
      setConversations(c => c.map(x => x.id === (newId || activeId) ? { ...x, messages: finalMessages, title: userMsg.slice(0, 50) } : x))
    } catch {
      setMessages(m => [...m, { role: 'assistant', content: 'Something went wrong. Please check your API key configuration.', timestamp: new Date().toISOString() }])
    }
    setLoading(false)
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage() }
  }

  return (
    <div className="flex h-full -m-6 overflow-hidden">
      {/* Sidebar */}
      <div className="w-60 border-r border-gray-200 bg-white flex flex-col shrink-0 overflow-hidden">
        <div className="p-3 border-b border-gray-100">
          <button onClick={newConversation} className="btn-primary w-full justify-center text-sm">
            <Plus className="w-4 h-4" /> New chat
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {conversations.map(conv => (
            <div
              key={conv.id}
              onClick={() => loadConversation(conv)}
              className={`flex items-center gap-2 p-2.5 rounded-lg cursor-pointer group ${activeId === conv.id ? 'bg-brand-50' : 'hover:bg-gray-50'}`}
            >
              <MessageSquare className={`w-4 h-4 shrink-0 ${activeId === conv.id ? 'text-brand-600' : 'text-gray-400'}`} />
              <span className={`text-sm flex-1 truncate ${activeId === conv.id ? 'text-brand-700 font-medium' : 'text-gray-600'}`}>
                {conv.title || 'New conversation'}
              </span>
              <button onClick={e => deleteConversation(conv.id, e)} className="opacity-0 group-hover:opacity-100 p-0.5 rounded hover:bg-red-100">
                <X className="w-3 h-3 text-red-400" />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Chat area */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {messages.length === 0 ? (
          /* Welcome state */
          <div className="flex-1 flex flex-col items-center justify-center p-8 overflow-y-auto">
            <div className="w-14 h-14 bg-gradient-to-br from-purple-500 to-brand-600 rounded-2xl flex items-center justify-center mb-4 shadow-lg">
              <Sparkles className="w-7 h-7 text-white" />
            </div>
            <h2 className="text-xl font-semibold text-gray-900 mb-1">CreatorOS AI</h2>
            <p className="text-gray-500 text-sm mb-8 text-center max-w-sm">Your personal assistant for content, brand deals, scripts, strategy, and creator wellbeing.</p>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2 w-full max-w-2xl">
              {QUICK_PROMPTS.map(({ label, prompt }) => (
                <button
                  key={label}
                  onClick={() => sendMessage(prompt)}
                  className="p-3 text-left text-xs text-gray-700 bg-white border border-gray-200 rounded-xl hover:border-brand-300 hover:bg-brand-50 transition-colors"
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        ) : (
          /* Messages */
          <div className="flex-1 overflow-y-auto p-6 space-y-4">
            {messages.map((msg, i) => (
              <div key={i} className={`flex gap-3 ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}>
                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm shrink-0 ${msg.role === 'user' ? 'bg-brand-600 text-white' : 'bg-gradient-to-br from-purple-500 to-brand-600'}`}>
                  {msg.role === 'user' ? '👤' : <Sparkles className="w-4 h-4 text-white" />}
                </div>
                <div className={`max-w-2xl rounded-2xl px-4 py-3 text-sm leading-relaxed ${msg.role === 'user' ? 'bg-brand-600 text-white rounded-tr-sm' : 'bg-white border border-gray-200 text-gray-800 rounded-tl-sm shadow-sm'}`}>
                  <pre className="whitespace-pre-wrap font-sans">{msg.content}</pre>
                </div>
              </div>
            ))}
            {loading && (
              <div className="flex gap-3">
                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-purple-500 to-brand-600 flex items-center justify-center shrink-0">
                  <Sparkles className="w-4 h-4 text-white" />
                </div>
                <div className="bg-white border border-gray-200 rounded-2xl rounded-tl-sm px-4 py-3 shadow-sm">
                  <div className="flex gap-1">
                    <div className="w-2 h-2 rounded-full bg-gray-400 animate-bounce" />
                    <div className="w-2 h-2 rounded-full bg-gray-400 animate-bounce" style={{ animationDelay: '0.1s' }} />
                    <div className="w-2 h-2 rounded-full bg-gray-400 animate-bounce" style={{ animationDelay: '0.2s' }} />
                  </div>
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>
        )}

        {/* Input */}
        <div className="p-4 border-t border-gray-200 bg-white">
          {messages.length > 0 && (
            <div className="flex gap-2 mb-3 flex-wrap">
              {['Give me more ideas', 'Make it shorter', 'Make it for Instagram', 'Add CTAs'].map(s => (
                <button key={s} onClick={() => sendMessage(s)} className="text-xs px-3 py-1.5 bg-gray-100 text-gray-600 rounded-full hover:bg-brand-50 hover:text-brand-700 transition-colors">
                  {s}
                </button>
              ))}
            </div>
          )}
          <div className="flex gap-2 items-end">
            <textarea
              ref={inputRef}
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask me anything about content, brands, scripts, strategy..."
              className="flex-1 input resize-none"
              rows={1}
              style={{ minHeight: 40, maxHeight: 120 }}
            />
            <button
              onClick={() => sendMessage()}
              disabled={!input.trim() || loading}
              className="btn-primary px-4 py-2.5 disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
          <p className="text-xs text-gray-400 mt-2 text-center">Powered by Claude AI · Press Enter to send, Shift+Enter for new line</p>
        </div>
      </div>
    </div>
  )
}

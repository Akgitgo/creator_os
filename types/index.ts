export type Profile = {
  id: string
  full_name: string | null
  avatar_url: string | null
  username: string | null
  niche: string | null
  bio: string | null
  location: string | null
  website: string | null
  calendly_url: string | null
  instagram_handle: string | null
  youtube_channel: string | null
  tiktok_handle: string | null
  twitter_handle: string | null
  linkedin_url: string | null
  total_followers: number
  created_at: string
  updated_at: string
}

export type ContentPost = {
  id: string
  user_id: string
  title: string
  description: string | null
  content: string | null
  platform: 'instagram' | 'youtube' | 'tiktok' | 'twitter' | 'linkedin' | 'facebook' | 'threads'
  status: 'idea' | 'scripting' | 'recording' | 'editing' | 'scheduled' | 'published'
  scheduled_at: string | null
  published_at: string | null
  tags: string[]
  media_urls: string[]
  notes: string | null
  ai_generated: boolean
  created_at: string
  updated_at: string
}

export type BrandDeal = {
  id: string
  user_id: string
  brand_name: string
  brand_logo_url: string | null
  contact_name: string | null
  contact_email: string | null
  contact_phone: string | null
  website: string | null
  deal_type: 'sponsored_post' | 'ambassador' | 'affiliate' | 'product_review' | 'event' | 'ugc'
  status: 'prospect' | 'outreach_sent' | 'negotiating' | 'contracted' | 'in_progress' | 'delivered' | 'completed' | 'rejected'
  deal_value: number | null
  currency: string
  deadline: string | null
  deliverables: string | null
  contract_url: string | null
  notes: string | null
  payment_status: 'pending' | 'invoiced' | 'partially_paid' | 'paid' | 'overdue'
  payment_due_date: string | null
  payment_terms: string | null
  outreach_date: string | null
  follow_up_date: string | null
  created_at: string
  updated_at: string
}

export type Script = {
  id: string
  user_id: string
  title: string
  topic: string | null
  platform: string | null
  duration_seconds: number | null
  hook: string | null
  content: string | null
  call_to_action: string | null
  tags: string[]
  is_ai_generated: boolean
  is_favorite: boolean
  created_at: string
  updated_at: string
}

export type Transaction = {
  id: string
  user_id: string
  brand_deal_id: string | null
  type: 'income' | 'expense'
  category: string | null
  amount: number
  currency: string
  description: string | null
  date: string
  invoice_url: string | null
  tax_amount: number
  is_recurring: boolean
  created_at: string
}

export type WellnessLog = {
  id: string
  user_id: string
  mood: number | null
  energy: number | null
  stress: number | null
  creativity: number | null
  sleep_hours: number | null
  notes: string | null
  gratitude: string | null
  logged_at: string
  date: string
}

export type Reminder = {
  id: string
  user_id: string
  title: string
  description: string | null
  reminder_type: 'general' | 'brand_deadline' | 'follow_up' | 'payment' | 'content' | 'meeting'
  due_at: string
  is_completed: boolean
  completed_at: string | null
  priority: 'low' | 'medium' | 'high' | 'urgent'
  related_brand_deal_id: string | null
  related_content_post_id: string | null
  created_at: string
}

export type AnalyticsEntry = {
  id: string
  user_id: string
  platform: string
  date: string
  followers: number
  following: number
  posts_count: number
  views: number
  likes: number
  comments: number
  shares: number
  reach: number
  impressions: number
  engagement_rate: number
  created_at: string
}

export type AIConversation = {
  id: string
  user_id: string
  title: string | null
  messages: Array<{ role: 'user' | 'assistant'; content: string; timestamp: string }>
  context: string | null
  created_at: string
  updated_at: string
}

export type Meeting = {
  id: string
  user_id: string
  brand_deal_id: string | null
  title: string
  invitee_name: string | null
  invitee_email: string | null
  meeting_at: string | null
  duration_minutes: number
  status: 'scheduled' | 'completed' | 'cancelled' | 'no_show'
  meeting_url: string | null
  notes: string | null
  calendly_event_id: string | null
  created_at: string
}

export type Goal = {
  id: string
  user_id: string
  title: string
  description: string | null
  category: 'growth' | 'revenue' | 'content' | 'wellness' | 'brand' | 'skills'
  target_value: number | null
  current_value: number
  unit: string | null
  deadline: string | null
  is_completed: boolean
  completed_at: string | null
  created_at: string
  updated_at: string
}

export type OutreachTemplate = {
  id: string
  user_id: string
  name: string
  subject: string | null
  body: string
  type: 'email' | 'dm' | 'linkedin'
  is_ai_generated: boolean
  created_at: string
}

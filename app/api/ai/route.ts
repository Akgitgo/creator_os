import { NextResponse } from 'next/server'

export async function POST(req: Request) {
  try {
    const { prompt, history, type, systemContext } = await req.json()

    if (!prompt) {
      return NextResponse.json({ error: 'Prompt required' }, { status: 400 })
    }

    const apiKey = process.env.ANTHROPIC_API_KEY
    if (!apiKey) {
      return NextResponse.json({ error: 'API key not configured' }, { status: 500 })
    }

    const systemPrompt = systemContext || getSystemPrompt(type)

    // Build messages array
    const messages = []

    // Add conversation history for chat
    if (history && Array.isArray(history)) {
      for (const msg of history) {
        messages.push({ role: msg.role, content: msg.content })
      }
    }

    // Add current user message
    messages.push({ role: 'user', content: prompt })

    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: 'claude-opus-4-6',
        max_tokens: 2048,
        system: systemPrompt,
        messages,
      }),
    })

    if (!response.ok) {
      const err = await response.text()
      console.error('Anthropic error:', err)
      return NextResponse.json({ error: 'AI service error' }, { status: 502 })
    }

    const data = await response.json()
    const result = data.content?.[0]?.text || ''

    return NextResponse.json({ result })
  } catch (error) {
    console.error('AI route error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

function getSystemPrompt(type: string): string {
  const base = `You are CreatorOS AI — a specialized assistant for content creators and influencers. 
You are an expert in: content strategy, social media growth, brand deal negotiation, script writing, 
creator finance, mental health for creators, and digital marketing.
Be specific, actionable, and conversational. Avoid generic advice.`

  const prompts: Record<string, string> = {
    content_idea: `${base}
When generating content ideas, return ONLY valid JSON with: title, description, content (outline), tags (array).
No markdown, no preamble, just raw JSON.`,

    script: `${base}
When writing scripts, return ONLY valid JSON with: title, hook, content, call_to_action, tags (array).
Structure content with clear section markers like [INTRO], [MAIN POINT 1], [TRANSITION], [OUTRO].
No markdown code blocks, just raw JSON.`,

    outreach: `${base}
Write professional yet personable outreach emails for creator-brand collaborations.
Include a compelling subject line. Keep emails under 200 words.
Be authentic, not salesy. Show genuine interest in the brand.`,

    chat: `${base}
You are a knowledgeable friend and advisor for content creators. 
Give honest, specific, actionable advice. 
Use bullet points for lists. Be encouraging but realistic.
If asked about rates, give specific numbers based on audience size.
Always tailor advice to the Indian creator market where relevant.`,
  }

  return prompts[type] || prompts.chat
}

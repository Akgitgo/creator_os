import { NextResponse } from 'next/server'

export async function POST(req: Request) {
  try {
    const { prompt, history, type, systemContext } = await req.json()

    if (!prompt) {
      return NextResponse.json({ error: 'Prompt required' }, { status: 400 })
    }

    const apiKey = process.env.GEMINI_API_KEY
    if (!apiKey) {
      return NextResponse.json({ error: 'GEMINI_API_KEY not configured' }, { status: 500 })
    }

    const systemPrompt = systemContext || getSystemPrompt(type)

    // Build contents array for Gemini
    const contents: Array<{ role: string; parts: Array<{ text: string }> }> = []

    // Add conversation history
    if (history && Array.isArray(history)) {
      for (const msg of history) {
        // Gemini uses 'model' instead of 'assistant' for AI responses
        const role = msg.role === 'assistant' ? 'model' : 'user'
        contents.push({ role, parts: [{ text: msg.content }] })
      }
    }

    // Add current user message
    contents.push({ role: 'user', parts: [{ text: prompt }] })

    // We use the Gemini 2.5 Flash model
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: systemPrompt }]
        },
        contents,
        generationConfig: {
          maxOutputTokens: 2048,
        }
      }),
    })

    if (!response.ok) {
      const err = await response.text()
      console.error('Gemini API error:', err)
      return NextResponse.json({ error: 'AI service error' }, { status: 502 })
    }

    const data = await response.json()
    
    // Extract text from Gemini's response format
    const candidate = data.candidates?.[0]
    const result = candidate?.content?.parts?.[0]?.text || ''

    return NextResponse.json({ result })
  } catch (error) {
    console.error('Gemini route error:', error)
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
When generating content ideas, return ONLY valid JSON with: title (string), description (string), content (a single string with outline), tags (array of strings).
Ensure the 'content' field is a single plain text string. Do NOT make 'content' an array or object.
No markdown around the JSON, no preamble, just raw JSON.`,

    script: `${base}
When writing scripts, return ONLY valid JSON with: title (string), hook (string), content (a single string with full script), call_to_action (string), tags (array of strings).
Ensure the 'content' field is a single plain text string. Do NOT make 'content' an array or object.
Structure content within the single string using clear section markers like [INTRO], [MAIN POINT 1], [TRANSITION], [OUTRO].
No markdown around the JSON, just raw JSON.`,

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

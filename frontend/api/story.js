// Vercel serverless function: serves the normal app page for /story/:id, but with
// Open Graph tags filled in so WhatsApp, X, Telegram, iMessage etc. show a preview card.
// People still get the full app: only the <head> changes.

const LABELS = { relationships: 'Relationships', scam: 'Scam', money: 'Money', transport: 'Transport', campus: 'Campus', random: 'Random' }

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const clip = (s, n) => { const t = s.replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1).trimEnd() + '…' : t }

// Link-preview robots (WhatsApp, X, Telegram, iMessage, Facebook, LinkedIn...). They do not run JavaScript,
// so they need the tags in the HTML. Real people skip the backend lookup and get the page straight away.
const BOT = /bot|crawl|spider|preview|whatsapp|facebookexternalhit|facebot|meta-external|twitter|telegram|slack|discord|linkedin|skype|applebot|embedly|pinterest|vkshare|google/i

async function loadIndex(origin) {
  const r = await fetch(`${origin}/index.html`, { signal: AbortSignal.timeout(3000) })
  if (!r.ok) throw new Error('index missing')
  return r.text()
}

export default async function handler(req, res) {
  const proto = req.headers['x-forwarded-proto'] || 'https'
  const origin = `${proto}://${req.headers.host}`
  const id = String(req.query.id || '').replace(/[^a-zA-Z0-9-]/g, '')

  let html
  try { html = await loadIndex(origin) } catch { res.statusCode = 302; res.setHeader('Location', '/index.html'); return res.end() }

  const isBot = BOT.test(String(req.headers['user-agent'] || ''))
  let tags = ''
  try {
    if (!id || !isBot) throw new Error('no lookup')
    const api = (process.env.VITE_API_URL || '').replace(/\/$/, '')
    const r = await fetch(`${api}/api/stories/${id}`, { signal: AbortSignal.timeout(5000) })
    if (r.ok) {
      const s = await r.json()
      const cat = LABELS[s.lessonTag] || ''
      const first = (s.body || '').split(/\n/)[0]
      const title = clip(first, 70)
      const desc = clip(`${cat ? cat + ' lesson · ' : ''}${s.body || ''}`, 180)
      let image = `${origin}/og-default.jpg`
      if (s.mediaType === 'IMAGE' && s.mediaUrl) {
        image = s.mediaUrl.includes('/upload/')
          ? s.mediaUrl.replace('/upload/', '/upload/c_fill,w_1200,h_630,q_auto,f_jpg/')
          : s.mediaUrl
      }
      const url = `${origin}/story/${id}`
      tags = [
        `<title>${esc(title)} · Wahala</title>`,
        `<meta name="description" content="${esc(desc)}" />`,
        `<meta property="og:site_name" content="Wahala" />`,
        `<meta property="og:type" content="article" />`,
        `<meta property="og:title" content="${esc(title)}" />`,
        `<meta property="og:description" content="${esc(desc)}" />`,
        `<meta property="og:image" content="${esc(image)}" />`,
        `<meta property="og:url" content="${esc(url)}" />`,
        `<meta name="twitter:card" content="summary_large_image" />`,
        `<meta name="twitter:title" content="${esc(title)}" />`,
        `<meta name="twitter:description" content="${esc(desc)}" />`,
        `<meta name="twitter:image" content="${esc(image)}" />`,
      ].join('\n    ')
    }
  } catch { /* fall through to the page's default tags */ }

  if (!id) html = html.replace('content="/og-default.jpg"', `content="${origin}/og-default.jpg"`)

  if (tags) {
    html = html
      .replace(/<title>[^<]*<\/title>/, '')
      .replace(/<meta (property="og:|name="twitter:|name="description")[^>]*>\s*/g, '')
      .replace('</head>', `    ${tags}\n  </head>`)
  }

  res.setHeader('Content-Type', 'text/html; charset=utf-8')
  res.setHeader('Vary', 'User-Agent')
  res.setHeader('Cache-Control', tags ? 's-maxage=300, stale-while-revalidate=900' : 's-maxage=30')
  res.statusCode = 200
  res.end(html)
}

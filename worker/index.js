import { assets, media } from './game-assets.js'

const cookieName = '__Host-bus31_session'
const sessionSeconds = 12 * 60 * 60
const encoder = new TextEncoder()
const mediaOrigin = 'https://raw.githubusercontent.com/arsharora0306/bus-31-rumble/cfb04e1e1c0b336f1a9d614174c745b5408cd4d4/web/public'
const route = /^(?:\/|\/host\/?|\/play(?:\/[A-Za-z0-9]{5})?\/?)$/
const noCache = { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' }

function gate(status = 200) {
  return new Response(`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Board Bus No. 31</title><style>
*{box-sizing:border-box}body{min-height:100vh;min-height:100dvh;display:grid;place-items:center;margin:0;padding:20px;background:radial-gradient(ellipse at 65% 20%,#38233f,#0e0a15 65%);color:#fff;font:16px system-ui}
form{width:min(100%,390px);padding:30px;border:1px solid #725d86;background:#181121;border-radius:18px}
h1{margin:0 0 24px;font-size:clamp(32px,8vw,50px);line-height:1;color:#ffd657}label{display:block;margin-bottom:8px}
input,button{width:100%;min-height:48px;border-radius:8px;font:inherit;padding:10px 14px}input{border:1px solid #88739a;background:#0d0914;color:#fff}button{margin-top:12px;border:0;background:#ffd657;color:#20140b;font-weight:800}p{color:#ff96aa}
</style></head><body><form method="post"><h1>BUS NO. 31</h1>
<label for="password">Game password</label><input id="password" name="password" type="password" required maxlength="128" autocomplete="current-password">
${status === 401 ? '<p role="alert">Incorrect password. Try again.</p>' : ''}<button>Enter game</button>
</form></body></html>`, { status, headers: { ...noCache, 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'" } })
}

async function signature(key, value) {
  return new Uint8Array(await crypto.subtle.sign('HMAC', key, encoder.encode(value)))
}

async function isSignedIn(request, key, now) {
  const cookie = (request.headers.get('Cookie') || '').split(';').map(value => value.trim())
    .find(value => value.startsWith(cookieName + '='))
  const match = cookie?.slice(cookieName.length + 1).match(/^(\d{10})\.([a-f0-9]{64})$/)
  if (!match || Number(match[1]) <= now) return false
  const bytes = Uint8Array.from(match[2].match(/../g), pair => parseInt(pair, 16))
  return crypto.subtle.verify('HMAC', key, bytes, encoder.encode('session:' + match[1]))
}

export default {
  async fetch(request, env) {
    if (!env.GAME_PASSWORD || !env.GAME_SESSION_KEY) return new Response('Game access is temporarily unavailable.', { status: 503, headers: noCache })
    const url = new URL(request.url)
    const page = route.test(url.pathname)
    const now = Math.floor(Date.now() / 1000)
    const key = await crypto.subtle.importKey('raw', encoder.encode(env.GAME_SESSION_KEY), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify'])

    if (request.method === 'POST' && page) {
      const origin = request.headers.get('Origin')
      if ((origin && origin !== url.origin) || !request.headers.get('Content-Type')?.startsWith('application/x-www-form-urlencoded')) {
        return new Response('Invalid request.', { status: 400, headers: noCache })
      }
      if (Number(request.headers.get('Content-Length')) > 1024) return gate(401)
      const supplied = new URLSearchParams(await request.text()).get('password') || ''
      const expected = await signature(key, 'password:' + env.GAME_PASSWORD)
      if (supplied.length > 128 || !await crypto.subtle.verify('HMAC', key, expected, encoder.encode('password:' + supplied))) return gate(401)
      const expires = now + sessionSeconds
      const token = Array.from(await signature(key, 'session:' + expires), byte => byte.toString(16).padStart(2, '0')).join('')
      return new Response(null, { status: 303, headers: {
        ...noCache, Location: url.pathname + url.search,
        'Set-Cookie': `${cookieName}=${expires}.${token}; Path=/; Max-Age=${sessionSeconds}; HttpOnly; Secure; SameSite=Lax`,
      } })
    }

    if (request.method !== 'GET' && request.method !== 'HEAD') return new Response(null, { status: 405, headers: noCache })
    if (!await isSignedIn(request, key, now)) return page ? gate() : new Response(null, { status: 401, headers: noCache })

    const path = page ? '/index.html' : url.pathname
    if (Object.hasOwn(assets, path)) {
      const [type, base64] = assets[path]
      const body = request.method === 'HEAD' ? null : Uint8Array.from(atob(base64), char => char.charCodeAt(0))
      return new Response(body, { headers: { ...noCache, 'Content-Type': type } })
    }

    if (Object.hasOwn(media, path)) {
      const upstream = await fetch(mediaOrigin + path, { method: request.method })
      if (!upstream.ok) return new Response('Asset temporarily unavailable.', { status: 502, headers: noCache })
      return new Response(upstream.body, { headers: { ...noCache, 'Content-Type': media[path] } })
    }
    return new Response('Not found.', { status: 404, headers: noCache })
  },
}

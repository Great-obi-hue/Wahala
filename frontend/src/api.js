let authProvider = async () => ({})

/** The auth context installs this so every request carries the signed-in person's identity. */
export function setAuthProvider(fn) {
  authProvider = fn
}

export class ApiError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

function qs(params) {
  const p = new URLSearchParams()
  Object.entries(params || {}).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') p.append(k, v)
  })
  const s = p.toString()
  return s ? `?${s}` : ''
}

// In dev the Vite proxy forwards /api. In production set VITE_API_URL to the live backend address (no trailing slash).
const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '')

async function request(method, path, { body, params, anon } = {}) {
  const headers = { Accept: 'application/json' }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (!anon) Object.assign(headers, await authProvider())
  let res
  try {
    res = await fetch(`${API_BASE}/api${path}${qs(params)}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    })
  } catch {
    throw new ApiError(0, 'Cannot reach the server. Check your connection.')
  }
  if (res.status === 204) return null
  const text = await res.text()
  let data = null
  try {
    data = text ? JSON.parse(text) : null
  } catch {
    /* not json */
  }
  if (!res.ok) {
    const fallback = res.status === 429 ? 'Too many requests. Slow down a little.' : 'Something went wrong.'
    throw new ApiError(res.status, (data && (data.detail || data.message || data.error)) || fallback)
  }
  return data
}

export const api = {
  get: (path, opts) => request('GET', path, opts),
  post: (path, body, opts) => request('POST', path, { ...opts, body }),
  put: (path, body, opts) => request('PUT', path, { ...opts, body }),
  patch: (path, body, opts) => request('PATCH', path, { ...opts, body }),
  del: (path, opts) => request('DELETE', path, opts),
}

/**
 * Photos and voice notes go straight from the phone to Cloudinary.
 * The backend only signs the permission slip. kind = image | audio.
 */
export async function uploadMedia(kind, file) {
  const sign = await api.post('/media/sign', { kind })
  const form = new FormData()
  form.append('file', file)
  form.append('api_key', sign.apiKey)
  form.append('timestamp', sign.timestamp)
  form.append('signature', sign.signature)
  form.append('folder', sign.folder)
  if (sign.uploadPreset) form.append('upload_preset', sign.uploadPreset)
  const res = await fetch(sign.uploadUrl, { method: 'POST', body: form })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new ApiError(res.status, data?.error?.message || 'Upload failed')
  return { url: data.secure_url, duration: data.duration ? Math.round(data.duration) : null }
}

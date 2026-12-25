const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '')

async function request(path, options = {}) {
  const { headers, ...restOptions } = options
  const res = await fetch(`${API_BASE}${path}`, {
    ...restOptions,
    headers: {
      'Content-Type': 'application/json',
      ...(headers || {}),
    },
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new Error(data.message || `Request failed (${res.status})`)
  }
  return data
}

export function fetchPlots() {
  return request('/api/plots')
}

export function adminLogin(username, password) {
  return request('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  })
}

export function verifyAdminToken(token) {
  return request('/api/auth/verify', {
    headers: { Authorization: `Bearer ${token}` },
  })
}

export function updatePlotStatus(plotId, status, token) {
  return request(`/api/plots/${encodeURIComponent(plotId)}/status`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ status }),
  })
}

export function bulkUpdatePlotStatus(plotIds, status, token) {
  return request('/api/plots/bulk-status', {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ plotIds, status }),
  })
}


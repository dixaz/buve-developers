import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  adminLogin,
  bulkUpdatePlotStatus,
  fetchPlots,
  updatePlotStatus,
  verifyAdminToken,
} from '../api.js'
import './Admin.css'

const TOKEN_KEY = 'buve_admin_token'

const STATUS_LABEL = {
  available: 'Available',
  sold: 'Sold Out',
  booked: 'Booked',
}

export default function AdminPanel() {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY) || '')
  const [authChecked, setAuthChecked] = useState(false)
  const [username, setUsername] = useState('admin')
  const [password, setPassword] = useState('')
  const [loginError, setLoginError] = useState('')
  const [loggingIn, setLoggingIn] = useState(false)

  const [plots, setPlots] = useState([])
  const [summary, setSummary] = useState({ total: 55, available: 55, sold: 0, booked: 0 })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [toast, setToast] = useState('')

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [groupFilter, setGroupFilter] = useState('all')
  const [quickPlotId, setQuickPlotId] = useState('')
  const [quickStatus, setQuickStatus] = useState('sold')
  const [selectedIds, setSelectedIds] = useState([])
  const [updatingId, setUpdatingId] = useState('')

  const showToast = useCallback(msg => {
    setToast(msg)
    setTimeout(() => {
      setToast(prev => (prev === msg ? '' : prev))
    }, 2600)
  }, [])

  const loadPlots = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const data = await fetchPlots()
      setPlots(data.plots || [])
      if (data.summary) setSummary(data.summary)
    } catch (err) {
      setError(err.message || 'Failed to load plots from server')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    async function check() {
      if (!token) {
        setAuthChecked(true)
        return
      }
      try {
        await verifyAdminToken(token)
        if (active) {
          setAuthChecked(true)
          loadPlots()
        }
      } catch {
        localStorage.removeItem(TOKEN_KEY)
        if (active) {
          setToken('')
          setAuthChecked(true)
        }
      }
    }
    check()
    return () => {
      active = false
    }
  }, [token, loadPlots])

  const handleLogin = async e => {
    e.preventDefault()
    setLoginError('')
    setLoggingIn(true)
    try {
      const data = await adminLogin(username.trim(), password)
      localStorage.setItem(TOKEN_KEY, data.token)
      setToken(data.token)
      setPassword('')
    } catch (err) {
      setLoginError(err.message || 'Login failed')
    } finally {
      setLoggingIn(false)
    }
  }

  const handleLogout = () => {
    localStorage.removeItem(TOKEN_KEY)
    setToken('')
    setSelectedIds([])
  }

  const handleStatusChange = async (plotId, nextStatus) => {
    setUpdatingId(plotId)
    setError('')
    try {
      const data = await updatePlotStatus(plotId, nextStatus, token)
      setPlots(prev => prev.map(p => (p.plotId === data.plot.plotId ? data.plot : p)))
      if (data.summary) setSummary(data.summary)
      showToast(`Plot ${data.plot.plotId} marked as ${STATUS_LABEL[nextStatus]}`)
    } catch (err) {
      setError(err.message || `Failed to update ${plotId}`)
    } finally {
      setUpdatingId('')
    }
  }

  const handleQuickSubmit = async e => {
    e.preventDefault()
    const normalized = quickPlotId.trim().toUpperCase().replace(/\s+/g, '')
    if (!normalized) return
    await handleStatusChange(normalized, quickStatus)
    setQuickPlotId('')
  }

  const handleBulkUpdate = async nextStatus => {
    if (selectedIds.length === 0) return
    setUpdatingId('BULK')
    setError('')
    try {
      const data = await bulkUpdatePlotStatus(selectedIds, nextStatus, token)
      setPlots(data.plots || [])
      if (data.summary) setSummary(data.summary)
      showToast(`Updated ${selectedIds.length} plots to ${STATUS_LABEL[nextStatus]}`)
      setSelectedIds([])
    } catch (err) {
      setError(err.message || 'Bulk update failed')
    } finally {
      setUpdatingId('')
    }
  }

  const filteredPlots = useMemo(() => {
    const q = search.trim().toUpperCase().replace(/PLOT|[ #.-]/g, '')
    return plots.filter(p => {
      if (statusFilter !== 'all' && p.status !== statusFilter) return false
      if (groupFilter !== 'all' && p.group !== groupFilter) return false
      if (q && !p.plotId.includes(q) && String(p.n) !== q) return false
      return true
    })
  }, [plots, search, statusFilter, groupFilter])

  const allFilteredSelected =
    filteredPlots.length > 0 && filteredPlots.every(p => selectedIds.includes(p.plotId))

  const toggleSelectAll = () => {
    if (allFilteredSelected) {
      const filteredSet = new Set(filteredPlots.map(p => p.plotId))
      setSelectedIds(prev => prev.filter(id => !filteredSet.has(id)))
    } else {
      const merged = new Set([...selectedIds, ...filteredPlots.map(p => p.plotId)])
      setSelectedIds([...merged])
    }
  }

  const toggleSelectOne = plotId => {
    setSelectedIds(prev =>
      prev.includes(plotId) ? prev.filter(id => id !== plotId) : [...prev, plotId]
    )
  }

  const siteUrl = window.location.pathname.replace(/\/admin\/?$/i, '/') || './'

  if (!authChecked) {
    return (
      <div className="admin-page">
        <div className="admin-login-wrap">Checking session…</div>
      </div>
    )
  }

  if (!token) {
    return (
      <div className="admin-page">
        <header className="admin-header">
          <div className="admin-brand">
            <img src="logo.webp" alt="BUVE Developers" />
            <div>
              <h1>Sri Angalamman Nagar — Admin</h1>
              <p>Plot Availability Management</p>
            </div>
          </div>
          <div className="admin-header-actions">
            <a className="admin-btn" href={siteUrl}>
              ← Back to 3D Site
            </a>
          </div>
        </header>

        <div className="admin-login-wrap">
          <form className="admin-login-card" onSubmit={handleLogin}>
            <h2>Admin Login</h2>
            <p>Sign in to mark plots as Sold Out or Available.</p>
            {loginError && <div className="admin-error">{loginError}</div>}
            <div className="admin-field">
              <label htmlFor="admin-user">Username</label>
              <input
                id="admin-user"
                type="text"
                value={username}
                onChange={e => setUsername(e.target.value)}
                required
                autoComplete="username"
              />
            </div>
            <div className="admin-field">
              <label htmlFor="admin-pass">Password</label>
              <input
                id="admin-pass"
                type="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                required
                autoComplete="current-password"
              />
            </div>
            <button
              type="submit"
              className="admin-btn admin-btn-primary"
              style={{ width: '100%', padding: '11px 16px' }}
              disabled={loggingIn}
            >
              {loggingIn ? 'Signing in…' : 'Sign In'}
            </button>
          </form>
        </div>
      </div>
    )
  }

  return (
    <div className="admin-page">
      <header className="admin-header">
        <div className="admin-brand">
          <img src="logo.webp" alt="BUVE Developers" />
          <div>
            <h1>Sri Angalamman Nagar — Admin</h1>
            <p>Padiyampattu, Polur · Plot Availability Control</p>
          </div>
        </div>
        <div className="admin-header-actions">
          <a className="admin-btn admin-btn-primary" href={siteUrl}>
            View Live 3D / 2D Site
          </a>
          <button type="button" className="admin-btn" onClick={loadPlots} disabled={loading}>
            {loading ? 'Refreshing…' : 'Refresh'}
          </button>
          <button type="button" className="admin-btn" onClick={handleLogout}>
            Logout
          </button>
        </div>
      </header>

      <div className="admin-container">
        {error && <div className="admin-error">{error}</div>}

        <div className="admin-stats">
          <div className="admin-stat-card">
            <span>Total Plots</span>
            <strong>{summary.total}</strong>
          </div>
          <div className="admin-stat-card admin-stat-avail">
            <span>Available (Green)</span>
            <strong>{summary.available}</strong>
          </div>
          <div className="admin-stat-card admin-stat-sold">
            <span>Sold Out (Red)</span>
            <strong>{summary.sold}</strong>
          </div>
          <div className="admin-stat-card admin-stat-booked">
            <span>Booked (Amber)</span>
            <strong>{summary.booked}</strong>
          </div>
        </div>

        <div className="admin-panel-box">
          <form className="admin-quick-form" onSubmit={handleQuickSubmit}>
            <h3>Quick Update by Plot Number:</h3>
            <input
              type="text"
              className="admin-quick-input"
              placeholder="e.g. A22 or B7"
              value={quickPlotId}
              onChange={e => setQuickPlotId(e.target.value)}
            />
            <select
              className="admin-select"
              style={{ width: 'auto', padding: '8px 12px', fontSize: '13px' }}
              value={quickStatus}
              onChange={e => setQuickStatus(e.target.value)}
            >
              <option value="sold">Sold Out (Red)</option>
              <option value="available">Available (Green)</option>
              <option value="booked">Booked (Amber)</option>
            </select>
            <button
              type="submit"
              className="admin-btn admin-btn-primary"
              disabled={!quickPlotId.trim() || Boolean(updatingId)}
            >
              Update Plot
            </button>
          </form>
        </div>

        <div className="admin-panel-box">
          <div className="admin-toolbar">
            <div className="admin-filters">
              <input
                type="search"
                className="admin-search"
                placeholder="Search plot number (A1–A39, B1–B16)…"
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
              {['all', 'available', 'sold', 'booked'].map(st => (
                <button
                  key={st}
                  type="button"
                  className={`admin-pill ${statusFilter === st ? 'active' : ''}`}
                  onClick={() => setStatusFilter(st)}
                >
                  {st === 'all' ? 'All Status' : STATUS_LABEL[st]}
                </button>
              ))}
            </div>
            <div className="admin-filters">
              {['all', 'A', 'B'].map(grp => (
                <button
                  key={grp}
                  type="button"
                  className={`admin-pill ${groupFilter === grp ? 'active' : ''}`}
                  onClick={() => setGroupFilter(grp)}
                >
                  {grp === 'all' ? 'All Groups' : `Group ${grp}`}
                </button>
              ))}
            </div>
          </div>

          {selectedIds.length > 0 && (
            <div className="admin-bulk-bar">
              <span>{selectedIds.length} selected</span>
              <button
                type="button"
                className="admin-btn admin-btn-sold"
                onClick={() => handleBulkUpdate('sold')}
                disabled={Boolean(updatingId)}
              >
                Mark Selected Sold Out
              </button>
              <button
                type="button"
                className="admin-btn admin-btn-avail"
                onClick={() => handleBulkUpdate('available')}
                disabled={Boolean(updatingId)}
              >
                Mark Selected Available
              </button>
              <button
                type="button"
                className="admin-btn"
                onClick={() => setSelectedIds([])}
              >
                Clear
              </button>
            </div>
          )}

          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th style={{ width: 36 }}>
                    <input
                      type="checkbox"
                      checked={allFilteredSelected}
                      onChange={toggleSelectAll}
                      aria-label="Select all visible plots"
                    />
                  </th>
                  <th>Plot</th>
                  <th>Area</th>
                  <th>Dimensions</th>
                  <th>Facing</th>
                  <th>Road</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredPlots.map(plot => (
                  <tr key={plot.plotId}>
                    <td data-label="Select">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(plot.plotId)}
                        onChange={() => toggleSelectOne(plot.plotId)}
                        aria-label={`Select ${plot.plotId}`}
                      />
                    </td>
                    <td data-label="Plot">
                      <strong>{plot.plotId}</strong>
                    </td>
                    <td data-label="Area">{Number(plot.area).toLocaleString('en-IN')} sq ft</td>
                    <td data-label="Dimensions">
                      {plot.width} × {plot.length} ft
                    </td>
                    <td data-label="Facing">{plot.face}</td>
                    <td data-label="Road">{plot.road}</td>
                    <td data-label="Status">
                      <span className={`admin-badge admin-badge-${plot.status}`}>
                        <i />
                        {STATUS_LABEL[plot.status] || plot.status}
                      </span>
                    </td>
                    <td data-label="Action">
                      <div className="admin-row-actions">
                        {plot.status !== 'sold' ? (
                          <button
                            type="button"
                            className="admin-btn admin-btn-sold"
                            disabled={updatingId === plot.plotId}
                            onClick={() => handleStatusChange(plot.plotId, 'sold')}
                          >
                            Mark Sold Out
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="admin-btn admin-btn-avail"
                            disabled={updatingId === plot.plotId}
                            onClick={() => handleStatusChange(plot.plotId, 'available')}
                          >
                            Mark Available
                          </button>
                        )}
                        {plot.status !== 'booked' && (
                          <button
                            type="button"
                            className="admin-btn"
                            disabled={updatingId === plot.plotId}
                            onClick={() => handleStatusChange(plot.plotId, 'booked')}
                          >
                            Booked
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
                {filteredPlots.length === 0 && (
                  <tr>
                    <td colSpan={8} style={{ textAlign: 'center', padding: 24, color: '#537065' }}>
                      {loading ? 'Loading plots…' : 'No plots match your filter.'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {toast && <div className="admin-toast">{toast}</div>}
    </div>
  )
}


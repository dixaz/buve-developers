import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import AdminPanel from './admin/AdminPanel.jsx'

const isAdminRoute =
  window.location.pathname.replace(/\/+$/, '').endsWith('/admin') ||
  window.location.hash === '#admin' ||
  window.location.hash.startsWith('#/admin') ||
  new URLSearchParams(window.location.search).has('admin')

if (isAdminRoute) {
  document.body.classList.add('admin-mode')
}

createRoot(document.getElementById('root')).render(
  <StrictMode>{isAdminRoute ? <AdminPanel /> : <App />}</StrictMode>
)

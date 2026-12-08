import axios from 'axios'

const TOKEN_KEY = 'devdesk.token'

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (t) => localStorage.setItem(TOKEN_KEY, t),
  clear: () => localStorage.removeItem(TOKEN_KEY),
}

// In dev, Vite proxies /api to the backend. For a separate deployment set VITE_API_URL.
const api = axios.create({ baseURL: (import.meta.env.VITE_API_URL ?? '') + '/api' })

api.interceptors.request.use((config) => {
  const token = tokenStore.get()
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401 && tokenStore.get() && !err.config.url.startsWith('/auth/')) {
      tokenStore.clear()
      window.location.href = '/login?expired=1'
    }
    return Promise.reject(err)
  },
)

/** Turns an axios error into a readable message (handles ASP.NET validation problem details). */
export function errorMessage(err) {
  const data = err?.response?.data
  if (data?.message) return data.message
  if (data?.errors) return Object.values(data.errors).flat().join(' ')
  if (data?.title) return data.title
  if (err?.response?.status === 403) return 'You do not have permission to do that.'
  if (!err?.response) return 'Cannot reach the server. Is the API running?'
  return 'Something went wrong. Please try again.'
}

export default api

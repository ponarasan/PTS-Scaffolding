import api from './api'

export const authApi = {
  setupStatus: () => api.get('/auth/setup-status'),
  setup: (payload) => api.post('/auth/setup', payload),
  login: (email, password) => api.post('/auth/login', { email, password }),
  me: () => api.get('/auth/me'),
  changePassword: (payload) => api.put('/auth/password', payload),
}

export const dashboardApi = {
  get: () => api.get('/dashboard'),
}

export const customersApi = {
  list: (params) => api.get('/customers', { params }),
  get: (id) => api.get(`/customers/${id}`),
  create: (payload) => api.post('/customers', payload),
  update: (id, payload) => api.put(`/customers/${id}`, payload),
  remove: (id) => api.delete(`/customers/${id}`),
  history: (id) => api.get(`/customers/${id}/history`),
}

export const sitesApi = {
  list: (params) => api.get('/sites', { params }),
  create: (payload) => api.post('/sites', payload),
  update: (id, payload) => api.put(`/sites/${id}`, payload),
  remove: (id) => api.delete(`/sites/${id}`),
}

export const productsApi = {
  list: (params) => api.get('/products', { params }),
  categories: () => api.get('/products/categories'),
  get: (id) => api.get(`/products/${id}`),
  create: (payload) => api.post('/products', payload),
  update: (id, payload) => api.put(`/products/${id}`, payload),
  remove: (id) => api.delete(`/products/${id}`),
}

export const inventoryApi = {
  summary: () => api.get('/inventory/summary'),
  movements: (params) => api.get('/inventory/movements', { params }),
  adjust: (payload) => api.post('/inventory/adjustments', payload),
}

export const rentalsApi = {
  list: (params) => api.get('/rentals', { params }),
  get: (id) => api.get(`/rentals/${id}`),
  create: (payload) => api.post('/rentals', payload),
  update: (id, payload) => api.put(`/rentals/${id}`, payload),
  updateStatus: (id, status) => api.put(`/rentals/${id}/status`, { status }),
  remove: (id) => api.delete(`/rentals/${id}`),
  charges: (id) => api.get(`/rentals/${id}/charges`),
}

export const dispatchesApi = {
  list: (params) => api.get('/dispatches', { params }),
  get: (id) => api.get(`/dispatches/${id}`),
  create: (payload) => api.post('/dispatches', payload),
  eligibleOrders: () => api.get('/dispatches/eligible-orders'),
}

export const returnsApi = {
  list: (params) => api.get('/returns', { params }),
  get: (id) => api.get(`/returns/${id}`),
  create: (payload) => api.post('/returns', payload),
  eligibleOrders: () => api.get('/returns/eligible-orders'),
}

export const paymentsApi = {
  list: (params) => api.get('/payments', { params }),
  summary: () => api.get('/payments/summary'),
  get: (id) => api.get(`/payments/${id}`),
  create: (payload) => api.post('/payments', payload),
  remove: (id) => api.delete(`/payments/${id}`),
  receipt: (id) => api.get(`/payments/${id}/receipt`),
}

export const invoicesApi = {
  list: (params) => api.get('/invoices', { params }),
  get: (id) => api.get(`/invoices/${id}`),
  create: (payload) => api.post('/invoices', payload),
  refresh: (id, payload) => api.put(`/invoices/${id}/refresh`, payload),
  remove: (id) => api.delete(`/invoices/${id}`),
  eligibleOrders: () => api.get('/invoices/eligible-orders'),
}

export const reportsApi = {
  get: (params) => api.get('/reports', { params }),
}

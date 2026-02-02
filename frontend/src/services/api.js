import axios from 'axios';

const API_URL = process.env.REACT_APP_BACKEND_URL;

const api = axios.create({
  baseURL: `${API_URL}/api`,
  maxRedirects: 5,
  validateStatus: (status) => status >= 200 && status < 400,
});

// Add request interceptor to include auth token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Add response interceptor to handle redirects
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    // If we get a 307 redirect, follow it manually
    if (error.response && error.response.status === 307) {
      const redirectUrl = error.response.headers.location;
      if (redirectUrl) {
        const config = error.config;
        config.url = redirectUrl;
        return api.request(config);
      }
    }
    return Promise.reject(error);
  }
);

// Events
export const getEvents = () => api.get('/events/');
export const getEvent = (id) => api.get(`/events/${id}/`);
export const createEvent = (data) => api.post('/events/', data);
export const updateEvent = (id, data) => api.put(`/events/${id}/`, data);
export const deleteEvent = (id) => api.delete(`/events/${id}/`);

// Staff
export const getStaff = (eventId) => api.get('/staff/', { params: eventId ? { event_id: eventId } : {} });
export const getStaffById = (id) => api.get(`/staff/${id}`);
export const createStaff = (data) => api.post('/staff/', data);
export const updateStaff = (id, data) => api.put(`/staff/${id}`, data);
export const exportStaffExcel = (eventId) => api.get('/staff/export/excel', { params: eventId ? { event_id: eventId } : {}, responseType: 'blob' });

// Shifts
export const getShifts = (eventId) => api.get('/staff/shifts', { params: { event_id: eventId } });
export const createShift = (data) => api.post('/staff/shifts', data);
export const assignStaffToShift = (data) => api.post('/staff/shifts/assign', data);
export const deleteShift = (id) => api.delete(`/staff/shifts/${id}`);

// Attendance
export const markAttendance = (data) => api.post('/staff/attendance', data);
export const getAttendance = (eventId, date) => api.get(`/staff/attendance/${eventId}`, { params: date ? { date } : {} });

// Inventory
export const getItems = () => api.get('/inventory/items/');
export const getItem = (id) => api.get(`/inventory/items/${id}/`);
export const createItem = (data) => api.post('/inventory/items/', data);
export const updateItem = (id, data) => api.put(`/inventory/items/${id}/`, data);
export const getLowStockItems = () => api.get('/inventory/items/alerts/low-stock/');

// Movements
export const getMovements = (params) => api.get('/inventory/movements/', { params });
export const createMovement = (data) => api.post('/inventory/movements/', data);

// Incidents
export const getIncidents = (params) => api.get('/incidents/', { params });
export const getIncident = (id) => api.get(`/incidents/${id}/`);
export const createIncident = (data) => api.post('/incidents/', data);
export const updateIncident = (id, data) => api.put(`/incidents/${id}/`, data);
export const deleteIncident = (id) => api.delete(`/incidents/${id}/`);
export const getIncidentStats = (eventId) => api.get(`/incidents/stats/${eventId}/`);

// Dashboard
export const getDashboardStats = () => api.get('/dashboard/stats');

// Checklists
export const addChecklistItem = (eventId, data) => api.post(`/events/${eventId}/checklist`, data);
export const updateChecklistItem = (eventId, itemId, data) => api.put(`/events/${eventId}/checklist/${itemId}`, data);
export const deleteChecklistItem = (eventId, itemId) => api.delete(`/events/${eventId}/checklist/${itemId}`);

// Event Report
export const downloadEventReport = (eventId) => api.get(`/events/${eventId}/report/pdf`, { responseType: 'blob' });

export default api;
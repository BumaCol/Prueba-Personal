// Incidents
export const getIncidents = (params) => api.get('/incidents/', { params });
export const getIncident = (id) => api.get(`/incidents/${id}/`);
export const createIncident = (data) => api.post('/incidents/', data);
export const updateIncident = (id, data) => api.put(`/incidents/${id}/`, data);
export const deleteIncident = (id) => api.delete(`/incidents/${id}/`);
export const getIncidentStats = (eventId) => api.get(`/incidents/stats/${eventId}/`);

// Dashboard
export const getDashboardStats = () => api.get('/dashboard/stats/');

export default api;
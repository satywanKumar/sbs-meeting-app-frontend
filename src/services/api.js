import axios from 'axios';

const API = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'https://sbs-meeting-backend.onrender.com/api',
});

// Auto-inject JWT Bearer Token into requests if it exists in local storage
API.interceptors.request.use(
  (config) => {
    const storedUser = localStorage.getItem('sbs_meeting_user');
    if (storedUser) {
      try {
        const { token } = JSON.parse(storedUser);
        if (token) {
          config.headers.Authorization = `Bearer ${token}`;
        }
      } catch (err) {
        console.error('Error parsing token from storage:', err.message);
      }
    }
    return config;
  },
  (error) => Promise.reject(error)
);

export default API;

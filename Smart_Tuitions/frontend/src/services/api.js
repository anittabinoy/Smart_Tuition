import axios from 'axios';

const API_BASE_URL = 'http://127.0.0.1:8000/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to add authentication headers
api.interceptors.request.use(
  (config) => {
    // Get user data from localStorage
    const userData = localStorage.getItem('user');
    if (userData) {
      try {
        const user = JSON.parse(userData);
        // Add user ID to headers for backend to identify the user
        config.headers['X-User-ID'] = user.id;
        config.headers['X-User-Role'] = user.role;
        console.log(' Adding auth headers for user:', user.id, user.role);
      } catch (error) {
        console.error('Error parsing user data:', error);
      }
    }
    
    // Don't override Content-Type for FormData (file uploads)
    if (config.data instanceof FormData) {
      delete config.headers['Content-Type'];
    }
    
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor to handle auth errors
api.interceptors.response.use(
  (response) => {
    return response;
  },
  (error) => {
    console.log('🚨 API Error:', error.response?.status, error.response?.data);
    
    // Only redirect to login for 401 errors on protected routes
    if (error.response?.status === 401) {
      console.log('❌ 401 Unauthorized');
      
      // Don't redirect if we're already on login page or if it's a check-auth call
      const currentPath = window.location.pathname;
      const isCheckAuth = error.config?.url?.includes('/check-auth/');
      
      if (currentPath !== '/login' && !isCheckAuth) {
        console.log('🔄 Redirecting to login page');
        localStorage.removeItem('user');
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

export const authAPI = {
  register: (userData) => api.post('/register/', userData),
  login: (credentials) => api.post('/login/', credentials),
  logout: () => api.post('/logout/'),
  getProfile: () => api.get('/profile/'),
  checkAuth: () => api.get('/check-auth/'),
};

export default api;

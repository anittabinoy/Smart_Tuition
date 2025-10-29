import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { authAPI } from '../services/api';
import './Login.css';

const Login = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [formData, setFormData] = useState({
    username: location.state?.username || '',
    password: ''
  });
  const [errors, setErrors] = useState({});
  const [successMessage, setSuccessMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  // Show success message from registration
  useEffect(() => {
    if (location.state?.message) {
      setSuccessMessage(location.state.message);
      // Clear the message after 5 seconds
      const timer = setTimeout(() => {
        setSuccessMessage('');
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [location]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
    // Clear error when user starts typing
    if (errors[name] || errors.general) {
      setErrors(prev => ({
        ...prev,
        [name]: '',
        general: ''
      }));
    }
  };

  const validateForm = () => {
    const newErrors = {};

    if (!formData.username.trim()) {
      newErrors.username = 'Username is required';
    }

    if (!formData.password) {
      newErrors.password = 'Password is required';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!validateForm()) {
      return;
    }

    setIsLoading(true);
    setErrors({}); // Clear previous errors
    
    try {
      console.log('🔐 Attempting login with:', { username: formData.username });
      
      const response = await authAPI.login(formData);
      console.log('✅ Login successful:', response.data);
      
      // Handle both old and new response formats
      const userData = response.data.user || response.data;
      
      // Store user data in localStorage
      localStorage.setItem('user', JSON.stringify(userData));
      console.log('💾 User data stored in localStorage');
      
      // Redirect based on user role - IMMEDIATELY without delay
      const user = userData;
      console.log('👤 User role:', user.role);
      console.log('👤 Full user data:', user);
      
      // Navigate immediately based on role
      if (user.role === 'student') {
        console.log('🎓 Redirecting to student dashboard');
        navigate('/student-dashboard', { replace: true });
      } else if (user.role === 'tutor') {
        console.log('👨‍🏫 Redirecting to teacher functions');
        navigate('/teacher-functions', { replace: true });
      } else if (user.role === 'parent') {
        console.log('👨‍👩‍👧‍👦 Redirecting to parent dashboard');
        navigate('/parent-dashboard', { replace: true });
      } else {
        console.log('🏠 Redirecting to general dashboard');
        navigate('/dashboard', { replace: true });
      }
      
    } catch (error) {
      console.error('❌ Login error details:', error);
      console.error('❌ Error response:', error.response);
      console.error('❌ Error response data:', error.response?.data);
      console.error('❌ Error response status:', error.response?.status);
      
      // Handle different types of errors
      if (error.response?.data) {
        const errorData = error.response.data;
        
        // Check for general error message
        if (errorData.error) {
          setErrors({ general: errorData.error });
        }
        // Check for field-specific errors
        else if (errorData.username) {
          setErrors({ username: errorData.username });
        }
        else if (errorData.password) {
          setErrors({ password: errorData.password });
        }
        // Check for non_field_errors (Django REST framework format)
        else if (errorData.non_field_errors) {
          setErrors({ general: errorData.non_field_errors[0] });
        }
        // Check for detail field (common in DRF)
        else if (errorData.detail) {
          setErrors({ general: errorData.detail });
        }
        else {
          setErrors({ general: 'Login failed. Please try again.' });
        }
      } else if (error.request) {
        // Network error
        setErrors({ general: 'Unable to connect to server. Please check your internet connection and make sure the backend server is running.' });
      } else {
        // Other errors
        setErrors({ general: 'Login failed. Please check your credentials and try again.' });
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="login-page">
      <div className="login-container">
        <div className="login-header">
          <h1>Welcome Back</h1>
          <p>Sign in to your Smart Tuition Connect account</p>
        </div>

        <form onSubmit={handleSubmit} className="login-form">
          {successMessage && (
            <div className="success-alert">
              <div className="success-icon">✅</div>
              <div className="success-text">{successMessage}</div>
            </div>
          )}

          {errors.general && (
            <div className="error-alert">
              <div className="error-icon">⚠️</div>
              <div className="error-text">{errors.general}</div>
            </div>
          )}

          <div className="form-group">
            <label htmlFor="username">Username</label>
            <input
              type="text"
              id="username"
              name="username"
              value={formData.username}
              onChange={handleChange}
              className={errors.username ? 'error' : ''}
              placeholder="Enter your username"
              disabled={isLoading}
            />
            {errors.username && <span className="error-message">{errors.username}</span>}
          </div>

          <div className="form-group">
            <label htmlFor="password">Password</label>
            <input
              type="password"
              id="password"
              name="password"
              value={formData.password}
              onChange={handleChange}
              className={errors.password ? 'error' : ''}
              placeholder="Enter your password"
              disabled={isLoading}
            />
            {errors.password && <span className="error-message">{errors.password}</span>}
          </div>

          <button 
            type="submit" 
            className={`login-btn ${isLoading ? 'loading' : ''}`}
            disabled={isLoading}
          >
            {isLoading ? (
              <>
                <span className="spinner"></span>
                Signing In...
              </>
            ) : (
              'Sign In'
            )}
          </button>
        </form>

        <div className="login-footer">
          <p>Don't have an account? <Link to="/register">Create Account</Link></p>
          <p><Link to="/">Back to Home</Link></p>
        </div>
      </div>
    </div>
  );
};

export default Login;

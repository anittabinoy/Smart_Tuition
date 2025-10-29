import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { authAPI } from '../services/api';
import './Register.css';

const Register = () => {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    username: '',
    email: '',
    password: '',
    password_confirm: '',
    role: 'student',
    phone_number: '',
    full_name: '',
    // Student
    class_you_study: '',
    subject_you_study: '',
    // Tutor
    qualification: '',
    classes_you_teach: '', // comma-separated string, will split to list
    subjects_you_teach: '', // comma-separated string, will split to list
    // Parent
    student_name: ''
  });
  const [errors, setErrors] = useState({});
  const [isLoading, setIsLoading] = useState(false);

  const canSubmit = () => {
    // Check all fields are filled
    if (!formData.username.trim() || 
        !formData.email.trim() || 
        !formData.full_name.trim() || 
        !formData.phone_number.trim() ||
        !formData.password ||
        !formData.password_confirm) {
      return false;
    }

    // Username length check
    if (formData.username.trim().length < 3) return false;
    
    // Email format check
    const emailRegex = /^[a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
    if (!emailRegex.test(formData.email)) return false;
    
    // Phone number check - exactly 10 digits
    const phoneRegex = /^\d{10}$/;
    if (!phoneRegex.test(formData.phone_number.trim())) return false;
    
    // Strong password check - 8+ chars with at least one number
    if (formData.password.length < 8) return false;
    if (!/\d/.test(formData.password)) return false;
    
    // Passwords match check
    if (formData.password !== formData.password_confirm) return false;
    
    // Role-specific validation
    if (formData.role === 'student') {
      return formData.class_you_study.trim() && formData.subject_you_study.trim();
    }
    if (formData.role === 'tutor') {
      return formData.qualification.trim();
    }
    if (formData.role === 'parent') {
      return formData.student_name.trim();
    }
    return true;
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
    // Clear error when user starts typing
    if (errors[name]) {
      setErrors(prev => ({
        ...prev,
        [name]: ''
      }));
    }
  };

  const validateForm = () => {
    const newErrors = {};

    // Username validation
    if (!formData.username.trim()) {
      newErrors.username = 'Username is required';
    } else if (formData.username.trim().length < 3) {
      newErrors.username = 'Username must be at least 3 characters';
    }

    // Full name validation
    if (!formData.full_name.trim()) {
      newErrors.full_name = 'Full name is required';
    }

    // Email validation - proper format check
    if (!formData.email.trim()) {
      newErrors.email = 'Email is required';
    } else {
      const emailRegex = /^[a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
      if (!emailRegex.test(formData.email)) {
        newErrors.email = 'Please enter a valid email address (e.g., user@example.com)';
      }
    }

    // Strong password validation: 8+ characters with at least one number
    if (!formData.password) {
      newErrors.password = 'Password is required';
    } else if (formData.password.length < 8) {
      newErrors.password = 'Password must be at least 8 characters long';
    } else if (!/\d/.test(formData.password)) {
      newErrors.password = 'Password must contain at least one number';
    }

    // Password confirmation
    if (!formData.password_confirm) {
      newErrors.password_confirm = 'Please confirm your password';
    } else if (formData.password !== formData.password_confirm) {
      newErrors.password_confirm = 'Passwords do not match';
    }

    // Phone number validation - exactly 10 digits
    if (!formData.phone_number.trim()) {
      newErrors.phone_number = 'Phone number is required';
    } else {
      const phoneRegex = /^\d{10}$/;
      if (!phoneRegex.test(formData.phone_number.trim())) {
        newErrors.phone_number = 'Phone number must be exactly 10 digits';
      }
    }

    // Role-specific required fields
    if (formData.role === 'student') {
      if (!formData.class_you_study.trim()) newErrors.class_you_study = 'Class you study is required';
      if (!formData.subject_you_study.trim()) newErrors.subject_you_study = 'Subject you study is required';
    } else if (formData.role === 'tutor') {
      if (!formData.qualification.trim()) newErrors.qualification = 'Qualification is required';
      // classes_you_teach and subjects_you_teach are optional for tutors
    } else if (formData.role === 'parent') {
      if (!formData.student_name.trim()) newErrors.student_name = 'Student name is required';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    console.log('Form data:', formData);
    console.log('Validating form...');
    
    if (!validateForm()) {
      console.log('Form validation failed:', errors);
      return;
    }

    console.log('Form validation passed, submitting...');
    setIsLoading(true);
    try {
      // Prepare payload: include only fields needed for the selected role
      const common = {
        username: formData.username,
        email: formData.email,
        password: formData.password,
        password_confirm: formData.password_confirm,
        role: formData.role,
        phone_number: formData.phone_number,
        full_name: formData.full_name,
      };

      let payload = { ...common };
      if (formData.role === 'student') {
        payload.class_you_study = formData.class_you_study;
        payload.subject_you_study = formData.subject_you_study;
      } else if (formData.role === 'tutor') {
        payload.qualification = formData.qualification;
        payload.classes_you_teach = formData.classes_you_teach
          .split(',')
          .map(s => s.trim())
          .filter(Boolean);
        payload.subjects_you_teach = formData.subjects_you_teach
          .split(',')
          .map(s => s.trim())
          .filter(Boolean);
      } else if (formData.role === 'parent') {
        payload.student_name = formData.student_name;
      }

      const response = await authAPI.register(payload);
      console.log('Registration successful:', response.data);
      
      const userData = response.data;
      
      // Show success message
      alert(`Registration successful! Welcome ${userData.first_name || userData.username}! Please login to continue.`);
      
      // Redirect to login page after successful registration
      // User will need to login to access their dashboard
      navigate('/login', { 
        state: { 
          message: 'Account created successfully! Please login with your credentials.',
          username: formData.username 
        } 
      });
    } catch (error) {
      console.error('Registration error:', error);
      if (error.response?.data) {
        // Set field-specific errors
        setErrors(error.response.data);
        
        // Show a general error message for non-field errors
        const errorData = error.response.data;
        if (typeof errorData === 'string') {
          alert(`Registration failed: ${errorData}`);
        } else if (errorData.error) {
          alert(`Registration failed: ${errorData.error}`);
        } else {
          // Show first field error as a general message
          const firstError = Object.values(errorData)[0];
          if (firstError) {
            const errorMessage = Array.isArray(firstError) ? firstError[0] : firstError;
            alert(`Registration failed: ${errorMessage}`);
          }
        }
      } else if (error.message) {
        alert(`Registration failed: ${error.message}`);
      } else {
        alert('Registration failed. Please check your internet connection and try again.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="register-page">
      <div className="register-container">
        <div className="register-header">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center space-x-2">
              <button
                onClick={() => window.history.back()}
                className="inline-flex items-center px-3 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 transition-colors"
              >
                <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                </svg>
                Back
              </button>
              <button
                onClick={() => window.location.href = '/'}
                className="inline-flex items-center px-3 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 transition-colors"
              >
                <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
                </svg>
                Home
              </button>
            </div>
          </div>
          <h1>Create Account</h1>
          <p>Join Smart Tuition Connect today</p>
        </div>

        <form onSubmit={handleSubmit} className="register-form">
          <div className="form-group">
            <label htmlFor="full_name">Full Name *</label>
            <input
              type="text"
              id="full_name"
              name="full_name"
              value={formData.full_name}
              onChange={handleChange}
              className={errors.full_name ? 'error' : ''}
              placeholder="Enter your full name"
            />
            {errors.full_name && <span className="error-message">{errors.full_name}</span>}
          </div>

          <div className="form-group">
            <label htmlFor="username">Username * (Min 3 characters)</label>
            <input
              type="text"
              id="username"
              name="username"
              value={formData.username}
              onChange={handleChange}
              className={errors.username ? 'error' : ''}
              placeholder="Choose a unique username"
            />
            {errors.username && <span className="error-message">{errors.username}</span>}
          </div>

          <div className="form-group">
            <label htmlFor="email">Email *</label>
            <input
              type="email"
              id="email"
              name="email"
              value={formData.email}
              onChange={handleChange}
              className={errors.email ? 'error' : ''}
              placeholder="example@email.com"
            />
            {errors.email && <span className="error-message">{errors.email}</span>}
          </div>

          <div className="form-group">
            <label htmlFor="role">Role *</label>
            <select
              id="role"
              name="role"
              value={formData.role}
              onChange={handleChange}
            >
              <option value="student">Student</option>
              <option value="tutor">Tutor</option>
              <option value="parent">Parent</option>
            </select>
          </div>

          <div className="form-group">
            <label htmlFor="phone_number">Phone Number * (10 digits)</label>
            <input
              type="tel"
              id="phone_number"
              name="phone_number"
              value={formData.phone_number}
              onChange={handleChange}
              className={errors.phone_number ? 'error' : ''}
              placeholder="1234567890"
              maxLength="10"
              pattern="[0-9]{10}"
            />
            {errors.phone_number && <span className="error-message">{errors.phone_number}</span>}
            {!errors.phone_number && formData.phone_number && formData.phone_number.length !== 10 && (
              <span className="helper-text">Must be exactly 10 digits</span>
            )}
          </div>

          {/* Role-specific fields */}
          {formData.role === 'student' && (
            <>
              <div className="form-group">
                <label htmlFor="class_you_study">Class you study *</label>
                <input
                  type="text"
                  id="class_you_study"
                  name="class_you_study"
                  value={formData.class_you_study}
                  onChange={handleChange}
                  className={errors.class_you_study ? 'error' : ''}
                />
                {errors.class_you_study && <span className="error-message">{errors.class_you_study}</span>}
              </div>
              <div className="form-group">
                <label htmlFor="subject_you_study">Subject you study *</label>
                <input
                  type="text"
                  id="subject_you_study"
                  name="subject_you_study"
                  value={formData.subject_you_study}
                  onChange={handleChange}
                  className={errors.subject_you_study ? 'error' : ''}
                />
                {errors.subject_you_study && <span className="error-message">{errors.subject_you_study}</span>}
              </div>
            </>
          )}

          {formData.role === 'tutor' && (
            <>
              <div className="form-group">
                <label htmlFor="qualification">Qualification *</label>
                <input
                  type="text"
                  id="qualification"
                  name="qualification"
                  value={formData.qualification}
                  onChange={handleChange}
                  className={errors.qualification ? 'error' : ''}
                />
                {errors.qualification && <span className="error-message">{errors.qualification}</span>}
              </div>
              <div className="form-group">
                <label htmlFor="classes_you_teach">Classes you teach *</label>
                <input
                  type="text"
                  id="classes_you_teach"
                  name="classes_you_teach"
                  value={formData.classes_you_teach}
                  onChange={handleChange}
                  className={errors.classes_you_teach ? 'error' : ''}
                  placeholder="e.g., Class 8, Class 10"
                />
                {errors.classes_you_teach && <span className="error-message">{errors.classes_you_teach}</span>}
              </div>
              <div className="form-group">
                <label htmlFor="subjects_you_teach">Subjects you teach *</label>
                <input
                  type="text"
                  id="subjects_you_teach"
                  name="subjects_you_teach"
                  value={formData.subjects_you_teach}
                  onChange={handleChange}
                  className={errors.subjects_you_teach ? 'error' : ''}
                  placeholder="e.g., Math, Science"
                />
                {errors.subjects_you_teach && <span className="error-message">{errors.subjects_you_teach}</span>}
              </div>
            </>
          )}

          {formData.role === 'parent' && (
            <div className="form-group">
              <label htmlFor="student_name">Student name *</label>
              <input
                type="text"
                id="student_name"
                name="student_name"
                value={formData.student_name}
                onChange={handleChange}
                className={errors.student_name ? 'error' : ''}
              />
              {errors.student_name && <span className="error-message">{errors.student_name}</span>}
            </div>
          )}

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="password">Password * (Min 8 chars + 1 number)</label>
              <input
                type="password"
                id="password"
                name="password"
                value={formData.password}
                onChange={handleChange}
                className={errors.password ? 'error' : ''}
                placeholder="Must include a number"
              />
              {errors.password && <span className="error-message">{errors.password}</span>}
              {!errors.password && formData.password && (
                <span className={`helper-text ${formData.password.length >= 8 && /\d/.test(formData.password) ? 'success-text' : ''}`}>
                  {formData.password.length >= 8 && /\d/.test(formData.password) 
                    ? '✓ Strong password' 
                    : `${formData.password.length}/8 chars${/\d/.test(formData.password) ? ', has number ✓' : ', needs number'}`}
                </span>
              )}
            </div>

            <div className="form-group">
              <label htmlFor="password_confirm">Confirm Password *</label>
              <input
                type="password"
                id="password_confirm"
                name="password_confirm"
                value={formData.password_confirm}
                onChange={handleChange}
                className={errors.password_confirm ? 'error' : ''}
                placeholder="Re-enter password"
              />
              {errors.password_confirm && <span className="error-message">{errors.password_confirm}</span>}
              {!errors.password_confirm && formData.password_confirm && formData.password && (
                <span className={`helper-text ${formData.password === formData.password_confirm ? 'success-text' : ''}`}>
                  {formData.password === formData.password_confirm ? '✓ Passwords match' : 'Passwords do not match'}
                </span>
              )}
            </div>
          </div>

          <button type="submit" className="register-btn" disabled={isLoading || !canSubmit()}>
            {isLoading ? 'Creating Account...' : 'Create Account'}
          </button>
        </form>

        <div className="register-footer">
          <p>Already have an account? <Link to="/login">Sign In</Link></p>
          <p><Link to="/">Back to Home</Link></p>
        </div>
      </div>
    </div>
  );
};

export default Register;

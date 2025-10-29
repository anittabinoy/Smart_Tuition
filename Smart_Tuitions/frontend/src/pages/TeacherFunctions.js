import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { authAPI } from '../services/api';
import './TeacherFunctions.css';

const TeacherFunctions = () => {
  const navigate = useNavigate();
  const [selectedFunction, setSelectedFunction] = useState(null);
  const [loading, setLoading] = useState(false);

  const teacherFunctions = [
    {
      id: 'class-management',
      title: 'Class Management',
      description: 'Schedule classes, manage class timings, and organize subjects',
      icon: '📚',
      color: '#3B82F6',
      features: [
        'Create and schedule new classes',
        'Edit existing class details',
        'Set class timings and subjects',
        'View all scheduled classes',
        'Delete classes when needed'
      ],
      route: '/class-management'
    },
    {
      id: 'material-management',
      title: 'Study Material Management',
      description: 'Upload, organize, and manage study materials for students',
      icon: '📄',
      color: '#10B981',
      features: [
        'Upload study materials (PDF, DOC, PPT)',
        'Organize materials by subject and class',
        'Edit material descriptions',
        'View and download materials',
        'Delete outdated materials'
      ],
      route: '/material-management'
    },
    {
      id: 'attendance-management',
      title: 'Attendance Management',
      description: 'Mark and track student attendance for each class',
      icon: '✅',
      color: '#F59E0B',
      features: [
        'Mark student attendance',
        'View attendance records',
        'Track present/absent students',
        'Generate attendance reports',
        'Notify parents of absences'
      ],
      route: '/attendance-management'
    },
    {
      id: 'leave-management',
      title: 'Leave Request Management',
      description: 'Review and manage student leave requests',
      icon: '📋',
      color: '#EF4444',
      features: [
        'View pending leave requests',
        'Approve or reject requests',
        'Track leave history',
        'View student reasons',
        'Manage leave policies'
      ],
      route: '/leave-management'
    }
  ];

  const handleFunctionClick = (func) => {
    if (func.route) {
      navigate(func.route);
    } else {
      navigate(`/teacher-functions/${func.id}`);
    }
  };

  const handleDetailedView = (func) => {
    setSelectedFunction(func);
  };

  const closeDetailedView = () => {
    setSelectedFunction(null);
  };

  const handleLogout = async () => {
    try {
      setLoading(true);
      await authAPI.logout();
      localStorage.removeItem('user');
      navigate('/login');
    } catch (error) {
      console.error('Logout error:', error);
      // Even if API call fails, clear local data and redirect
      localStorage.removeItem('user');
      navigate('/login');
    } finally {
      setLoading(false);
    }
  };

  const user = JSON.parse(localStorage.getItem('user') || '{}');

  return (
    <div className="teacher-functions-page">
      <div className="teacher-functions-hero">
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
          <div>
            <button
              onClick={handleLogout}
              disabled={loading}
              className="inline-flex items-center px-4 py-2 border border-red-300 rounded-lg text-sm font-medium text-red-700 bg-white hover:bg-red-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
              </svg>
              Logout
            </button>
          </div>
        </div>
        <h1>Teacher Functions</h1>
        <span className="muted">Welcome {user?.first_name || user?.last_name ? `${user.first_name} ${user.last_name}`.trim() : user?.username || 'Teacher'}</span>
        <p>Click on any function below to access its features and manage your teaching responsibilities.</p>
      </div>

      <div className="functions-grid">
        {teacherFunctions.map((func) => (
          <div
            key={func.id}
            className="function-card"
            style={{ '--card-color': func.color }}
          >
            <div className="function-icon">
              <span className="icon-emoji">{func.icon}</span>
            </div>
            <div className="function-content">
              <h3 className="function-title">{func.title}</h3>
              <p className="function-description">{func.description}</p>
              <div className="function-features">
                <h4>Key Features:</h4>
                <ul>
                  {func.features.slice(0, 3).map((feature, index) => (
                    <li key={index}>{feature}</li>
                  ))}
                  {func.features.length > 3 && (
                    <li className="more-features">+{func.features.length - 3} more features</li>
                  )}
                </ul>
              </div>
            </div>
            <div className="function-actions">
              <button
                className="action-btn detail-btn"
                onClick={(e) => {
                  e.stopPropagation();
                  handleDetailedView(func);
                }}
                title="View Details"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                </svg>
                Details
              </button>
              <button
                className="action-btn access-btn"
                onClick={() => handleFunctionClick(func)}
                title="Access Function"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
                Access
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Detailed View Modal */}
      {selectedFunction && (
        <div className="modal-overlay" onClick={closeDetailedView}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-icon">
                <span className="icon-emoji">{selectedFunction.icon}</span>
              </div>
              <div className="modal-title-section">
                <h2 className="modal-title">{selectedFunction.title}</h2>
                <p className="modal-description">{selectedFunction.description}</p>
              </div>
              <button className="modal-close" onClick={closeDetailedView}>
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            
            <div className="modal-body">
              <div className="modal-features">
                <h3>Complete Feature List:</h3>
                <ul>
                  {selectedFunction.features.map((feature, index) => (
                    <li key={index}>
                      <span className="feature-icon">✓</span>
                      {feature}
                    </li>
                  ))}
                </ul>
              </div>
              
              <div className="modal-actions">
                <button
                  className="modal-action-btn secondary"
                  onClick={closeDetailedView}
                >
                  Close
                </button>
                <button
                  className="modal-action-btn primary"
                  onClick={() => {
                    handleFunctionClick(selectedFunction);
                    closeDetailedView();
                  }}
                  style={{ '--btn-color': selectedFunction.color }}
                >
                  Access {selectedFunction.title}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default TeacherFunctions;
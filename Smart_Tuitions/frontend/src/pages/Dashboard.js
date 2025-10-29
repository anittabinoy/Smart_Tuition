import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { authAPI } from '../services/api';
import './Dashboard.css';

const Dashboard = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const checkAuth = async () => {
      try {
        const response = await authAPI.checkAuth();
        if (response.data.authenticated) {
          setUser(response.data.user);
          // Redirect based on role
          if (response.data.user.role === 'student') {
            navigate('/student-dashboard');
          } else if (response.data.user.role === 'tutor') {
            navigate('/teacher-functions');
          } else if (response.data.user.role === 'parent') {
            navigate('/parent-dashboard');
          }
        } else {
          navigate('/login');
        }
      } catch (error) {
        console.error('Auth check failed:', error);
        navigate('/login');
      } finally {
        setIsLoading(false);
      }
    };

    checkAuth();
  }, [navigate]);

  const handleLogout = async () => {
    try {
      await authAPI.logout();
      localStorage.removeItem('user');
      localStorage.removeItem('token');
      navigate('/');
    } catch (error) {
      console.error('Logout error:', error);
      // Still redirect even if logout fails
      localStorage.removeItem('user');
      localStorage.removeItem('token');
      navigate('/');
    }
  };

  if (isLoading) {
    return (
      <div className="dashboard-loading">
        <div className="loading-spinner"></div>
        <p>Loading...</p>
      </div>
    );
  }

  if (!user) {
    return null;
  }

  const getRoleDisplayName = (role) => {
    switch (role) {
      case 'student':
        return 'Student';
      case 'tutor':
        return 'Tutor/Admin';
      case 'parent':
        return 'Parent';
      default:
        return role;
    }
  };

  const getDashboardContent = () => {
    switch (user.role) {
      case 'student':
        return (
          <div className="dashboard-content">
            <h3>Student Dashboard</h3>
            <div className="feature-cards">
              <div className="feature-card">
                <h4>📚 My Classes</h4>
                <p>View your enrolled classes and schedules</p>
              </div>
              <div className="feature-card">
                <h4>❓ Ask Doubts</h4>
                <p>Get AI-powered help with your academic questions</p>
              </div>
              <div className="feature-card">
                <h4>📅 Request Leave</h4>
                <p>Submit leave requests for your classes</p>
              </div>
              <div className="feature-card">
                <h4>📊 Attendance</h4>
                <p>Check your attendance records</p>
              </div>
            </div>
          </div>
        );
      case 'tutor':
        return (
          <div className="dashboard-content">
            <h3>Tutor/Admin Dashboard</h3>
            <div className="feature-cards">
              <div className="feature-card">
                <h4>👥 Manage Students</h4>
                <p>View and manage student enrollments</p>
              </div>
              <div className="feature-card">
                <h4>📅 Schedule Classes</h4>
                <p>Create and manage class schedules</p>
              </div>
              <div className="feature-card">
                <h4>✅ Mark Attendance</h4>
                <p>Take attendance for your classes</p>
              </div>
              <div className="feature-card">
                <h4>📋 Leave Requests</h4>
                <p>Review and approve student leave requests</p>
              </div>
            </div>
          </div>
        );
      case 'parent':
        return (
          <div className="dashboard-content">
            <h3>Parent Dashboard</h3>
            <div className="feature-cards">
              <div className="feature-card">
                <h4>👨‍👩‍👧‍👦 My Children</h4>
                <p>View your children's academic progress</p>
              </div>
              <div className="feature-card">
                <h4>📊 Attendance Reports</h4>
                <p>Monitor attendance and absence notifications</p>
              </div>
              <div className="feature-card">
                <h4>📅 Class Schedules</h4>
                <p>View your children's class schedules</p>
              </div>
              <div className="feature-card">
                <h4>📈 Progress Tracking</h4>
                <p>Track academic performance and improvements</p>
              </div>
            </div>
          </div>
        );
      default:
        return (
          <div className="dashboard-content">
            <h3>Dashboard</h3>
            <p>Welcome to Smart Tuition Connect!</p>
          </div>
        );
    }
  };

  return (
    <div className="dashboard">
      <header className="dashboard-header">
        <div className="header-content">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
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
              <div className="h-6 w-px bg-gray-300"></div>
              <h1>Smart Tuition Connect</h1>
            </div>
            <div className="user-info">
              <span className="welcome-text">
                Welcome, {user.first_name || user.username}!
              </span>
              <span className="user-role">
                {getRoleDisplayName(user.role)}
              </span>
              <button onClick={handleLogout} className="logout-btn">
                Logout
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="dashboard-main">
        {getDashboardContent()}
      </main>
    </div>
  );
};

export default Dashboard;

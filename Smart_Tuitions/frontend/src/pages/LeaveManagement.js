import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import './TeacherFunctions.css';

const LeaveManagement = () => {
  const navigate = useNavigate();
  const [leaveRequests, setLeaveRequests] = useState([]);
  const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState('all'); // all, pending, approved, rejected

  useEffect(() => {
    loadLeaveRequests();
  }, []);

  const loadLeaveRequests = async () => {
    try {
      setLoading(true);
      const response = await api.get('/tutor/leave-requests/');
      const payload = response.data;
      const requestsArray = Array.isArray(payload) ? payload : (payload?.leave_requests || []);
      setLeaveRequests(requestsArray);
    } catch (error) {
      console.error('Error loading leave requests:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleLeaveAction = async (requestId, action) => {
    try {
      setLoading(true);
      if (action === 'approved') {
        await api.post(`/tutor/leave-requests/${requestId}/approve/`);
        alert('Leave request approved successfully! Student will be notified.');
      } else if (action === 'rejected') {
        await api.post(`/tutor/leave-requests/${requestId}/reject/`);
        alert('Leave request rejected. Student will be notified.');
      }
      loadLeaveRequests(); // Reload the list
    } catch (error) {
      console.error(`Error ${action}ing leave request:`, error);
      alert(`Error ${action}ing leave request. Please try again.`);
    } finally {
      setLoading(false);
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'pending': return '#F59E0B';
      case 'approved': return '#10B981';
      case 'rejected': return '#EF4444';
      default: return '#6B7280';
    }
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'pending': return '⏳';
      case 'approved': return '✅';
      case 'rejected': return '❌';
      default: return '❓';
    }
  };

  const filteredRequests = leaveRequests.filter(request => {
    if (filter === 'all') return true;
    return request.status === filter;
  });

  const user = JSON.parse(localStorage.getItem('user') || '{}');

  return (
    <div className="teacher-functions-page">
      <div className="teacher-functions-hero">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center space-x-2">
            <button
              onClick={() => navigate('/teacher-functions')}
              className="inline-flex items-center px-3 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 transition-colors"
            >
              <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
              Back to Functions
            </button>
          </div>
        </div>
        <h1>📋 Leave Request Management</h1>
        <span className="muted">Welcome {user?.first_name || user?.last_name ? `${user.first_name} ${user.last_name}`.trim() : user?.username || 'Teacher'}</span>
        <p>Review student leave requests and approve or reject them. Students will see the status on their dashboard.</p>
      </div>

      <div className="leave-management-container">
        <div className="leave-controls">
          <div className="filter-buttons">
            <button
              className={`filter-btn ${filter === 'all' ? 'active' : ''}`}
              onClick={() => setFilter('all')}
            >
              All ({leaveRequests.length})
            </button>
            <button
              className={`filter-btn ${filter === 'pending' ? 'active' : ''}`}
              onClick={() => setFilter('pending')}
            >
              Pending ({leaveRequests.filter(r => r.status === 'pending').length})
            </button>
            <button
              className={`filter-btn ${filter === 'approved' ? 'active' : ''}`}
              onClick={() => setFilter('approved')}
            >
              Approved ({leaveRequests.filter(r => r.status === 'approved').length})
            </button>
            <button
              className={`filter-btn ${filter === 'rejected' ? 'active' : ''}`}
              onClick={() => setFilter('rejected')}
            >
              Rejected ({leaveRequests.filter(r => r.status === 'rejected').length})
            </button>
          </div>
        </div>

        {loading ? (
          <div className="loading">
            <p>Loading leave requests...</p>
          </div>
        ) : filteredRequests.length > 0 ? (
          <div className="leave-requests-list">
            {filteredRequests.map((request) => (
              <div key={request.id} className="leave-request-card">
                <div className="request-header">
                  <div className="student-info">
                    <h3>{request.student_name}</h3>
                    <p className="student-details">Student ID: {request.student_id}</p>
                  </div>
                  <div className="request-status">
                    <span 
                      className="status-badge"
                      style={{ backgroundColor: getStatusColor(request.status) }}
                    >
                      {getStatusIcon(request.status)} {request.status.toUpperCase()}
                    </span>
                  </div>
                </div>

                <div className="request-details">
                  <div className="detail-row">
                    <span className="detail-label">Leave Type:</span>
                    <span className="detail-value">{request.leave_type_display || request.leave_type || 'Not specified'}</span>
                  </div>
                  <div className="detail-row">
                    <span className="detail-label">Class:</span>
                    <span className="detail-value">{request.class_name || 'Not specified'}</span>
                  </div>
                  <div className="detail-row">
                    <span className="detail-label">Subjects:</span>
                    <span className="detail-value">{request.class_subjects || 'Not specified'}</span>
                  </div>
                  <div className="detail-row">
                    <span className="detail-label">Start Date:</span>
                    <span className="detail-value">{request.start_date}</span>
                  </div>
                  <div className="detail-row">
                    <span className="detail-label">End Date:</span>
                    <span className="detail-value">{request.end_date || 'Same day'}</span>
                  </div>
                  <div className="detail-row">
                    <span className="detail-label">Reason:</span>
                    <span className="detail-value">{request.reason || 'No reason provided'}</span>
                  </div>
                  <div className="detail-row">
                    <span className="detail-label">Submitted:</span>
                    <span className="detail-value">{new Date(request.created_at).toLocaleDateString()}</span>
                  </div>
                  {request.approved_by_name && (
                    <div className="detail-row">
                      <span className="detail-label">Processed by:</span>
                      <span className="detail-value">{request.approved_by_name}</span>
                    </div>
                  )}
                </div>

                {request.status === 'pending' && (
                  <div className="request-actions">
                    <button
                      className="action-btn approve-btn"
                      onClick={() => handleLeaveAction(request.id, 'approved')}
                      disabled={loading}
                      title="Approve this leave request"
                    >
                      ✓ Approve Request
                    </button>
                    <button
                      className="action-btn reject-btn"
                      onClick={() => handleLeaveAction(request.id, 'rejected')}
                      disabled={loading}
                      title="Reject this leave request"
                    >
                      ✗ Reject Request
                    </button>
                  </div>
                )}

                {request.status !== 'pending' && (
                  <div className="request-actions">
                    <div className="status-message">
                      <span className="status-text">
                        {request.status === 'approved' ? '✅ Request Approved' : '❌ Request Rejected'}
                      </span>
                      <span className="status-note">Student has been notified</span>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="no-data">
            <p>No leave requests found for the selected filter.</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default LeaveManagement;

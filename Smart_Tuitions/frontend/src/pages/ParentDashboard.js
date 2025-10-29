import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';

const ParentDashboard = () => {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    loadNotifications();
  }, []);

  const loadNotifications = async () => {
    try {
      setLoading(true);
      const response = await api.get('/notifications/');
      setNotifications(response.data);
    } catch (e) {
      console.error('Failed to load notifications', e);
    } finally {
      setLoading(false);
    }
  };

  const markAsRead = async (notificationId) => {
    try {
      await api.post(`/notifications/${notificationId}/read/`);
      setNotifications(prev => 
        prev.map(notif => 
          notif.id === notificationId ? { ...notif, is_read: true } : notif
        )
      );
    } catch (e) {
      console.error('Failed to mark notification as read', e);
    }
  };

  const getNotificationIcon = (type) => {
    switch (type) {
      case 'attendance_absent':
        return '❌';
      case 'attendance_present':
        return '✅';
      case 'leave_approved':
        return '✅';
      case 'leave_rejected':
        return '❌';
      default:
        return '📢';
    }
  };

  const getNotificationColor = (type) => {
    switch (type) {
      case 'attendance_absent':
        return '#fef2f2';
      case 'attendance_present':
        return '#f0fdf4';
      case 'leave_approved':
        return '#f0fdf4';
      case 'leave_rejected':
        return '#fef2f2';
      default:
        return '#f8fafc';
    }
  };

  return (
    <div className="parent-page">
      <div className="parent-hero">
        <div className="flex items-center justify-between mb-4">
          <h1 className="text-3xl font-bold text-gray-900">Parent Dashboard</h1>
          <button
            onClick={() => {
              localStorage.removeItem('user');
              navigate('/login');
            }}
            className="bg-red-500 hover:bg-red-600 text-white px-4 py-2 rounded-lg transition-colors"
          >
            Logout
          </button>
        </div>
        <p className="text-gray-600">Stay updated with your child's academic progress and activities</p>
      </div>

      <div className="parent-content">
        <section className="card">
          <h2>Notifications ({notifications.length})</h2>
          {loading ? (
            <div style={{textAlign: 'center', padding: '20px'}}>
              <div style={{color: '#666'}}>Loading notifications...</div>
            </div>
          ) : notifications.length === 0 ? (
            <div style={{textAlign: 'center', padding: '20px', color: '#666', fontStyle: 'italic'}}>
              No notifications yet
            </div>
          ) : (
            <div style={{display: 'grid', gap: '15px'}}>
              {notifications.map(notification => (
                <div
                  key={notification.id}
                  style={{
                    padding: '16px',
                    borderRadius: '8px',
                    border: '1px solid #e5e7eb',
                    backgroundColor: notification.is_read ? '#ffffff' : getNotificationColor(notification.notification_type),
                    borderLeft: `4px solid ${notification.is_read ? '#e5e7eb' : notification.notification_type === 'attendance_absent' ? '#ef4444' : '#10b981'}`,
                    cursor: notification.is_read ? 'default' : 'pointer',
                    transition: 'all 0.2s'
                  }}
                  onClick={() => !notification.is_read && markAsRead(notification.id)}
                >
                  <div style={{display: 'flex', alignItems: 'flex-start', gap: '12px'}}>
                    <div style={{fontSize: '20px', marginTop: '2px'}}>
                      {getNotificationIcon(notification.notification_type)}
                    </div>
                    <div style={{flex: 1}}>
                      <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '8px'}}>
                        <h3 style={{fontSize: '16px', fontWeight: '600', color: '#111827', margin: 0}}>
                          {notification.title}
                        </h3>
                        <div style={{display: 'flex', alignItems: 'center', gap: '8px'}}>
                          {!notification.is_read && (
                            <span style={{
                              width: '8px',
                              height: '8px',
                              backgroundColor: '#ef4444',
                              borderRadius: '50%'
                            }}></span>
                          )}
                          <span style={{fontSize: '12px', color: '#6b7280'}}>
                            {new Date(notification.created_at).toLocaleDateString()}
                          </span>
                        </div>
                      </div>
                      <p style={{fontSize: '14px', color: '#6b7280', margin: '0 0 8px 0', lineHeight: '1.5'}}>
                        {notification.message}
                      </p>
                      {notification.related_student_name && (
                        <div style={{fontSize: '12px', color: '#9ca3af'}}>
                          Student: {notification.related_student_name}
                        </div>
                      )}
                      {notification.related_class_name && (
                        <div style={{fontSize: '12px', color: '#9ca3af'}}>
                          Class: {notification.related_class_name}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

export default ParentDashboard;

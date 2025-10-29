import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import './ClassManagement.css';

const ClassManagement = () => {
  const navigate = useNavigate();
  const [classes, setClasses] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [classForm, setClassForm] = useState({ class_name: '', date: '', subject_ids: [] });
  const [subjectTimes, setSubjectTimes] = useState({});
  const [editingClass, setEditingClass] = useState(null);
  const [loading, setLoading] = useState(false);
  const [dataLoading, setDataLoading] = useState(true);

  const loadData = async () => {
    try {
      setDataLoading(true);
      console.log('Loading class management data...');
      
      // Load subjects first (no auth required)
      const subjs = await api.get('/subjects/');
      // Handle the response structure: {subjects: [...]}
      const subjectsData = subjs.data?.subjects || subjs.data || [];
      setSubjects(Array.isArray(subjectsData) ? subjectsData : []);
      
      // Load classes (auth required)
      try {
        const cls = await api.get('/tutor/classes/');
        const payload = cls.data;
        const classArray = Array.isArray(payload) ? payload : (payload?.classes || []);
        setClasses(classArray);
      } catch (otherError) {
        console.error('Error loading classes:', otherError);
        setClasses([]);
      }
    } catch (e) {
      console.error('Failed to load class data', e);
    } finally {
      setDataLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const user = useMemo(() => {
    try { return JSON.parse(localStorage.getItem('user') || '{}'); } catch { return {}; }
  }, []);

  const handleClassChange = (e) => {
    const { name, value, type, checked } = e.target;
    if (type === 'checkbox') {
      const subjectId = parseInt(value);
      setClassForm(prev => ({
        ...prev,
        subject_ids: checked 
          ? [...prev.subject_ids, subjectId]
          : prev.subject_ids.filter(id => id !== subjectId)
      }));
    } else {
      setClassForm(prev => ({ ...prev, [name]: value }));
    }
  };

  const handleSubjectTimeChange = (subjectId, field, value) => {
    setSubjectTimes(prev => ({
      ...prev,
      [subjectId]: {
        ...prev[subjectId],
        [field]: value
      }
    }));
  };

  const createClass = async (e) => {
    e.preventDefault();
    
    // Validation
    if (!classForm.class_name || !classForm.date || classForm.subject_ids.length === 0) {
      alert('Please fill in all required fields and select at least one subject');
      return;
    }

    // Check if all selected subjects have times set
    const missingTimes = classForm.subject_ids.filter(subjectId => {
      const times = subjectTimes[subjectId];
      return !times || !times.start_time || !times.end_time;
    });

    if (missingTimes.length > 0) {
      alert('Please set start and end times for all selected subjects');
      return;
    }

    // ENHANCED validation: date not in past
    if (classForm.date) {
      const today = new Date(); 
      today.setHours(0, 0, 0, 0);
      const selectedDate = new Date(classForm.date);
      
      if (selectedDate < today) {
        alert('❌ Cannot schedule classes for past dates. Please select today or a future date.');
        return;
      }
    }

    // Additional validation for editing: prevent editing classes with past dates
    if (editingClass && editingClass.date) {
      const today = new Date(); 
      today.setHours(0, 0, 0, 0);
      const classDate = new Date(editingClass.date);
      if (classDate < today) {
        alert('❌ Cannot edit classes with past dates. This class has already occurred.');
        return;
      }
    }

    setLoading(true);
    try {
      const user = JSON.parse(localStorage.getItem('user') || '{}');
      if (!user.id) {
        alert('Please log in again');
        window.location.href = '/login';
        return;
      }

      if (editingClass) {
        // Update existing class
        const times = subjectTimes[classForm.subject_ids[0]] || {};
        await api.put(`/tutor/classes/${editingClass.id}/`, {
          name: classForm.class_name,
          class_name: classForm.class_name,
          date: classForm.date,
          start_time: times.start_time,
          end_time: times.end_time,
          day_of_week: times.day_of_week,
          subject_ids: classForm.subject_ids,
          tutor: user.id
        });
        alert('Class updated successfully!');
        setEditingClass(null);
      } else {
        // Create separate classes for each subject with their specific times
        const promises = classForm.subject_ids.map(subjectId => {
          const times = subjectTimes[subjectId];
          const subject = subjects.find(s => s.id === subjectId);
          
          return api.post('/tutor/classes/', {
            name: `${classForm.class_name} - ${subject?.name || 'Subject'}`,
            class_name: classForm.class_name,
            date: classForm.date,
            start_time: times.start_time,
            end_time: times.end_time,
            day_of_week: times.day_of_week,
            subject_ids: [subjectId],
            tutor: user.id
          });
        });

        await Promise.all(promises);
        alert('Classes scheduled successfully!');
      }
      
      // Reset form
      setClassForm({ class_name: '', date: '', subject_ids: [] });
      setSubjectTimes({});
      await loadData();
    } catch (e) {
      console.error(e);
      if (e.response?.status === 401) {
        alert('Session expired. Please log in again.');
        window.location.href = '/login';
      } else {
        alert('Failed to create class: ' + (e.response?.data?.detail || e.message || 'Unknown error'));
      }
    } finally {
      setLoading(false);
    }
  };

  const editClass = (classItem) => {
    setEditingClass(classItem);
    setClassForm({
      class_name: classItem.name,
      date: classItem.date || '',
      subject_ids: classItem.subjects_info ? classItem.subjects_info.map(s => s.id) : []
    });
    // Set subject times for editing
    const times = {};
    if (classItem.subjects_info) {
      classItem.subjects_info.forEach(subject => {
        times[subject.id] = {
          start_time: classItem.start_time || '',
          end_time: classItem.end_time || '',
          day_of_week: classItem.day_of_week || ''
        };
      });
    }
    setSubjectTimes(times);
  };

  const cancelEditClass = () => {
    setEditingClass(null);
    setClassForm({ class_name: '', date: '', subject_ids: [] });
    setSubjectTimes({});
  };

  const deleteClass = async (classId) => {
    if (!window.confirm('Are you sure you want to delete this class? This action cannot be undone.')) {
      return;
    }

    setLoading(true);
    try {
      await api.delete(`/tutor/classes/${classId}/`);
      await loadData();
      alert('Class deleted successfully');
    } catch (e) {
      console.error(e);
      alert('Failed to delete class: ' + (e.response?.data?.error || e.message));
    } finally {
      setLoading(false);
    }
  };

  const isClassDateInPast = (classItem) => {
    if (!classItem.date) return false;
    const today = new Date(); 
    today.setHours(0, 0, 0, 0);
    const classDate = new Date(classItem.date);
    return classDate < today;
  };

  return (
    <div className="class-management-page">
      <div className="page-header">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center space-x-2">
            <button
              onClick={() => navigate('/teacher-functions')}
              className="back-btn"
            >
              <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
              Back to Functions
            </button>
            <button
              onClick={() => window.location.href = '/'}
              className="home-btn"
            >
              <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
              </svg>
              Home
            </button>
          </div>
        </div>
        <h1>Class Management</h1>
        <p>Schedule and manage your classes, set timings, and organize subjects for effective teaching.</p>
      </div>

      <div className="management-grid">
        <section className="management-card">
          <h2>{editingClass ? 'Edit Class' : 'Schedule New Class'}</h2>
          <form onSubmit={createClass} className="class-form">
            <div className="form-group">
              <label>Class Name</label>
              <input 
                name="class_name" 
                placeholder="Class (e.g., Class 10)" 
                value={classForm.class_name} 
                onChange={handleClassChange} 
                required 
              />
            </div>
            
            <div className="form-group">
              <label>Date</label>
              <input 
                type="date" 
                name="date" 
                value={classForm.date} 
                onChange={handleClassChange} 
                min={new Date().toISOString().split('T')[0]} // Prevent past dates
                required 
              />
            </div>
            
            <div className="form-group">
              <label>Select Subjects</label>
              {dataLoading ? (
                <div className="loading-message">Loading subjects...</div>
              ) : subjects.length === 0 ? (
                <div className="error-message">No subjects available. Please check your connection.</div>
              ) : (
                <div className="subjects-grid">
                  {subjects.map(subject => (
                    <label key={subject.id} className="subject-checkbox">
                      <input
                        type="checkbox"
                        value={subject.id}
                        checked={classForm.subject_ids.includes(subject.id)}
                        onChange={handleClassChange}
                      />
                      <span>{subject.name}</span>
                    </label>
                  ))}
                </div>
              )}
            </div>

            {/* Time inputs for each selected subject */}
            {classForm.subject_ids.map(subjectId => {
              const subject = subjects.find(s => s.id === subjectId);
              const times = subjectTimes[subjectId] || {};
              
              return (
                <div key={subjectId} className="subject-time-section">
                  <h4>{subject?.name} - Set Time</h4>
                  <div className="time-inputs">
                    <div className="time-input">
                      <label>Start Time</label>
                      <input 
                        type="time" 
                        value={times.start_time || ''} 
                        onChange={(e) => handleSubjectTimeChange(subjectId, 'start_time', e.target.value)}
                        required
                      />
                    </div>
                    <div className="time-input">
                      <label>End Time</label>
                      <input 
                        type="time" 
                        value={times.end_time || ''} 
                        onChange={(e) => handleSubjectTimeChange(subjectId, 'end_time', e.target.value)}
                        required
                      />
                    </div>
                  </div>
                </div>
              );
            })}
            
            <div className="form-actions">
              <button className="btn-primary" type="submit" disabled={loading}>
                {loading ? 'Saving...' : (editingClass ? 'Update Class' : 'Schedule Classes')}
              </button>
              {editingClass && (
                <button type="button" className="btn-secondary" onClick={cancelEditClass}>
                  Cancel
                </button>
              )}
            </div>
          </form>
        </section>

        <section className="management-card">
          <h2>Existing Classes ({classes.length})</h2>
          {classes.length === 0 ? (
            <div className="empty-state">
              <div className="empty-icon">📚</div>
              <p>No classes scheduled yet</p>
              <p className="empty-subtitle">Create your first class to get started</p>
            </div>
          ) : (
            <div className="classes-list">
              {classes.map(c => (
                <div key={c.id} className={`class-item ${isClassDateInPast(c) ? 'past-class' : ''}`}>
                  <div className="class-header">
                    <div className="class-name">
                      {c.class_name || c.name}
                      {isClassDateInPast(c) && <span className="past-badge">Past</span>}
                    </div>
                    <div className="class-actions">
                      <button
                        onClick={() => editClass(c)}
                        disabled={loading || isClassDateInPast(c)}
                        className="btn-edit"
                        title={isClassDateInPast(c) ? 'Cannot edit classes with past dates' : 'Edit class'}
                      >
                        {isClassDateInPast(c) ? 'Past' : 'Edit'}
                      </button>
                      <button
                        onClick={() => deleteClass(c.id)}
                        disabled={loading}
                        className="btn-delete"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                  
                  <div className="class-details">
                    <div className="class-subjects">
                      {c.subjects_info && c.subjects_info.length > 0 ? (
                        c.subjects_info.map((subject, index) => (
                          <span key={index} className="subject-tag">
                            {subject.name}
                          </span>
                        ))
                      ) : (
                        <span className="subject-tag">
                          {c.subjects_display || c.subject}
                        </span>
                      )}
                    </div>
                    
                    <div className="class-timing">
                      <div className="timing-item">
                        <span className="timing-label">Date:</span>
                        <span className="timing-value">
                          {c.day_of_week ? c.day_of_week.charAt(0).toUpperCase() + c.day_of_week.slice(1) : 
                           c.date ? new Date(c.date).toLocaleDateString() : 'N/A'}
                        </span>
                      </div>
                      <div className="timing-item">
                        <span className="timing-label">Time:</span>
                        <span className="timing-value">
                          {c.start_time ? new Date(`2000-01-01T${c.start_time}`).toLocaleTimeString('en-US', {
                            hour: '2-digit',
                            minute: '2-digit',
                            hour12: true
                          }) : 'N/A'}
                          {c.end_time && (
                            <>
                              <span className="time-separator">-</span>
                              {new Date(`2000-01-01T${c.end_time}`).toLocaleTimeString('en-US', {
                                hour: '2-digit',
                                minute: '2-digit',
                                hour12: true
                              })}
                            </>
                          )}
                        </span>
                      </div>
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

export default ClassManagement;

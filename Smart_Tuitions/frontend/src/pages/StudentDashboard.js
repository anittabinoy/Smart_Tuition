import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api, { authAPI } from '../services/api';
import './StudentDashboard.css';

const API_BASE_URL = 'http://127.0.0.1:8000/api';

const StudentDashboard = () => {
  const navigate = useNavigate();
  const user = useMemo(() => {
    try { return JSON.parse(localStorage.getItem('user')||'{}'); } catch { return {}; }
  }, []);

  const [schedules, setSchedules] = useState([]);
  const [materials, setMaterials] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [enrollments, setEnrollments] = useState([]);
  const [leaveForm, setLeaveForm] = useState({ 
    leave_type: 'full_day', 
    date: '', 
    end_date: '', 
    reason: '', 
    class_session: '' 
  });
  const [summaryForm, setSummaryForm] = useState({ 
    text: ''
  });
  const [summaryResult, setSummaryResult] = useState(null);
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [availableClasses, setAvailableClasses] = useState([]);
  const [leaveRequests, setLeaveRequests] = useState([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });
  const [schedulesLoading, setSchedulesLoading] = useState(false);
  const [materialsLoading, setMaterialsLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedSubject, setSelectedSubject] = useState('');

  const loadAll = async () => {
    try {
      setSchedulesLoading(true);
      setMaterialsLoading(true);
      setMessage({ type: '', text: '' });
      
      // First load enrollments to get enrolled subjects
      const enrollmentsRes = await api.get('/student/enrollments/').catch(err => {
        console.warn('Enrollments API error:', err);
        return { data: [] };
      });
      
      setEnrollments(enrollmentsRes.data || []);
      
      // Load data for enrolled subjects only (backend will filter by class level)
      const [sc, mt, lr, subjs] = await Promise.all([
        api.get('/student/schedules/').catch(err => {
          console.warn('Schedules API error:', err);
          return { data: [] };
        }),
        api.get('/student/materials/').catch(err => {
          console.warn('Materials API error:', err);
          return { data: [] };
        }),
        api.get('/student/leave/').catch(err => {
          console.warn('Leave requests API error:', err);
          return { data: [] };
        }),
        api.get('/subjects/').catch(err => {
          console.warn('Subjects API error:', err);
          return { data: [] };
        }),
      ]);
      
      // Normalize API responses to arrays
      const schedulesArray = Array.isArray(sc.data) ? sc.data : (sc.data?.classes || []);
      const materialsArray = Array.isArray(mt.data) ? mt.data : (mt.data?.materials || []);
      const leaveRequestsArray = Array.isArray(lr.data) ? lr.data : (lr.data?.leave_requests || []);
      // Subjects: show ALL subjects; we'll mark enrolled separately in UI
      const allSubjects = Array.isArray(subjs.data) ? subjs.data : (subjs.data?.subjects || []);
      
      setSchedules(schedulesArray);
      setMaterials(materialsArray);
      setLeaveRequests(leaveRequestsArray);
      setSubjects(allSubjects);
      // Ensure enrollments is always an array
      const enrollmentsArray = Array.isArray(enrollmentsRes.data) ? enrollmentsRes.data : (enrollmentsRes.data?.enrollments || []);
      setEnrollments(enrollmentsArray);
      
      // Load available classes for subject hour leaves (only enrolled subjects)
      try {
        const classesRes = await api.get('/student/enrolled-classes/');
        const classesArray = Array.isArray(classesRes.data) ? classesRes.data : (classesRes.data?.classes || []);
        setAvailableClasses(classesArray);
      } catch (err) {
        console.warn('Enrolled classes API error:', err);
        setAvailableClasses([]);
      }
      
      setMessage({ type: 'success', text: 'Data loaded successfully!' });
        setTimeout(() => setMessage({ type: '', text: '' }), 3000);
    } catch (e) {
      console.error('Failed to load student data', e);
      setMessage({ type: 'error', text: 'Unable to connect to server. Please check your connection and try again.' });
    } finally {
      setSchedulesLoading(false);
      setMaterialsLoading(false);
    }
  };

  useEffect(() => { loadAll(); }, []);

  const getFileIcon = (filePath) => {
    if (!filePath) return '📄';
    const extension = filePath.split('.').pop().toLowerCase();
    const iconMap = {
      'pdf': '📕',
      'doc': '📘',
      'docx': '📘',
      'ppt': '📊',
      'pptx': '📊',
      'txt': '📄',
      'jpg': '🖼️',
      'jpeg': '🖼️',
      'png': '🖼️',
      'gif': '🖼️',
      'mp4': '🎥',
      'avi': '🎥',
      'mp3': '🎵',
      'wav': '🎵',
      'zip': '📦',
      'rar': '📦',
      'xlsx': '📊',
      'xls': '📊'
    };
    return iconMap[extension] || '📄';
  };

  const downloadMaterial = async (materialId, filename) => {
    try {
      console.log(`Downloading material ${materialId} with filename: ${filename}`);
      
      // Make the API request with proper authentication headers
      const response = await api.get(`/student/materials/${materialId}/download/`, {
        responseType: 'blob', // Important for file downloads
      });
      
      // Create a blob URL and trigger download
      const blob = new Blob([response.data]);
      const url = window.URL.createObjectURL(blob);
      
      // Create a temporary link element and trigger download
      const link = document.createElement('a');
      link.href = url;
      link.download = filename || `material_${materialId}`;
      document.body.appendChild(link);
      link.click();
      
      // Clean up
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
      
      console.log('Download completed successfully');
    } catch (error) {
      console.error('Download failed:', error);
      alert('Failed to download material. Please try again.');
    }
  };

  const submitSummary = async (e) => {
    e.preventDefault();
    setSummaryLoading(true);
    setSummaryResult(null);
    setMessage({ type: '', text: '' });

    try {
      console.log('Submitting text for summarization...');
      console.log('Text length:', summaryForm.text.length);
      console.log('Text preview:', summaryForm.text.substring(0, 100));
      
      // Call Hugging Face summarization endpoint
      const response = await api.post('/student/summarize/', {
        text: summaryForm.text
      });

      console.log('Summarization Response:', response.data);
      console.log('Summary received:', response.data.summary);
      
      setSummaryResult({
        originalText: summaryForm.text,
        summary: response.data.summary,
        wordCount: {
          original: response.data.original_length || 0,
          summary: response.data.summary_length || 0
        }
      });

      // Reset form
      setSummaryForm({ text: '' });
      setMessage({ type: 'success', text: 'Text summarized successfully!' });
      
    } catch (error) {
      console.error('Error summarizing text:', error);
      console.error('Error response:', error.response);
      console.error('Error data:', error.response?.data);
      
      let errorMessage = 'Failed to summarize text. Please try again.';
      
      if (error.response?.data?.error) {
        errorMessage = error.response.data.error;
      } else if (error.message) {
        errorMessage = `Error: ${error.message}`;
      }
      
      setMessage({ type: 'error', text: errorMessage });
      alert(`Summarization Error: ${errorMessage}`);
    } finally {
      setSummaryLoading(false);
      setTimeout(() => setMessage({ type: '', text: '' }), 5000);
    }
  };

  const submitLeave = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage({ type: '', text: '' });
    
    console.log('Form submission started');
    console.log('Current leaveForm state:', leaveForm);
    
    try {
      // Prevent past date submissions
      const todayStr = new Date().toISOString().split('T')[0];
      if (!leaveForm.date || leaveForm.date < todayStr) {
        setMessage({ type: 'error', text: 'Please select a valid date (today or future).' });
        setLoading(false);
        return;
      }

      // Validation based on leave type
      if (leaveForm.leave_type === 'subject_hour' && !leaveForm.class_session) {
        setMessage({ type: 'error', text: 'Please select a class session for subject hour leave.' });
        setLoading(false);
        return;
      }
      
      console.log('Validation passed, creating payload...');

      // Removed end_date validation for full day leave as it's not needed

      const payload = {
        leave_type: leaveForm.leave_type,
        start_date: leaveForm.date,
        end_date: leaveForm.date, // For both full day and subject hour, use the same date
        reason: leaveForm.reason
      };

      // Add class session for subject hour leaves
      if (leaveForm.leave_type === 'subject_hour') {
        payload.class_session = parseInt(leaveForm.class_session);
      }

      console.log('Submitting leave request with payload:', payload);
      
      // Test API connection first
      try {
        console.log('Testing API connection...');
        const testResponse = await api.get('/check-auth/');
        console.log('API connection test successful:', testResponse.status);
      } catch (testError) {
        console.error('API connection test failed:', testError);
        setMessage({ type: 'error', text: 'Cannot connect to server. Please check your internet connection.' });
        setLoading(false);
        return;
      }
      
      const response = await api.post('/student/leave/submit/', payload);
      console.log('Leave request submitted successfully:', response.data);
      
      setLeaveForm({ 
        leave_type: 'full_day', 
        date: '', 
        end_date: '', 
        reason: '', 
        class_session: '' 
      });
      setMessage({ type: 'success', text: 'Leave request submitted successfully!' });
      // Reload leave requests to show the new one
      await loadAll();
    } catch (e) {
      console.error('Leave request submission error:', e);
      console.error('Error response:', e.response?.data);
      
      // Show more specific error message
      const errorMessage = e.response?.data?.error || 'Failed to submit leave request. Please try again.';
      setMessage({ type: 'error', text: errorMessage });
    } finally { 
      setLoading(false);
      setTimeout(() => setMessage({ type: '', text: '' }), 5000);
    }
  };

  const handleEnroll = async (subjectName) => {
    setLoading(true);
    setMessage({ type: '', text: '' });
    try {
      await api.post('/student/enrollments/create/', {
        subject: subjectName
      });
      setMessage({ type: 'success', text: 'Successfully enrolled in subject!' });
      // Reload data to show new enrollment
      await loadAll();
    } catch (e) {
      console.error(e);
      let errorMessage = 'Failed to enroll in subject. Please try again.';
      if (e.response?.data?.error) {
        errorMessage = e.response.data.error;
      }
      setMessage({ type: 'error', text: errorMessage });
    } finally {
      setLoading(false);
      setTimeout(() => setMessage({ type: '', text: '' }), 5000);
    }
  };

  const unenrollFromSubject = async (enrollmentId) => {
    setLoading(true);
    setMessage({ type: '', text: '' });
    try {
      await api.delete(`/student/enrollments/${enrollmentId}/delete/`);
      setEnrollments(prev => prev.filter(e => e.id !== enrollmentId));
      setMessage({ type: 'success', text: 'Successfully unenrolled from subject!' });
      // Reload schedules to hide classes
      await loadAll();
    } catch (e) {
      console.error('Unenrollment error:', e);
      let errorMessage = 'Failed to unenroll from subject. Please try again.';
      if (e.response?.data?.error) {
        errorMessage = e.response.data.error;
      }
      setMessage({ type: 'error', text: errorMessage });
    } finally {
      setLoading(false);
      setTimeout(() => setMessage({ type: '', text: '' }), 5000);
    }
  };

  const formatTime = (time) => {
    if (!time) return '';
    return new Date(`2000-01-01T${time}`).toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    });
  };

  const handleLogout = async () => {
    try {
      setLoading(true);
      await authAPI.logout();
      localStorage.removeItem('user');
      setMessage({ type: 'success', text: 'Logged out successfully!' });
      setTimeout(() => {
        navigate('/login');
      }, 1000);
    } catch (error) {
      console.error('Logout error:', error);
      // Even if API call fails, clear local data and redirect
      localStorage.removeItem('user');
      navigate('/login');
    } finally {
      setLoading(false);
    }
  };

  // Filter functions - only show materials for enrolled subjects AND matching class level
  const filteredMaterials = (Array.isArray(materials) ? materials : []).filter(material => {
    // Check if student is enrolled in this subject
    const enrollmentsArray = Array.isArray(enrollments) ? enrollments : [];
    const isEnrolled = enrollmentsArray.some(enrollment => 
      enrollment.subject === material.subject || enrollment.subject_name === material.subject
    );
    
    if (!isEnrolled) return false; // Only show materials for enrolled subjects
    
    const matchesSearch = material.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         material.subject.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesSubject = !selectedSubject || material.subject === selectedSubject;
    
    // STRICT CLASS LEVEL FILTERING: Only show materials that EXACTLY match student's class level
    const studentClass = (user?.class_you_study || user?.student_class || '').toString().trim();
    const materialClass = (material.class_name || '').toString().trim();
    
    // Only show if class levels match exactly
    let matchesClassLevel = false;
    if (!studentClass || !materialClass) {
      matchesClassLevel = true; // If no class info, show all
    } else {
      // Extract numeric part for comparison
      const studentClassNum = studentClass.replace(/\D/g, '');
      const materialClassNum = materialClass.replace(/\D/g, '');
      
      // Match if numeric parts are the same
      matchesClassLevel = studentClassNum === materialClassNum;
      
      // Also check if one contains the other (for cases like "Class 10" vs "10")
      if (!matchesClassLevel) {
        matchesClassLevel = studentClass.includes(materialClassNum) || 
                           materialClass.includes(studentClassNum) ||
                           studentClassNum.includes(materialClassNum) ||
                           materialClassNum.includes(studentClassNum);
      }
    }
    
    return matchesSearch && matchesSubject && matchesClassLevel;
  });

  const filteredSchedules = (Array.isArray(schedules) ? schedules : []).filter(schedule => {
    // Check if student is enrolled in this subject
    const enrollmentsArray = Array.isArray(enrollments) ? enrollments : [];
    const isEnrolled = enrollmentsArray.some(enrollment => {
      // Check both direct subject match and subjects_info match
      return enrollment.subject === schedule.subject || 
             enrollment.subject_name === schedule.subject ||
             (Array.isArray(schedule.subjects_info) && schedule.subjects_info.some(s => 
               enrollment.subject === s.name || enrollment.subject_name === s.name
             ));
    });
    
    if (!isEnrolled) return false; // Only show schedules for enrolled subjects
    
    const matchesSearch = (schedule.class_name || schedule.name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
                         (schedule.subject || '').toLowerCase().includes(searchTerm.toLowerCase());
    const matchesSubject = !selectedSubject || schedule.subject === selectedSubject ||
      (Array.isArray(schedule.subjects_info) && schedule.subjects_info.some(s => s.name === selectedSubject));
    
    // STRICT CLASS LEVEL FILTERING: Only show classes that EXACTLY match student's class level
    const studentClass = (user?.class_you_study || user?.student_class || '').toString().trim();
    const scheduleClass = (schedule.class_name || '').toString().trim();
    
    // Only show if class levels match exactly (e.g., "10" matches "10", "Class 10" matches "Class 10")
    let matchesLevel = false;
    if (!studentClass || !scheduleClass) {
      matchesLevel = true; // If no class info, show all
    } else {
      // Extract numeric part for comparison
      const studentClassNum = studentClass.replace(/\D/g, '');
      const scheduleClassNum = scheduleClass.replace(/\D/g, '');
      
      // Match if numeric parts are the same
      matchesLevel = studentClassNum === scheduleClassNum;
      
      // Also check if one contains the other (for cases like "Class 10" vs "10")
      if (!matchesLevel) {
        matchesLevel = studentClass.includes(scheduleClassNum) || 
                      scheduleClass.includes(studentClassNum) ||
                      studentClassNum.includes(scheduleClassNum) ||
                      scheduleClassNum.includes(studentClassNum);
      }
    }
    
    return matchesSearch && matchesSubject && matchesLevel;
  });

  // Get unique subjects for filter - only enrolled subjects
  const enrolledSubjects = Array.isArray(enrollments) ? 
    enrollments.map(e => e.subject || e.subject_name).filter(Boolean) : [];
  
  const availableSubjects = [...new Set([
    ...(Array.isArray(materials) ? materials : []).map(m => m.subject), 
    ...(Array.isArray(schedules) ? schedules : []).map(s => s.subject)
  ].filter(Boolean))].filter(subject => enrolledSubjects.includes(subject));

  // Dashboard statistics - only for enrolled subjects
  const stats = {
    totalClasses: filteredSchedules.length,
    totalMaterials: filteredMaterials.length,
    upcomingClasses: filteredSchedules.filter(s => {
      if (!s.date) return false;
      const classDate = new Date(s.date);
      const today = new Date();
      return classDate >= today;
    }).length,
    enrolledSubjects: Array.isArray(enrollments) ? enrollments.length : 0
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50">
      {/* Professional Header */}
      <div className="bg-white shadow-sm border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-6 py-6">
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
              <div>
                <h1 className="text-3xl font-bold text-gray-900 mb-1">
                  Student Dashboard
                </h1>
                <p className="text-gray-600">
                  Welcome back, {user?.first_name || user?.last_name ? `${user.first_name} ${user.last_name}`.trim() : user?.username || 'Student'}!
                </p>
              </div>
            </div>
            <div className="flex items-center space-x-4">
              <button
                onClick={loadAll}
                className="inline-flex items-center px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 transition-colors"
              >
                <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
                Refresh
              </button>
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
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-6 py-8">
        {/* Message Display */}
        {message.text && (
          <div className={`mb-6 p-4 rounded-lg border-l-4 ${
            message.type === 'success' 
              ? 'bg-green-50 border-green-400 text-green-700' 
              : 'bg-red-50 border-red-400 text-red-700'
          }`}>
            <div className="flex">
              <div className="flex-shrink-0">
                {message.type === 'success' ? (
                  <svg className="h-5 w-5 text-green-400" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                  </svg>
                ) : (
                  <svg className="h-5 w-5 text-red-400" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                  </svg>
                )}
              </div>
              <div className="ml-3">
                <p className="text-sm font-medium">{message.text}</p>
              </div>
            </div>
          </div>
        )}

        {/* Student Class Info */}
        <div className="bg-gradient-to-r from-blue-500 to-purple-600 rounded-xl p-6 mb-8 text-white">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-bold mb-2">Class {user?.class_you_study || user?.student_class || 'Not Set'}</h2>
              <p className="text-blue-100">
                {(Array.isArray(enrollments) ? enrollments : []).length} Enrolled Subject{(Array.isArray(enrollments) ? enrollments : []).length !== 1 ? 's' : ''}
              </p>
            </div>
            <div className="text-right">
              <div className="text-3xl font-bold">{(Array.isArray(enrollments) ? enrollments : []).length}</div>
              <div className="text-blue-100 text-sm">Subjects</div>
            </div>
          </div>
        </div>

        {/* Available Subjects for Enrollment */}
        <div className="bg-white rounded-xl shadow-sm p-6 mb-8 border border-gray-100">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-xl font-semibold text-gray-900">Available Subjects</h2>
            <span className="text-sm text-gray-500">
              {subjects.filter(subject => !(Array.isArray(enrollments) ? enrollments : []).some(e => e.subject_name === subject.name)).length} available
            </span>
          </div>
          
          {subjects.filter(subject => !(Array.isArray(enrollments) ? enrollments : []).some(e => e.subject_name === subject.name)).length === 0 ? (
            <div className="text-center py-8">
              <div className="text-gray-400 text-6xl mb-4">📚</div>
              <p className="text-gray-500">No subjects available for enrollment</p>
              <p className="text-sm text-gray-400 mt-2">Contact your teacher to add subjects</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {subjects
                .filter(subject => !(Array.isArray(enrollments) ? enrollments : []).some(e => e.subject_name === subject.name))
                .map(subject => (
                  <div key={subject.id} className="border border-gray-200 rounded-lg p-4 hover:shadow-md transition-shadow">
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="font-semibold text-gray-900">{subject.name}</h3>
                      <span className="text-xs bg-blue-100 text-blue-800 px-2 py-1 rounded-full">
                        Class {user?.student_class || 'N/A'}
                      </span>
                    </div>
                    <p className="text-sm text-gray-600 mb-3">Available for enrollment</p>
                    <button
                      onClick={() => handleEnroll(subject.name)}
                      className="w-full bg-blue-600 text-white py-2 px-4 rounded-lg hover:bg-blue-700 transition-colors text-sm font-medium"
                    >
                      Enroll Now
                    </button>
                  </div>
                ))
              }
            </div>
          )}
        </div>

        {/* Enrolled Subjects */}
        {(Array.isArray(enrollments) ? enrollments : []).length > 0 && (
          <div className="bg-white rounded-xl shadow-sm p-6 mb-8 border border-gray-100">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-semibold text-gray-900">My Enrolled Subjects</h2>
              <span className="text-sm text-gray-500">{(Array.isArray(enrollments) ? enrollments : []).length} enrolled</span>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {(Array.isArray(enrollments) ? enrollments : []).map(enrollment => (
                <div key={enrollment.id} className="border border-gray-200 rounded-lg p-4 bg-green-50">
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="font-semibold text-gray-900">{enrollment.subject_name}</h3>
                    <span className="text-xs bg-green-100 text-green-800 px-2 py-1 rounded-full">
                      Enrolled
                    </span>
                  </div>
                  <p className="text-sm text-gray-600 mb-3">
                    Class: {enrollment.class_name || 'N/A'}
                  </p>
                  <button
                    onClick={() => unenrollFromSubject(enrollment.id)}
                    className="w-full bg-red-600 text-white py-2 px-4 rounded-lg hover:bg-red-700 transition-colors text-sm font-medium"
                  >
                    Unenroll
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Removed duplicate simple list of schedules to avoid duplication */}

        {/* Removed duplicate Study Materials card grid to avoid duplication */}

        {/* Statistics Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <div className="bg-white rounded-xl shadow-sm p-6 border border-gray-100">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center">
                  <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                </div>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-500">Total Classes</p>
                <p className="text-2xl font-semibold text-gray-900">{stats.totalClasses}</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-sm p-6 border border-gray-100">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <div className="w-8 h-8 bg-green-100 rounded-lg flex items-center justify-center">
                  <svg className="w-5 h-5 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                </div>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-500">Study Materials</p>
                <p className="text-2xl font-semibold text-gray-900">{stats.totalMaterials}</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-sm p-6 border border-gray-100">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <div className="w-8 h-8 bg-purple-100 rounded-lg flex items-center justify-center">
                  <svg className="w-5 h-5 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.746 0 3.332.477 4.5 1.253v13C19.832 18.477 18.246 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                  </svg>
                </div>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-500">Enrolled Subjects</p>
                <p className="text-2xl font-semibold text-gray-900">{stats.enrolledSubjects}</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-sm p-6 border border-gray-100">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <div className="w-8 h-8 bg-indigo-100 rounded-lg flex items-center justify-center">
                  <svg className="w-5 h-5 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                  </svg>
                </div>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-500">Upcoming</p>
                <p className="text-2xl font-semibold text-gray-900">{stats.upcomingClasses}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Removed duplicated "All Subjects" section to keep only one subjects block */}

        {/* Search and Filter Bar */}
        <div className="bg-white rounded-xl shadow-sm p-6 mb-8 border border-gray-100">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="flex-1">
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <svg className="h-5 w-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                </div>
                <input
                  type="text"
                  placeholder="Search classes, materials, or subjects..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="block w-full pl-10 pr-3 py-2 border border-gray-300 rounded-lg leading-5 bg-white placeholder-gray-500 focus:outline-none focus:placeholder-gray-400 focus:ring-1 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>
            </div>
            <div className="sm:w-48">
              <select
                value={selectedSubject}
                onChange={(e) => setSelectedSubject(e.target.value)}
                className="block w-full px-3 py-2 border border-gray-300 rounded-lg bg-white focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500"
              >
                <option value="">All Subjects</option>
                {availableSubjects.map(subject => (
                  <option key={subject} value={subject}>{subject}</option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Class Schedules Section - Full Width */}
        <div className="bg-white rounded-xl shadow-lg p-6 mb-8 border border-gray-100">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
                <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
              </div>
              <div>
                <h2 className="text-2xl font-bold text-gray-900">📅 Scheduled Classes</h2>
                <p className="text-sm text-gray-500">
                  {filteredSchedules.length} classes found • Only showing Class {user?.class_you_study || user?.student_class || 'your'} classes for your enrolled subjects
                </p>
              </div>
            </div>
            <div className="w-6 h-6">
              {schedulesLoading && (
                <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600"></div>
              )}
            </div>
          </div>
          
          {filteredSchedules.length === 0 ? (
            <div className="text-center py-12 text-gray-500">
              <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
              </div>
              <p className="text-lg font-medium mb-2">No class schedules found</p>
              <p className="text-sm">Try adjusting your search or filter criteria</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Class</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Subject</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Date</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Time</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {filteredSchedules.map(schedule => (
                    <tr key={schedule.id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm font-medium text-gray-900">
                          {schedule.class_name || schedule.name}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex flex-wrap gap-1">
                          {Array.isArray(schedule.subjects_info) && schedule.subjects_info.length > 0 ? (
                            schedule.subjects_info.map((subject, index) => (
                              <span key={index} className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                                {subject.name}
                              </span>
                            ))
                          ) : (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                              {schedule.subject}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        {schedule.date_display || (schedule.date ? new Date(schedule.date).toLocaleDateString() : '—')}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        <div className="flex items-center space-x-2">
                          {schedule.time_display ? (
                            <span className="text-gray-600 font-medium">{schedule.time_display}</span>
                          ) : (
                            <>
                              <span className="text-green-600 font-medium">{formatTime(schedule.start_time)}</span>
                              <span className="text-gray-400">-</span>
                              <span className="text-red-600 font-medium">{formatTime(schedule.end_time)}</span>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Study Materials Section - Full Width */}
        <div className="bg-white rounded-xl shadow-lg p-6 mb-8 border border-gray-100">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 bg-green-100 rounded-lg flex items-center justify-center">
                <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
              </div>
              <div>
                <h2 className="text-2xl font-bold text-gray-900">📚 Study Materials</h2>
                <p className="text-sm text-gray-500">{filteredMaterials.length} materials found • Download materials for your enrolled subjects in your grade level</p>
              </div>
            </div>
            <div className="w-6 h-6">
              {materialsLoading && (
                <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-green-600"></div>
              )}
            </div>
          </div>
          
          {filteredMaterials.length === 0 ? (
            <div className="text-center py-12 text-gray-500">
              <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
              </div>
              <p className="text-lg font-medium mb-2">No study materials found</p>
              <p className="text-sm">Try adjusting your search or filter criteria</p>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Group materials by subject */}
              {(() => {
                const groupedMaterials = filteredMaterials.reduce((acc, material) => {
                  const subject = material.subject || 'Other';
                  if (!acc[subject]) {
                    acc[subject] = [];
                  }
                  acc[subject].push(material);
                  return acc;
                }, {});

                return Object.entries(groupedMaterials).map(([subject, materials]) => (
                  <div key={subject} className="space-y-3">
                    <div className="flex items-center space-x-2 mb-3">
                      <h3 className="text-lg font-semibold text-gray-900">{subject}</h3>
                      <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800">
                        {materials.length} materials
                      </span>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {materials.map(material => (
                        <div key={material.id} className="group flex items-center justify-between p-4 bg-gray-50 rounded-xl hover:bg-gray-100 transition-all duration-200 border border-gray-100 hover:border-gray-200 hover:shadow-sm">
                          <div className="flex items-center space-x-4 flex-1 min-w-0">
                            <div className="flex-shrink-0">
                              <div className="w-12 h-12 bg-white rounded-lg flex items-center justify-center shadow-sm group-hover:shadow-md transition-shadow">
                                <span className="text-2xl">{getFileIcon(material.file)}</span>
                              </div>
                            </div>
                            <div className="flex-1 min-w-0">
                              <h4 className="text-sm font-medium text-gray-900 truncate group-hover:text-blue-600 transition-colors">
                                {material.title}
                              </h4>
                              <div className="flex items-center space-x-2 mt-1">
                                <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-800">
                                  {material.class_name}
                                </span>
                              </div>
                            </div>
                          </div>
                          <button
                            onClick={() => downloadMaterial(material.id, material.file_name || material.title)}
                            className="inline-flex items-center px-3 py-2 border border-transparent text-sm font-medium rounded-lg text-white bg-green-600 hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500 transition-all duration-200 shadow-sm hover:shadow-md ml-2"
                          >
                            <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                            </svg>
                            Download
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                ));
              })()}
            </div>
          )}
        </div>

        {/* Additional Features Section */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Apply for Leave Section */}
        <div className="bg-white rounded-xl shadow-lg p-6 border border-gray-100">
          <div className="flex items-center space-x-3 mb-6">
            <div className="w-10 h-10 bg-orange-100 rounded-lg flex items-center justify-center">
              <svg className="w-6 h-6 text-orange-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <div>
              <h2 className="text-xl font-semibold text-gray-900">Apply for Leave</h2>
              <p className="text-sm text-gray-500">Request time off from classes</p>
            </div>
          </div>
          
          <form onSubmit={submitLeave} className="space-y-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Leave Type <span className="text-red-500">*</span>
              </label>
              <div className="grid grid-cols-2 gap-4">
                <label className={`relative flex items-center p-4 border rounded-lg cursor-pointer transition-colors ${
                  leaveForm.leave_type === 'full_day' 
                    ? 'border-orange-500 bg-orange-50' 
                    : 'border-gray-300 hover:border-gray-400'
                }`}>
                  <input
                    type="radio"
                    name="leave_type"
                    value="full_day"
                    checked={leaveForm.leave_type === 'full_day'}
                    onChange={(e) => setLeaveForm({...leaveForm, leave_type: e.target.value, class_session: ''})}
                    className="sr-only"
                  />
                  <div className="flex items-center">
                    <div className={`w-4 h-4 rounded-full border-2 mr-3 ${
                      leaveForm.leave_type === 'full_day' 
                        ? 'border-orange-500 bg-orange-500' 
                        : 'border-gray-300'
                    }`}>
                      {leaveForm.leave_type === 'full_day' && (
                        <div className="w-2 h-2 bg-white rounded-full m-0.5"></div>
                      )}
                    </div>
                    <div>
                      <div className="font-medium text-gray-900">Full Day Leave</div>
                      <div className="text-sm text-gray-500">Missing entire day</div>
                    </div>
                  </div>
                </label>
                
                <label className={`relative flex items-center p-4 border rounded-lg cursor-pointer transition-colors ${
                  leaveForm.leave_type === 'subject_hour' 
                    ? 'border-orange-500 bg-orange-50' 
                    : 'border-gray-300 hover:border-gray-400'
                }`}>
                  <input
                    type="radio"
                    name="leave_type"
                    value="subject_hour"
                    checked={leaveForm.leave_type === 'subject_hour'}
                    onChange={(e) => setLeaveForm({...leaveForm, leave_type: e.target.value, end_date: ''})}
                    className="sr-only"
                  />
                  <div className="flex items-center">
                    <div className={`w-4 h-4 rounded-full border-2 mr-3 ${
                      leaveForm.leave_type === 'subject_hour' 
                        ? 'border-orange-500 bg-orange-500' 
                        : 'border-gray-300'
                    }`}>
                      {leaveForm.leave_type === 'subject_hour' && (
                        <div className="w-2 h-2 bg-white rounded-full m-0.5"></div>
                      )}
                    </div>
                    <div>
                      <div className="font-medium text-gray-900">Subject Hour Leave</div>
                      <div className="text-sm text-gray-500">Missing specific class</div>
                    </div>
                  </div>
                </label>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Date <span className="text-red-500">*</span>
              </label>
              <input
                type="date"
                name="date"
                min={new Date().toISOString().split('T')[0]}
                value={leaveForm.date}
                onChange={(e) => setLeaveForm({...leaveForm, date: e.target.value})}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-orange-500 transition-colors"
                required
              />
            </div>

            {/* Removed end_date field for full day leave as it's not needed */}

            {leaveForm.leave_type === 'subject_hour' && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Select Class Session <span className="text-red-500">*</span>
                </label>
                <select
                  name="class_session"
                  value={leaveForm.class_session}
                  onChange={(e) => setLeaveForm({...leaveForm, class_session: e.target.value})}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-orange-500 transition-colors"
                  required
                >
                  <option value="">Select a class session...</option>
                  {availableClasses
                    .filter(cls => {
                      // STRICT CLASS LEVEL FILTERING: Only show classes that EXACTLY match student's class level
                      const studentClass = (user?.class_you_study || user?.student_class || '').toString().trim();
                      const classLevel = (cls.class_name || '').toString().trim();
                      
                      // Only show if class levels match exactly
                      if (!studentClass || !classLevel) {
                        return true; // If no class info, show all
                      }
                      
                      // Extract numeric part for comparison
                      const studentClassNum = studentClass.replace(/\D/g, '');
                      const classLevelNum = classLevel.replace(/\D/g, '');
                      
                      // Match if numeric parts are the same
                      let matches = studentClassNum === classLevelNum;
                      
                      // Also check if one contains the other (for cases like "Class 10" vs "10")
                      if (!matches) {
                        matches = studentClass.includes(classLevelNum) || 
                                 classLevel.includes(studentClassNum) ||
                                 studentClassNum.includes(classLevelNum) ||
                                 classLevelNum.includes(studentClassNum);
                      }
                      
                      return matches;
                    })
                    .map(cls => (
                      <option key={cls.id} value={cls.id}>
                        {cls.subject} - Class {cls.class_name} - {cls.start_time} to {cls.end_time} - {cls.tutor.first_name || cls.tutor.username}
                      </option>
                    ))
                  }
                </select>
                {availableClasses.filter(cls => {
                  // Use the same strict filtering logic
                  const studentClass = (user?.class_you_study || user?.student_class || '').toString().trim();
                  const classLevel = (cls.class_name || '').toString().trim();
                  
                  if (!studentClass || !classLevel) {
                    return true;
                  }
                  
                  const studentClassNum = studentClass.replace(/\D/g, '');
                  const classLevelNum = classLevel.replace(/\D/g, '');
                  
                  let matches = studentClassNum === classLevelNum;
                  
                  if (!matches) {
                    matches = studentClass.includes(classLevelNum) || 
                             classLevel.includes(studentClassNum) ||
                             studentClassNum.includes(classLevelNum) ||
                             classLevelNum.includes(studentClassNum);
                  }
                  
                  return matches;
                }).length === 0 && (
                  <p className="mt-2 text-sm text-gray-500">No classes available for your class level</p>
                )}
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Reason for Leave <span className="text-red-500">*</span>
              </label>
              <textarea
                name="reason"
                placeholder="Please provide a detailed reason for your leave request..."
                value={leaveForm.reason}
                onChange={(e) => setLeaveForm({...leaveForm, reason: e.target.value})}
                rows={4}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-orange-500 transition-colors resize-none"
                required
              />
            </div>
            <button
              type="submit"
              disabled={loading || !leaveForm.date || !leaveForm.reason || 
                (leaveForm.leave_type === 'subject_hour' && !leaveForm.class_session)}
              className="w-full flex justify-center items-center py-3 px-6 border border-transparent rounded-lg shadow-sm text-sm font-medium text-white bg-orange-600 hover:bg-orange-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-orange-500 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200"
            >
              {loading ? (
                <>
                  <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-3"></div>
                  Submitting Request...
                </>
              ) : (
                <>
                  <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                  </svg>
                  Submit Leave Request
                </>
              )}
            </button>
          </form>
        </div>

        {/* Text Summarization Section */}
        <div className="bg-white rounded-xl shadow-lg p-6 border border-gray-100">
          <div className="flex items-center space-x-3 mb-6">
            <div className="w-10 h-10 bg-purple-100 rounded-lg flex items-center justify-center">
              <svg className="w-6 h-6 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            </div>
            <div>
              <h2 className="text-xl font-semibold text-gray-900">📝 AI Text Summarizer</h2>
              <p className="text-sm text-gray-500">Paste your text and get an instant AI-powered summary using Hugging Face</p>
            </div>
          </div>
          
          <form onSubmit={submitSummary} className="space-y-6">
            {/* Text Input */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Paste Your Text Here <span className="text-red-500">*</span>
              </label>
              <textarea
                name="text"
                placeholder="Paste the text you want to summarize here... (minimum 50 characters)"
                value={summaryForm.text}
                onChange={(e) => setSummaryForm({...summaryForm, text: e.target.value})}
                rows={8}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 transition-colors resize-none font-mono text-sm"
                required
              />
              <div className="mt-2 flex justify-between items-center">
                <div className="text-sm text-gray-500 flex items-center space-x-1">
                  <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1 a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
                  </svg>
                  <span>Powered by Hugging Face AI</span>
                </div>
                <div className="text-sm text-gray-600">
                  {summaryForm.text.length} characters
                </div>
              </div>
            </div>
            
            <button
              type="submit"
              disabled={summaryLoading || summaryForm.text.trim().length < 50}
              className="w-full flex justify-center items-center py-3 px-6 border border-transparent rounded-lg shadow-sm text-sm font-medium text-white bg-purple-600 hover:bg-purple-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-purple-500 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200"
            >
              {summaryLoading ? (
                <>
                  <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-3"></div>
                  Generating Summary...
                </>
              ) : (
                <>
                  <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                  </svg>
                  Summarize Text with AI
                </>
              )}
            </button>
          </form>
          
          {/* Summary Result Display */}
          {summaryResult && (
            <div className="mt-8 pt-6 border-t border-gray-200">
              <div className="flex items-center space-x-3 mb-4">
                <div className="w-8 h-8 bg-green-100 rounded-lg flex items-center justify-center">
                  <svg className="w-5 h-5 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-gray-900">✨ Summary Generated</h3>
                  <p className="text-sm text-gray-500">
                    AI-powered summary using Hugging Face
                  </p>
                </div>
              </div>
              
              <div className="bg-gradient-to-r from-purple-50 to-pink-50 rounded-xl p-6 border border-purple-200">
                <div className="flex items-start space-x-3">
                  <div className="flex-shrink-0 w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center">
                    <span className="text-sm font-medium text-blue-600">🤖</span>
                  </div>
                  <div className="flex-1">
                    <h4 className="text-lg font-semibold text-gray-900 mb-3">📝 AI-Generated Summary</h4>
                    <div className="bg-white rounded-lg p-4 border border-gray-200">
                      <p className="text-sm text-gray-700 leading-relaxed">{summaryResult.summary}</p>
                    </div>
                  </div>
                </div>
                
                <div className="mt-4 pt-4 border-t border-purple-200">
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-4 text-xs text-gray-600">
                    <div>
                      <span className="font-medium">Original Length:</span> 
                      <br />
                      {summaryResult.wordCount.original} characters
                    </div>
                    <div>
                      <span className="font-medium">Summary Length:</span> 
                      <br />
                      {summaryResult.wordCount.summary} characters
                    </div>
                    <div>
                      <span className="font-medium">Reduction:</span> 
                      <br />
                      {Math.round((1 - summaryResult.wordCount.summary / summaryResult.wordCount.original) * 100)}%
                    </div>
                  </div>
                  
                  <div className="mt-3 flex items-center justify-center">
                    <div className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-purple-100 text-purple-800">
                      <div className="w-2 h-2 rounded-full mr-2 bg-purple-600 animate-pulse"></div>
                      Powered by Hugging Face AI
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
        </div>
      </div>
    </div>
  );
};

export default StudentDashboard;

import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import './TeacherFunctions.css';

const AttendanceManagement = () => {
  const navigate = useNavigate();
  const [classes, setClasses] = useState([]);
  const [selectedClass, setSelectedClass] = useState('');
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(false);
  const [classInfo, setClassInfo] = useState(null);

  useEffect(() => {
    loadClasses();
  }, []);

  const loadClasses = async () => {
    try {
      const response = await api.get('/tutor/classes/');
      const classArray = Array.isArray(response.data) ? response.data : [];
      setClasses(classArray);
      console.log('Classes loaded:', classArray.length);
    } catch (error) {
      console.error('Error loading classes:', error);
      setClasses([]);
    }
  };

  const loadStudents = async (classId, date) => {
    try {
      const response = await api.get(`/tutor/classes/${classId}/students/`);
      const data = response.data;
      setStudents(data.students || []);
      setClassInfo(data.class || {});
      console.log('Students loaded for class:', classId, data.students?.length || 0);
    } catch (error) {
      console.error('Error loading students:', error);
      setStudents([]);
      setClassInfo(null);
    }
  };

  const handleClassChange = (classId) => {
    setSelectedClass(classId);
    if (classId) {
      loadStudents(classId, selectedDate);
    }
  };

  const handleDateChange = (date) => {
    setSelectedDate(date);
    if (selectedClass) {
      loadStudents(selectedClass, date);
    }
  };

  const markAttendance = async (attendanceData) => {
    try {
      setLoading(true);
      const response = await api.post('/tutor/classes/attendance/', attendanceData);
      console.log('Attendance marked successfully:', response.data);
      alert('Attendance marked successfully!');
      
      // Reload students and attendance records
      loadStudents(selectedClass, selectedDate);
    } catch (error) {
      console.error('Error marking attendance:', error);
      alert('Error marking attendance. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleBulkAttendance = async () => {
    const attendance_records = students.map(student => ({
      student_id: student.id,
      is_present: student.attendance_status
    }));

    const attendanceData = {
      class_id: selectedClass,
      date: selectedDate,
      attendance_records: attendance_records
    };

    await markAttendance(attendanceData);
  };

  const updateStudentAttendance = (studentId, isPresent) => {
    setStudents(prevStudents => 
      prevStudents.map(student => 
        student.id === studentId 
          ? { ...student, attendance_status: isPresent, attendance_marked: true }
          : student
      )
    );
  };

  const getAttendanceStatus = (studentId) => {
    const student = students.find(s => s.id === studentId);
    return student ? student.attendance_status : null;
  };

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
        <h1>📊 Attendance Management</h1>
        <span className="muted">Welcome {user?.first_name || user?.last_name ? `${user.first_name} ${user.last_name}`.trim() : user?.username || 'Teacher'}</span>
        <p>Step 1: Select your class → Step 2: Choose date → Step 3: Mark student attendance</p>
      </div>

      <div className="attendance-container">
        <div className="attendance-controls">
          <div className="control-group">
            <label htmlFor="class-select">Step 1: Select Your Class</label>
            <select
              id="class-select"
              value={selectedClass}
              onChange={(e) => handleClassChange(e.target.value)}
              className="control-input"
            >
              <option value="">Choose one of your scheduled classes...</option>
              {classes.map((cls) => (
                <option key={cls.id} value={cls.id}>
                  {cls.name} - {cls.subject} (Class {cls.class_name})
                </option>
              ))}
            </select>
            {classes.length === 0 && (
              <p className="help-text">No classes scheduled yet. Create classes first.</p>
            )}
          </div>

          <div className="control-group">
            <label htmlFor="date-select">Step 2: Select Date</label>
            <input
              id="date-select"
              type="date"
              value={selectedDate}
              onChange={(e) => handleDateChange(e.target.value)}
              className="control-input"
              min={new Date().toISOString().split('T')[0]}
              disabled={!selectedClass}
            />
            {!selectedClass && (
              <p className="help-text">Please select a class first</p>
            )}
          </div>
        </div>

        {classInfo && (
          <div className="class-info-card">
            <h3>Class Information</h3>
            <div className="class-details">
              <p><strong>Class:</strong> {classInfo.name}</p>
              <p><strong>Subject:</strong> {classInfo.subject}</p>
              <p><strong>Date:</strong> {classInfo.date}</p>
              <p><strong>Time:</strong> {classInfo.start_time} - {classInfo.end_time}</p>
            </div>
          </div>
        )}

        {selectedClass && students.length > 0 && (
          <div className="attendance-list">
            <div className="attendance-header">
              <h3>Step 3: Mark Attendance for {selectedDate}</h3>
              <p className="step-description">Students enrolled in this class:</p>
              <div className="attendance-summary">
                <span>Total Enrolled: {students.length}</span>
                <span>Present: {students.filter(s => s.attendance_status === true).length}</span>
                <span>Absent: {students.filter(s => s.attendance_status === false).length}</span>
                <span>Not Marked: {students.filter(s => s.attendance_status === null).length}</span>
              </div>
              <button
                className="bulk-save-btn"
                onClick={handleBulkAttendance}
                disabled={loading}
              >
                {loading ? 'Saving...' : 'Save All Attendance'}
              </button>
            </div>
            
            <div className="students-grid">
              {students.map((student) => {
                const attendanceStatus = getAttendanceStatus(student.id);
                return (
                  <div key={student.id} className="student-attendance-card">
                    <div className="student-info">
                      <h4>{student.full_name}</h4>
                      <p className="student-details">
                        {student.student_class && `Class: ${student.student_class}`}
                        {student.email && ` | Email: ${student.email}`}
                      </p>
                    </div>
                    <div className="attendance-actions">
                      <button
                        className={`attendance-btn present ${attendanceStatus === true ? 'active' : ''}`}
                        onClick={() => updateStudentAttendance(student.id, true)}
                        disabled={loading}
                        title="Mark as Present"
                      >
                        ✓ Present
                      </button>
                      <button
                        className={`attendance-btn absent ${attendanceStatus === false ? 'active' : ''}`}
                        onClick={() => updateStudentAttendance(student.id, false)}
                        disabled={loading}
                        title="Mark as Absent"
                      >
                        ✗ Absent
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {selectedClass && students.length === 0 && (
          <div className="no-data">
            <h3>No Students Enrolled</h3>
            <p>This class has no enrolled students yet. Students need to enroll in subjects first.</p>
          </div>
        )}

        {!selectedClass && (
          <div className="no-data">
            <h3>Ready to Mark Attendance?</h3>
            <p>Follow the steps above: Select your class → Choose date → Mark attendance for enrolled students</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default AttendanceManagement;

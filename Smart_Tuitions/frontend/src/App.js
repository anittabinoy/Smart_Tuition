import React from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import Homepage from './pages/Homepage';
import Register from './pages/Register';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import StudentDashboard from './pages/StudentDashboard';
import ParentDashboard from './pages/ParentDashboard';
import TeacherFunctions from './pages/TeacherFunctions';
import ClassManagement from './pages/ClassManagement';
import MaterialManagement from './pages/MaterialManagement';
import AttendanceManagement from './pages/AttendanceManagement';
import LeaveManagement from './pages/LeaveManagement';
import ProtectedRoute from './components/ProtectedRoute';
import './App.css';

function App() {
  return (
    <Router>
      <div className="App">
        <Routes>
          <Route path="/" element={<Homepage />} />
          <Route path="/register" element={<Register />} />
          <Route path="/login" element={<Login />} />
          <Route path="/dashboard" element={
            <ProtectedRoute>
              <Dashboard />
            </ProtectedRoute>
          } />
          <Route path="/student-dashboard" element={
            <ProtectedRoute role="student">
              <StudentDashboard />
            </ProtectedRoute>
          } />
          <Route path="/parent-dashboard" element={
            <ProtectedRoute role="parent">
              <ParentDashboard />
            </ProtectedRoute>
          } />
          <Route path="/teacher-functions" element={
            <ProtectedRoute role="tutor">
              <TeacherFunctions />
            </ProtectedRoute>
          } />
          <Route path="/class-management" element={
            <ProtectedRoute role="tutor">
              <ClassManagement />
            </ProtectedRoute>
          } />
          <Route path="/material-management" element={
            <ProtectedRoute role="tutor">
              <MaterialManagement />
            </ProtectedRoute>
          } />
          <Route path="/attendance-management" element={
            <ProtectedRoute role="tutor">
              <AttendanceManagement />
            </ProtectedRoute>
          } />
          <Route path="/leave-management" element={
            <ProtectedRoute role="tutor">
              <LeaveManagement />
            </ProtectedRoute>
          } />
        </Routes>
      </div>
    </Router>
  );
}

export default App;

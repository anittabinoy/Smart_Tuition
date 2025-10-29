import React, { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { authAPI } from '../services/api';

const ProtectedRoute = ({ children, role }) => {
  const [isAuthenticated, setIsAuthenticated] = useState(null);
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const checkAuthentication = async () => {
      try {
        // First check localStorage
        const userJson = localStorage.getItem('user');
        if (!userJson) {
          console.log('❌ No user data in localStorage');
          setIsAuthenticated(false);
          setIsLoading(false);
          return;
        }

        const localUser = JSON.parse(userJson);
        console.log('👤 Found user in localStorage:', localUser);

        // Set user from localStorage immediately
        setUser(localUser);
        setIsAuthenticated(true);
        setIsLoading(false);

        // Try to verify with server in background (non-blocking)
        try {
          const response = await authAPI.checkAuth();
          if (response.data.authenticated) {
            console.log('✅ Server authentication successful');
            // Update with fresh server data
            setUser(response.data.user);
            localStorage.setItem('user', JSON.stringify(response.data.user));
          } else {
            console.log('⚠️ Server says not authenticated, but keeping localStorage data');
          }
        } catch (serverError) {
          console.log('⚠️ Server check failed, continuing with localStorage data:', serverError.message);
          // Continue with localStorage data - don't fail authentication
        }
      } catch (error) {
        console.error('❌ Auth check failed:', error);
        setIsAuthenticated(false);
        localStorage.removeItem('user');
        setIsLoading(false);
      }
    };

    checkAuthentication();
  }, []);

  // Show loading spinner while checking authentication
  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  // Redirect to login if not authenticated
  if (!isAuthenticated) {
    console.log('❌ Not authenticated, redirecting to login');
    return <Navigate to="/login" replace />;
  }

  // Check role if specified
  if (role && user?.role !== role) {
    console.log(`❌ Role mismatch. Required: ${role}, User role: ${user?.role}`);
    // If role doesn't match, send to their own dashboard
    if (user.role === 'student') return <Navigate to="/student-dashboard" replace />;
    if (user.role === 'tutor') return <Navigate to="/teacher-functions" replace />;
    if (user.role === 'parent') return <Navigate to="/parent-dashboard" replace />;
    return <Navigate to="/dashboard" replace />;
  }

  console.log('✅ Authentication successful, rendering protected content for role:', user?.role);
  return children;
};

export default ProtectedRoute;



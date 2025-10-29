import React from 'react';
import { Link } from 'react-router-dom';
import './Homepage.css';

const Homepage = () => {
  return (
    <div className="homepage">
      <header className="homepage-header">
        <nav className="navbar">
          <div className="nav-brand">
            <h1>Smart Tuition Connect</h1>
            <p>AI-Powered Offline Tuition Management System</p>
          </div>
          <div className="nav-links">
            <Link to="/login" className="nav-link">Login</Link>
            <Link to="/register" className="nav-link">Register</Link>
          </div>
        </nav>
      </header>

      <main className="homepage-main">
        <section className="hero-section">
          <div className="hero-content">
            <h2>Welcome to Smart Tuition Connect</h2>
            <p className="hero-description">
              Revolutionize your tuition management with our AI-powered platform. 
              Seamlessly connect students, tutors, and parents in one comprehensive system.
            </p>
            <div className="hero-buttons">
              <Link to="/register" className="btn btn-primary">Get Started</Link>
              <Link to="/login" className="btn btn-secondary">Sign In</Link>
            </div>
          </div>
        </section>

        <section className="features-section">
          <div className="container">
            <h3>Key Features</h3>
            <div className="features-grid">
              <div className="feature-card">
                <div className="feature-icon">🎓</div>
                <h4>Role-Based Access</h4>
                <p>Students, Tutors, and Parents each have tailored access to relevant features and information.</p>
              </div>
              <div className="feature-card">
                <div className="feature-icon">🤖</div>
                <h4>AI Doubt Resolution</h4>
                <p>Get instant, intelligent answers to your academic questions using advanced AI technology.</p>
              </div>
              <div className="feature-card">
                <div className="feature-icon">📅</div>
                <h4>Class Management</h4>
                <p>Efficiently schedule classes, mark attendance, and manage student enrollments.</p>
              </div>
              <div className="feature-card">
                <div className="feature-icon">📱</div>
                <h4>Real-time Notifications</h4>
                <p>Stay updated with instant notifications for attendance, leave requests, and important updates.</p>
              </div>
              <div className="feature-card">
                <div className="feature-icon">📊</div>
                <h4>Progress Tracking</h4>
                <p>Monitor student progress, attendance patterns, and academic performance.</p>
              </div>
              <div className="feature-card">
                <div className="feature-icon">🔒</div>
                <h4>Secure & Private</h4>
                <p>Your data is protected with enterprise-grade security and privacy measures.</p>
              </div>
            </div>
          </div>
        </section>

        <section className="cta-section">
          <div className="container">
            <h3>Ready to Transform Your Tuition Management?</h3>
            <p>Join thousands of educators and students who trust Smart Tuition Connect</p>
            <Link to="/register" className="btn btn-primary btn-large">Start Your Journey Today</Link>
          </div>
        </section>
      </main>

      <footer className="homepage-footer">
        <div className="container">
          <p>&copy; 2024 Smart Tuition Connect. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
};

export default Homepage;

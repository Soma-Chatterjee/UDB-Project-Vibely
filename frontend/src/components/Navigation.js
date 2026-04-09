import React, { useState, useEffect } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { FiHome, FiSearch, FiPlus, FiBell, FiMessageCircle, FiUser, FiLogOut, FiMoon, FiSun } from 'react-icons/fi';
import '../styles/Navigation.css';

const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';

function Navigation({ onLogout, user, theme, onToggleTheme, expanded, onExpand, onCollapse }) {
  const [unreadCount, setUnreadCount] = useState(0);
  const [notificationCount, setNotificationCount] = useState(0);
  const token = localStorage.getItem('token');

  useEffect(() => {
    const headers = token ? { 'Authorization': `Bearer ${token}` } : {};
    
    // Fetch real unread messages
    const fetchUnreadCount = async () => {
      try {
        const response = await fetch(`${API_URL}/messages/unread-count`, { headers });
        const data = await response.json();
        setUnreadCount(data.unreadCount || 0);
      } catch (error) {
        console.error('Error fetching unread count:', error);
      }
    };

    // Fetch real notifications
    const fetchNotificationCount = async () => {
      try {
        const response = await fetch(`${API_URL}/notifications/unread-count`, { headers });
        const data = await response.json();
        setNotificationCount(data.unreadCount || 0);
      } catch (error) {
        console.error('Error fetching notification count:', error);
      }
    };

    fetchUnreadCount();
    fetchNotificationCount();

    // Poll for updates every 3 seconds
    const interval = setInterval(() => {
      fetchUnreadCount();
      fetchNotificationCount();
    }, 3000);
    return () => clearInterval(interval);
  }, [token]);

  return (
    <nav
      className={`navigation-bar ${expanded ? 'expanded' : 'collapsed'}`}
      onMouseEnter={onExpand}
      onMouseLeave={onCollapse}
    >
      <div className="nav-container">
        <Link to="/" className="logo">
          <img src="/logo.png" alt="Vibely" className="logo-image" />
          <div className="logo-text">
            <h1>Vibely</h1>
            <span className="tagline">Find Your Circle, Share Your Vibe</span>
          </div>
        </Link>

        <div className="nav-links">
          <NavLink to="/" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} title="Home">
            <FiHome size={22} />
            <span className="nav-label">Home</span>
          </NavLink>

          <NavLink to="/explore" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} title="Explore">
            <FiSearch size={22} />
            <span className="nav-label">Explore</span>
          </NavLink>

          <NavLink to="/create" className={({ isActive }) => `nav-link nav-link-create ${isActive ? 'active' : ''}`} title="Create Post">
            <FiPlus size={22} />
            <span className="nav-label">Create</span>
          </NavLink>

          <NavLink to="/notifications" className={({ isActive }) => `nav-link nav-link-notifications ${isActive ? 'active' : ''}`} title="Notifications">
            <FiBell size={22} />
            {notificationCount > 0 && (
              <span className="notification-badge">{notificationCount}</span>
            )}
            <span className="nav-label">Notifications</span>
          </NavLink>

          <NavLink to="/messages" className={({ isActive }) => `nav-link nav-link-messages ${isActive ? 'active' : ''}`} title="Messages">
            <FiMessageCircle size={22} />
            {unreadCount > 0 && (
              <span className="message-badge">{unreadCount}</span>
            )}
            <span className="nav-label">Messages</span>
          </NavLink>

          <NavLink to={`/profile/${user?.username}`} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} title="Profile">
            <FiUser size={22} />
            <span className="nav-label">Profile</span>
          </NavLink>
        </div>

        <div className="nav-footer">
          <button className="theme-btn" onClick={onToggleTheme} title="Toggle theme" type="button">
            {theme === 'dark' ? <FiSun size={20} /> : <FiMoon size={20} />}
            <span className="nav-label">{theme === 'dark' ? 'Light' : 'Dark'}</span>
          </button>

          <button className="logout-btn" onClick={onLogout} title="Logout">
            <FiLogOut size={20} />
            <span className="nav-label">Logout</span>
          </button>
        </div>
      </div>
    </nav>
  );
}

export default Navigation;

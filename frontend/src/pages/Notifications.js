import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { FiUser, FiBell, FiHeart, FiMessageCircle, FiAtSign, FiCheck, FiX } from 'react-icons/fi';
import '../styles/Notifications.css';

const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';

function Notifications({ currentUser }) {
  const [activeTab, setActiveTab] = useState('all');
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const token = localStorage.getItem('token');
  const headers = token ? { 'Authorization': `Bearer ${token}` } : {};

  useEffect(() => {
    fetchNotifications();
    // Poll for new notifications every 1.5 seconds for live updates
    const interval = setInterval(fetchNotifications, 1500);
    return () => clearInterval(interval);
  }, []);

  const fetchNotifications = async () => {
    try {
      // Try to fetch real notifications from backend
      const response = await axios.get(`${API_URL}/notifications`, { headers });
      const data = Array.isArray(response.data) ? response.data : response.data.notifications || [];
      setNotifications(data);
      setLoading(false);
    } catch (error) {
      console.error('Error fetching notifications:', error);
      setNotifications([]);
      setLoading(false);
    }
  };

  const handleMarkAsRead = async (notificationId) => {
    try {
      await axios.post(`${API_URL}/notifications/${notificationId}/mark-as-read`, {}, { headers });
      setNotifications(notifications.map(n =>
        n._id === notificationId ? { ...n, read: true } : n
      ));
    } catch (error) {
      console.error('Error marking as read:', error);
    }
  };

  const handleAction = (notification) => {
    handleMarkAsRead(notification._id);
    // Navigate to action URL
    if (notification.actionUrl) {
      window.location.href = notification.actionUrl;
    }
  };

  const handleAcceptFollowRequest = (notificationId, userId) => {
    handleMarkAsRead(notificationId);
    // In a real app, this would call a backend endpoint
    console.log('Accept follow request from:', userId);
  };

  const handleRejectFollowRequest = (notificationId) => {
    // Remove notification
    setNotifications(notifications.filter(n => n._id !== notificationId));
  };

  const filteredNotifications = notifications.filter(n => {
    if (activeTab === 'all') return true;
    if (activeTab === 'unread') return !n.read;
    if (activeTab === 'follows') return n.type === 'follow' || n.type === 'follow_request';
    if (activeTab === 'likes') return n.type === 'like';
    if (activeTab === 'comments') return n.type === 'comment' || n.type === 'mention';
    return true;
  });

  const getNotificationIcon = (type) => {
    const iconMap = {
      follow: <FiUser size={18} />,
      follow_request: <FiCheck size={18} />,
      like: <FiHeart size={18} />,
      comment: <FiMessageCircle size={18} />,
      mention: <FiAtSign size={18} />
    };
    return iconMap[type] || <FiBell size={18} />;
  };

  if (loading) {
    return (
      <div className="notifications-container">
        <div className="notifications-loading">Loading notifications...</div>
      </div>
    );
  }

  return (
    <div className="notifications-container">
      <div className="notifications-header">
        <h1>Notifications</h1>
      </div>

      <div className="notifications-tabs">
        <button
          className={`tab ${activeTab === 'all' ? 'active' : ''}`}
          onClick={() => setActiveTab('all')}
        >
          All
        </button>
        <button
          className={`tab ${activeTab === 'unread' ? 'active' : ''}`}
          onClick={() => setActiveTab('unread')}
        >
          Unread
        </button>
        <button
          className={`tab ${activeTab === 'follows' ? 'active' : ''}`}
          onClick={() => setActiveTab('follows')}
        >
          Follows
        </button>
        <button
          className={`tab ${activeTab === 'likes' ? 'active' : ''}`}
          onClick={() => setActiveTab('likes')}
        >
          Likes
        </button>
        <button
          className={`tab ${activeTab === 'comments' ? 'active' : ''}`}
          onClick={() => setActiveTab('comments')}
        >
          Comments
        </button>
      </div>

      <div className="notifications-list">
        {filteredNotifications.length > 0 ? (
          filteredNotifications.map(notification => (
            <div
              key={notification._id}
              className={`notification-item ${!notification.read ? 'unread' : ''}`}
              onClick={() => handleAction(notification)}
            >
              <div className="notification-avatar">
                <img
                  src={notification.actor.profilePhoto}
                  alt={notification.actor.username}
                />
              </div>

              <div className="notification-content">
                <div className="notification-main">
                  <span className="notification-username">{notification.actor?.username}</span>
                  <span className="notification-text">{notification.message}</span>
                </div>
                <div className="notification-meta">
                  <span className="notification-time">
                    {notification.timestamp 
                      ? new Date(notification.timestamp).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
                      : 'now'
                    }
                  </span>
                  <span className="notification-icon">{getNotificationIcon(notification.type)}</span>
                </div>
              </div>

              {/* Follow Request Actions */}
              {notification.type === 'follow_request' && (
                <div className="notification-actions" onClick={(e) => e.stopPropagation()}>
                  <button
                    className="confirm-btn"
                    onClick={() => handleAcceptFollowRequest(notification._id, notification.actor._id)}
                  >
                    Confirm
                  </button>
                  <button
                    className="delete-btn"
                    onClick={() => handleRejectFollowRequest(notification._id)}
                  >
                    Delete
                  </button>
                </div>
              )}

              {!notification.read && (
                <div className="unread-indicator"></div>
              )}
            </div>
          ))
        ) : (
          <div className="empty-notifications">
            <p className="empty-icon"><FiBell size={48} /></p>
            <p className="empty-text">No notifications</p>
            <p className="empty-subtext">
              When someone interacts with your posts, you'll see it here.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

export default Notifications;

const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const { randomUUID } = require('crypto');

const SECRET_KEY = process.env.JWT_SECRET || 'your-secret-key';

// Middleware: Verify JWT
const authenticateToken = (req, res, next) => {
  const token = req.headers['authorization']?.split(' ')[1];
  if (!token) return res.status(401).json({ message: 'No token provided' });

  try {
    const decoded = jwt.verify(token, SECRET_KEY);
    req.userId = decoded.userId;
    next();
  } catch (error) {
    res.status(403).json({ message: 'Invalid or expired token' });
  }
};

// Mock notifications store (in production, use MongoDB collection)
const notificationStore = {};

// Helper function to create a notification
const createNotification = (userId, type, actor, message, actionUrl = null) => {
  if (!notificationStore[userId]) {
    notificationStore[userId] = [];
  }

  const notification = {
    _id: randomUUID(),
    type,
    actor,
    message,
    actionUrl,
    read: false,
    timestamp: new Date()
  };

  notificationStore[userId].unshift(notification);
  return notification;
};

// GET all notifications for user
router.get('/', authenticateToken, async (req, res) => {
  try {
    const userNotifications = notificationStore[req.userId] || [];
    res.json({
      success: true,
      notifications: userNotifications.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// GET unread notification count
router.get('/unread-count', authenticateToken, async (req, res) => {
  try {
    const userNotifications = notificationStore[req.userId] || [];
    const unreadCount = userNotifications.filter(n => !n.read).length;
    
    res.json({
      success: true,
      unreadCount
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// MARK notification as read
router.post('/:notificationId/mark-as-read', authenticateToken, async (req, res) => {
  try {
    const userNotifications = notificationStore[req.userId] || [];
    const notification = userNotifications.find(n => n._id === req.params.notificationId);
    
    if (!notification) {
      return res.status(404).json({ success: false, message: 'Notification not found' });
    }

    notification.read = true;
    res.json({ success: true, message: 'Notification marked as read' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// MARK all as read
router.post('/mark-all-as-read', authenticateToken, async (req, res) => {
  try {
    const userNotifications = notificationStore[req.userId] || [];
    userNotifications.forEach(n => n.read = true);
    
    res.json({ success: true, message: 'All notifications marked as read' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;
module.exports.createNotification = createNotification;

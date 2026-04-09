const express = require('express');
const router = express.Router();
const Conversation = require('../models/Conversation');
const Message = require('../models/Message');
const User = require('../models/User');
const jwt = require('jsonwebtoken');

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

// GET search users for chat
router.get('/search', authenticateToken, async (req, res) => {
  try {
    const { q } = req.query;
    if (!q || q.length < 2) {
      return res.status(400).json({ success: false, message: 'Search query too short' });
    }

    const users = await User.find({
      $or: [
        { username: { $regex: q, $options: 'i' } },
        { email: { $regex: q, $options: 'i' } }
      ],
      _id: { $ne: req.userId } // Don't include current user
    })
    .select('username email profilePhoto bio followers')
    .limit(10);

    // Check if current user follows each user
    const currentUser = await User.findById(req.userId).select('following');
    const usersWithFollowStatus = users.map(user => ({
      ...user.toObject(),
      isFollowing: currentUser.following.includes(user._id)
    }));

    res.json({ success: true, users: usersWithFollowStatus });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// GET conversations for current user
router.get('/conversations', authenticateToken, async (req, res) => {
  try {
    const conversations = await Conversation.find({
      participants: req.userId
    })
    .populate('participants', 'username profilePhoto')
    .populate('lastMessage')
    .sort({ lastMessageAt: -1 });

    // Get unread count for each conversation
    const conversationsWithUnread = await Promise.all(
      conversations.map(async (conv) => {
        const unreadCount = await Message.countDocuments({
          conversationId: conv._id,
          recipient: req.userId,
          isRead: false
        });

        // Get other participant
        const otherParticipant = conv.participants.find(p => p._id.toString() !== req.userId);

        return {
          _id: conv._id,
          otherParticipant,
          lastMessage: conv.lastMessage,
          lastMessageAt: conv.lastMessageAt,
          unreadCount
        };
      })
    );

    res.json({ success: true, conversations: conversationsWithUnread });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// GET messages for a conversation
router.get('/conversations/:conversationId/messages', authenticateToken, async (req, res) => {
  try {
    const { conversationId } = req.params;
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 50;
    const skip = (page - 1) * limit;

    const messages = await Message.find({ conversationId })
      .populate('sender', 'username profilePhoto')
      .populate('recipient', 'username profilePhoto')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean();

    const total = await Message.countDocuments({ conversationId });

    res.json({
      success: true,
      messages: messages.reverse(), // Reverse to show oldest first
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// POST send message
router.post('/conversations/:conversationId/messages', authenticateToken, async (req, res) => {
  try {
    const { conversationId } = req.params;
    const { content, recipientId, attachmentUrl, attachmentType, attachmentName } = req.body;

    if ((!content || !content.trim()) && !attachmentUrl) {
      return res.status(400).json({ success: false, message: 'Message cannot be empty' });
    }

    // Verify conversation exists and user is participant
    const conversation = await Conversation.findById(conversationId);
    if (!conversation || !conversation.participants.includes(req.userId)) {
      return res.status(403).json({ success: false, message: 'Unauthorized' });
    }

    // Create message
    const message = new Message({
      conversationId,
      sender: req.userId,
      recipient: recipientId,
      content: content?.trim() || (attachmentType === 'image' ? 'Photo' : attachmentType === 'video' ? 'Video' : attachmentName || 'Attachment'),
      attachmentUrl: attachmentUrl || '',
      attachmentType: attachmentType || '',
      attachmentName: attachmentName || ''
    });

    await message.save();
    await message.populate('sender', 'username profilePhoto');
    await message.populate('recipient', 'username profilePhoto');

    // Update conversation's last message
    conversation.lastMessage = message._id;
    conversation.lastMessageAt = new Date();
    await conversation.save();

    res.status(201).json({ success: true, message: message.toObject() });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// POST start conversation with user
router.post('/conversations/start/:userId', authenticateToken, async (req, res) => {
  try {
    const { userId } = req.params;

    if (userId === req.userId) {
      return res.status(400).json({ success: false, message: 'Cannot chat with yourself' });
    }

    // Check if conversation exists
    let conversation = await Conversation.findOne({
      participants: { $all: [req.userId, userId] }
    });

    if (!conversation) {
      conversation = new Conversation({
        participants: [req.userId, userId]
      });
      await conversation.save();
    }

    await conversation.populate('participants', 'username profilePhoto');
    res.status(201).json({ success: true, conversation });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// PUT mark message as read
router.put('/messages/:messageId/read', authenticateToken, async (req, res) => {
  try {
    const message = await Message.findById(req.params.messageId);

    if (!message) {
      return res.status(404).json({ success: false, message: 'Message not found' });
    }

    if (message.recipient.toString() !== req.userId) {
      return res.status(403).json({ success: false, message: 'Unauthorized' });
    }

    message.isRead = true;
    message.readAt = new Date();
    await message.save();

    res.json({ success: true, message });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// PUT mark all messages as read in conversation
router.put('/conversations/:conversationId/read', authenticateToken, async (req, res) => {
  try {
    const { conversationId } = req.params;

    const result = await Message.updateMany(
      {
        conversationId,
        recipient: req.userId,
        isRead: false
      },
      {
        isRead: true,
        readAt: new Date()
      }
    );

    res.json({ success: true, modifiedCount: result.modifiedCount });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// GET unread count for current user
router.get('/unread-count', authenticateToken, async (req, res) => {
  try {
    const unreadCount = await Message.countDocuments({
      recipient: req.userId,
      isRead: false
    });

    res.json({ success: true, unreadCount });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;

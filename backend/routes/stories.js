const express = require('express');
const router = express.Router();
const Story = require('../models/Story');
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

// CREATE story (with media already uploaded to GridFS)
router.post('/create', authenticateToken, async (req, res) => {
  try {
    const { mediaUrl, mediaId, mediaType, text } = req.body;

    if (!mediaId || !mediaType) {
      return res.status(400).json({ success: false, message: 'Media ID and type are required' });
    }

    const story = new Story({
      author: req.userId,
      mediaUrl,
      mediaId,
      mediaType,
      text: text || ''
    });

    await story.save();
    await story.populate('author', 'username profilePhoto');

    res.status(201).json({ success: true, story });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// GET stories for feed (all followers' active stories)
router.get('/feed', authenticateToken, async (req, res) => {
  try {
    const user = await User.findById(req.userId).select('following');

    // Get stories from user and their followers
    const userIds = [req.userId, ...user.following];

    const stories = await Story.find({
      author: { $in: userIds },
      expiresAt: { $gt: new Date() } // Only active stories
    })
      .populate('author', 'username profilePhoto')
      .sort({ createdAt: -1 })
      .lean();

    // Group stories by author
    const groupedStories = {};
    stories.forEach(story => {
      if (!groupedStories[story.author._id]) {
        groupedStories[story.author._id] = {
          author: story.author,
          stories: []
        };
      }
      groupedStories[story.author._id].stories.push(story);
    });

    const storyFeed = Object.values(groupedStories);

    res.json({ success: true, stories: storyFeed });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// GET user's stories by username
router.get('/user/:username', async (req, res) => {
  try {
    // Find user by username first
    const user = await User.findOne({ username: req.params.username });
    
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const stories = await Story.find({
      author: user._id,
      expiresAt: { $gt: new Date() }
    })
      .populate('author', 'username profilePhoto')
      .sort({ createdAt: -1 });

    res.json({ success: true, stories });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// GET story by ID
router.get('/:storyId', async (req, res) => {
  try {
    const story = await Story.findById(req.params.storyId)
      .populate('author', 'username profilePhoto')
      .populate('viewers', 'username profilePhoto');

    if (!story) {
      return res.status(404).json({ success: false, message: 'Story not found' });
    }

    res.json({ success: true, story });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ADD view to story
router.post('/:storyId/view', authenticateToken, async (req, res) => {
  try {
    const story = await Story.findById(req.params.storyId);

    if (!story) {
      return res.status(404).json({ success: false, message: 'Story not found' });
    }

    // Add viewer if not already added
    if (!story.viewers.includes(req.userId)) {
      story.viewers.push(req.userId);
      story.viewCount = story.viewers.length;
      await story.save();
    }

    res.json({ success: true, viewCount: story.viewCount });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// DELETE story
router.delete('/:storyId', authenticateToken, async (req, res) => {
  try {
    const story = await Story.findById(req.params.storyId);

    if (!story) {
      return res.status(404).json({ success: false, message: 'Story not found' });
    }

    if (story.author.toString() !== req.userId) {
      return res.status(403).json({ success: false, message: 'Unauthorized' });
    }

    // TODO: Delete associated file from GridFS
    await Story.findByIdAndDelete(req.params.storyId);
    res.json({ success: true, message: 'Story deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;

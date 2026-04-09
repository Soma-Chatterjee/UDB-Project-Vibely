const express = require('express');
const router = express.Router();
const Post = require('../models/Post');
const User = require('../models/User');
const jwt = require('jsonwebtoken');

const SECRET_KEY = process.env.JWT_SECRET || 'your-secret-key';

// Middleware: Verify JWT (optional for feed)
const authenticateToken = (req, res, next) => {
  const token = req.headers['authorization']?.split(' ')[1];

  if (token) {
    try {
      const decoded = jwt.verify(token, SECRET_KEY);
      req.userId = decoded.userId;
    } catch (error) {
      // Token invalid, continue as anonymous
    }
  }
  next();
};

// GET Personalized Feed for authenticated user
router.get('/personalized', authenticateToken, async (req, res) => {
  try {
    if (!req.userId) {
      return res.status(401).json({ success: false, message: 'Authentication required' });
    }

    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    // Get user's following list
    const user = await User.findById(req.userId);
    const followingIds = user.following || [];

    // Get posts from following + own posts
    const feedPosts = await Post.find({
      $or: [
        { author: { $in: followingIds } },
        { author: req.userId }
      ],
      isVisible: true
    })
      .populate('author', 'username profilePhoto')
      .populate('likes', 'username')
      .populate('comments.author', 'username profilePhoto')
      .sort({ engagementScore: -1, createdAt: -1 })
      .skip(skip)
      .limit(limit);

    const total = await Post.countDocuments({
      $or: [
        { author: { $in: followingIds } },
        { author: req.userId }
      ],
      isVisible: true
    });

    res.json({
      success: true,
      posts: feedPosts,
      pagination: {
        total,
        page,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// GET Discover Feed - AI Ranked by Engagement (public)
router.get('/discover', async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    // Get posts ranked by engagement score (hybrid algorithm)
    // Prioritizes: engagement score, recency, and popularity
    const discoverPosts = await Post.find({ isVisible: true })
      .populate('author', 'username profilePhoto')
      .populate('likes', 'username')
      .sort({
        // Weighted scoring: engagement + time decay
        engagementScore: -1,
        createdAt: -1
      })
      .skip(skip)
      .limit(limit);

    const total = await Post.countDocuments({ isVisible: true });

    res.json({
      success: true,
      posts: discoverPosts,
      pagination: {
        total,
        page,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// GET Feed by Hashtag
router.get('/hashtag/:hashtag', async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    const hashtag = req.params.hashtag.toLowerCase();

    const posts = await Post.find({
      hashtags: hashtag,
      isVisible: true
    })
      .populate('author', 'username profilePhoto')
      .sort({ engagementScore: -1, createdAt: -1 })
      .skip(skip)
      .limit(limit);

    const total = await Post.countDocuments({
      hashtags: hashtag,
      isVisible: true
    });

    res.json({
      success: true,
      hashtag: hashtag,
      posts,
      pagination: {
        total,
        page,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// GET Explore Suggestions
router.get('/explore/suggestions', authenticateToken, async (req, res) => {
  try {
    // Suggest users to follow based on followers count
    const suggestedUsers = await User.find(
      {
        _id: { $ne: req.userId || null },
        isActive: true
      },
      'username profilePhoto bio followerCount'
    )
      .sort({ followerCount: -1 })
      .limit(10);

    // Get trending posts
    const trendingPosts = await Post.find({ isVisible: true })
      .populate('author', 'username profilePhoto')
      .sort({ engagementScore: -1 })
      .limit(5);

    // Get trending hashtags
    const trendingHashtags = await Post.aggregate([
      { $match: { hashtags: { $exists: true, $ne: [] } } },
      { $unwind: '$hashtags' },
      { $group: { _id: '$hashtags', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 10 }
    ]);

    res.json({
      success: true,
      suggestedUsers,
      trendingPosts,
      trendingHashtags: trendingHashtags.map(h => ({
        hashtag: h._id,
        postCount: h.count
      }))
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// GET Search Results (users, posts, hashtags)
router.get('/search', async (req, res) => {
  try {
    const query = req.query.q || '';
    
    if (!query || query.trim().length === 0) {
      return res.json({
        success: true,
        users: [],
        posts: [],
        hashtags: []
      });
    }

    const searchTerm = query.trim().toLowerCase();
    const searchRegex = new RegExp(searchTerm, 'i');

    // Search users by username or bio
    const users = await User.find({
      $or: [
        { username: searchRegex },
        { bio: searchRegex }
      ],
      isActive: true
    }, 'username profilePhoto bio followerCount')
      .limit(10);

    // Search posts by caption or hashtags
    const posts = await Post.find({
      $or: [
        { caption: searchRegex },
        { hashtags: searchRegex },
        { location: searchRegex }
      ],
      isVisible: true
    })
      .populate('author', 'username profilePhoto')
      .limit(10);

    // Search hashtags
    const hashtagResults = await Post.aggregate([
      { 
        $match: { 
          hashtags: searchRegex,
          isVisible: true
        } 
      },
      { $unwind: '$hashtags' },
      { 
        $match: { 
          hashtags: searchRegex
        } 
      },
      { $group: { _id: '$hashtags', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 10 }
    ]);

    res.json({
      success: true,
      users,
      posts,
      hashtags: hashtagResults.map(h => ({
        hashtag: h._id,
        postCount: h.count
      }))
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;

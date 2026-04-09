const express = require('express');
const router = express.Router();
const Post = require('../models/Post');
const User = require('../models/User');
const jwt = require('jsonwebtoken');
const { createNotification } = require('./notifications');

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

// CREATE post
router.post('/create', authenticateToken, async (req, res) => {
  try {
    const { caption, images, video, location, hashtags } = req.body;

    const post = new Post({
      author: req.userId,
      caption,
      images: images || [],
      video: video || null,
      location,
      hashtags: hashtags || []
    });

    await post.save();
    await post.populate('author', 'username profilePhoto');

    // Update user's post count
    await User.findByIdAndUpdate(req.userId, { $inc: { totalPosts: 1 } });

    res.status(201).json({ success: true, post });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// GET all posts with pagination
router.get('/all', async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    const posts = await Post.find({ isVisible: true })
      .populate('author', 'username profilePhoto')
      .populate('comments.author', 'username profilePhoto')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    const total = await Post.countDocuments({ isVisible: true });

    res.json({
      success: true,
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

// GET user's posts
router.get('/user/:userId', async (req, res) => {
  try {
    const posts = await Post.find({ author: req.params.userId, isVisible: true })
      .populate('author', 'username profilePhoto')
      .populate('comments.author', 'username profilePhoto')
      .sort({ createdAt: -1 });

    res.json({ success: true, posts });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// GET post by ID
router.get('/:postId', async (req, res) => {
  try {
    const post = await Post.findById(req.params.postId).populate([
      { path: 'author', select: 'username profilePhoto bio' },
      { path: 'likes', select: 'username' },
      { path: 'comments.author', select: 'username profilePhoto' }
    ]);

    if (!post) {
      return res.status(404).json({ success: false, message: 'Post not found' });
    }

    res.json({ success: true, post });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// UPDATE post
router.put('/:postId', authenticateToken, async (req, res) => {
  try {
    const post = await Post.findById(req.params.postId);

    if (!post) {
      return res.status(404).json({ success: false, message: 'Post not found' });
    }

    if (post.author.toString() !== req.userId) {
      return res.status(403).json({ success: false, message: 'Unauthorized' });
    }

    const { caption, hashtags } = req.body;
    post.caption = caption || post.caption;
    post.hashtags = hashtags || post.hashtags;

    await post.save();
    res.json({ success: true, post });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// DELETE post
router.delete('/:postId', authenticateToken, async (req, res) => {
  try {
    const post = await Post.findById(req.params.postId);

    if (!post) {
      return res.status(404).json({ success: false, message: 'Post not found' });
    }

    if (post.author.toString() !== req.userId) {
      return res.status(403).json({ success: false, message: 'Unauthorized' });
    }

    await Post.findByIdAndDelete(req.params.postId);
    await User.findByIdAndUpdate(req.userId, { $inc: { totalPosts: -1 } });

    res.json({ success: true, message: 'Post deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// LIKE post
router.post('/:postId/like', authenticateToken, async (req, res) => {
  try {
    const post = await Post.findById(req.params.postId).populate('author', '_id username profilePhoto');

    if (!post) {
      return res.status(404).json({ success: false, message: 'Post not found' });
    }

    if (!post.likes.includes(req.userId)) {
      post.likes.push(req.userId);
      post.likeCount += 1;
    } else {
      return res.status(400).json({ success: false, message: 'Already liked' });
    }

    post.updateEngagementScore();
    await post.save();

    // Create notification for post author
    if (post.author._id.toString() !== req.userId) {
      const currentUser = await User.findById(req.userId);
      createNotification(
        post.author._id,
        'like',
        {
          _id: req.userId,
          username: currentUser.username,
          profilePhoto: currentUser.profilePhoto
        },
        `${currentUser.username} liked your post`,
        `/posts/${req.params.postId}`
      );
    }

    res.json({ success: true, likeCount: post.likeCount });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// CHECK if post is liked by current user
router.get('/:postId/is-liked', authenticateToken, async (req, res) => {
  try {
    const post = await Post.findById(req.params.postId);
    if (!post) {
      return res.status(404).json({ success: false, message: 'Post not found' });
    }
    const isLiked = post.likes.some(id => id.toString() === req.userId);
    res.json({ success: true, isLiked });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// UNLIKE post
router.post('/:postId/unlike', authenticateToken, async (req, res) => {
  try {
    const post = await Post.findById(req.params.postId);

    if (!post) {
      return res.status(404).json({ success: false, message: 'Post not found' });
    }

    const wasLiked = post.likes.some(id => id.toString() === req.userId);
    if (!wasLiked) {
      return res.status(400).json({ success: false, message: 'Not liked yet' });
    }

    post.likes = post.likes.filter(id => id.toString() !== req.userId);
    post.likeCount = Math.max(0, post.likeCount - 1);
    post.updateEngagementScore();
    await post.save();
    res.json({ success: true, likeCount: post.likeCount });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ADD comment
router.post('/:postId/comment', authenticateToken, async (req, res) => {
  try {
    const { content } = req.body;
    const post = await Post.findById(req.params.postId).populate('author', '_id username profilePhoto');

    if (!post) {
      return res.status(404).json({ success: false, message: 'Post not found' });
    }

    if (!content || !content.trim()) {
      return res.status(400).json({ success: false, message: 'Comment cannot be empty' });
    }

    const comment = {
      author: req.userId,
      content: content.trim(),
      likes: [],
      likeCount: 0
    };

    post.comments.push(comment);
    post.commentCount += 1;
    post.updateEngagementScore();
    await post.save();
    await post.populate('comments.author', 'username profilePhoto');

    // Create notification for post author
    if (post.author._id.toString() !== req.userId) {
      const currentUser = await User.findById(req.userId);
      createNotification(
        post.author._id,
        'comment',
        {
          _id: req.userId,
          username: currentUser.username,
          profilePhoto: currentUser.profilePhoto
        },
        `${currentUser.username} commented on your post`,
        `/posts/${req.params.postId}`
      );
    }

    res.status(201).json({ success: true, comment: post.comments[post.comments.length - 1] });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// DELETE comment
router.delete('/:postId/comment/:commentId', authenticateToken, async (req, res) => {
  try {
    const post = await Post.findById(req.params.postId);

    if (!post) {
      return res.status(404).json({ success: false, message: 'Post not found' });
    }

    if (post.author.toString() !== req.userId) {
      return res.status(403).json({ success: false, message: 'Only the post owner can delete comments' });
    }

    const comment = post.comments.id(req.params.commentId);
    if (!comment) {
      return res.status(404).json({ success: false, message: 'Comment not found' });
    }

    post.comments.id(req.params.commentId).deleteOne();
    post.commentCount = Math.max(0, post.commentCount - 1);
    post.updateEngagementScore();

    await post.save();
    res.json({ success: true, message: 'Comment deleted' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// LIKE comment
router.post('/:postId/comment/:commentId/like', authenticateToken, async (req, res) => {
  try {
    const post = await Post.findById(req.params.postId);
    if (!post) return res.status(404).json({ success: false, message: 'Post not found' });

    const comment = post.comments.id(req.params.commentId);
    if (!comment) return res.status(404).json({ success: false, message: 'Comment not found' });

    if (!comment.likes.includes(req.userId)) {
      comment.likes.push(req.userId);
      comment.likeCount += 1;
    }

    await post.save();
    res.json({ success: true, likeCount: comment.likeCount });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// SAVE post
router.post('/:postId/save', authenticateToken, async (req, res) => {
  try {
    const post = await Post.findById(req.params.postId);

    if (!post) {
      return res.status(404).json({ success: false, message: 'Post not found' });
    }

    if (!post.saves.includes(req.userId)) {
      post.saves.push(req.userId);
      post.saveCount += 1;
      post.updateEngagementScore();
    }

    await post.save();
    res.json({ success: true, saveCount: post.saveCount });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// CHECK if post is saved by current user
router.get('/:postId/is-saved', authenticateToken, async (req, res) => {
  try {
    const post = await Post.findById(req.params.postId);
    if (!post) {
      return res.status(404).json({ success: false, message: 'Post not found' });
    }
    const isSaved = post.saves.some(id => id.toString() === req.userId);
    res.json({ success: true, isSaved });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;

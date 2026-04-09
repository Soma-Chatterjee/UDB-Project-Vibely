const express = require('express');
const router = express.Router();
const User = require('../models/User');
const Post = require('../models/Post');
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

// GET current logged-in user
router.get('/me', authenticateToken, async (req, res) => {
  try {
    const user = await User.findById(req.userId)
      .populate('followers', 'username profilePhoto')
      .populate('following', 'username profilePhoto')
      .select('-password');

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    res.json({
      success: true,
      user: {
        _id: user._id,
        id: user._id,
        username: user.username,
        displayName: user.displayName,
        email: user.email,
        profilePhoto: user.profilePhoto,
        bio: user.bio,
        website: user.website,
        isVerified: user.isVerified,
        followerCount: user.followerCount,
        followingCount: user.followingCount,
        createdAt: user.createdAt
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// GET user profile by username
router.get('/profile/:username', async (req, res) => {
  try {
    const user = await User.findOne({ username: req.params.username })
      .populate('followers', 'username profilePhoto')
      .populate('following', 'username profilePhoto');

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const postCount = await Post.countDocuments({ author: user._id });

    res.json({
      success: true,
      user: {
        id: user._id,
        username: user.username,
        displayName: user.displayName,
        email: user.email,
        profilePhoto: user.profilePhoto,
        bio: user.bio,
        website: user.website,
        isVerified: user.isVerified,
        followerCount: user.followerCount,
        followingCount: user.followingCount,
        totalPosts: postCount,
        createdAt: user.createdAt
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// CHECK if following a user
router.get('/:userId/is-following', authenticateToken, async (req, res) => {
  try {
    const currentUser = await User.findById(req.userId);
    const isFollowing = currentUser.following.includes(req.params.userId);
    
    res.json({
      success: true,
      isFollowing
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// UPDATE user profile
router.put('/profile', authenticateToken, async (req, res) => {
  try {
    const { displayName, bio, website, profilePhoto } = req.body;
    const user = await User.findByIdAndUpdate(
      req.userId,
      { displayName, bio, website, profilePhoto },
      { new: true, runValidators: true }
    );
    res.json({ success: true, user });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// DEACTIVATE current user account
router.put('/account/deactivate', authenticateToken, async (req, res) => {
  try {
    const user = await User.findByIdAndUpdate(
      req.userId,
      { isActive: false },
      { new: true }
    );

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    res.json({ success: true, message: 'Account deactivated successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// FOLLOW user
router.post('/follow/:userId', authenticateToken, async (req, res) => {
  try {
    const targetUser = await User.findById(req.params.userId);
    const currentUser = await User.findById(req.userId);

    if (!targetUser) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    if (!currentUser.following.includes(req.params.userId)) {
      currentUser.following.push(req.params.userId);
      currentUser.followingCount += 1;
      
      targetUser.followers.push(req.userId);
      targetUser.followerCount += 1;

      await currentUser.save();
      await targetUser.save();

      // Create notification for the user being followed
      createNotification(
        req.params.userId,
        'follow',
        {
          _id: req.userId,
          username: currentUser.username,
          profilePhoto: currentUser.profilePhoto
        },
        `${currentUser.username} started following you`,
        `/profile/${currentUser.username}`
      );
    }

    res.json({ success: true, message: 'Follow successful' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// UNFOLLOW user
router.post('/unfollow/:userId', authenticateToken, async (req, res) => {
  try {
    const targetUser = await User.findById(req.params.userId);
    const currentUser = await User.findById(req.userId);

    if (!targetUser) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    currentUser.following = currentUser.following.filter(id => id.toString() !== req.params.userId);
    currentUser.followingCount = Math.max(0, currentUser.followingCount - 1);
    
    targetUser.followers = targetUser.followers.filter(id => id.toString() !== req.userId);
    targetUser.followerCount = Math.max(0, targetUser.followerCount - 1);

    await currentUser.save();
    await targetUser.save();

    res.json({ success: true, message: 'Unfollow successful' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// GET followers list
router.get('/:userId/followers', async (req, res) => {
  try {
    const user = await User.findById(req.params.userId).populate('followers', 'username profilePhoto bio');
    res.json({ success: true, followers: user.followers });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// GET following list
router.get('/:userId/following', async (req, res) => {
  try {
    const user = await User.findById(req.params.userId).populate('following', 'username profilePhoto bio');
    res.json({ success: true, following: user.following });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// DELETE account
router.delete('/account', authenticateToken, async (req, res) => {
  try {
    // Delete all user's posts
    await Post.deleteMany({ author: req.userId });
    // Delete user
    await User.findByIdAndDelete(req.userId);
    res.json({ success: true, message: 'Account deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// REACTIVATE account (useful if a user deactivates and wants to log back in later)
router.put('/account/reactivate', authenticateToken, async (req, res) => {
  try {
    const user = await User.findByIdAndUpdate(
      req.userId,
      { isActive: true },
      { new: true }
    );

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    res.json({ success: true, message: 'Account reactivated successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;

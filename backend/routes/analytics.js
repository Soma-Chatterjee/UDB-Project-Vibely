const express = require('express');
const router = express.Router();
const Post = require('../models/Post');
const User = require('../models/User');

/**
 * AGGREGATION PIPELINES
 * These pipelines demonstrate advanced MongoDB aggregation for engagement analytics
 */

// 1. GET Most Liked Posts (Top 10)
router.get('/trending/top-posts', async (req, res) => {
  try {
    const topPosts = await Post.aggregate([
      // Stage 1: Match only visible posts
      { $match: { isVisible: true } },
      
      // Stage 2: Sort by engagement score descending
      { $sort: { engagementScore: -1 } },
      
      // Stage 3: Limit to top 10
      { $limit: 10 },
      
      // Stage 4: Lookup author details
      {
        $lookup: {
          from: 'users',
          localField: 'author',
          foreignField: '_id',
          as: 'authorDetails'
        }
      },
      
      // Stage 5: Unwind author details
      { $unwind: '$authorDetails' },
      
      // Stage 6: Project only needed fields
      {
        $project: {
          _id: 1,
          caption: 1,
          likeCount: 1,
          commentCount: 1,
          engagementScore: 1,
          createdAt: 1,
          'authorDetails.username': 1,
          'authorDetails.profilePhoto': 1
        }
      }
    ]);

    res.json({ success: true, data: topPosts });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// 2. GET Most Active Users (Most Posts & Followers)
router.get('/users/active-users', async (req, res) => {
  try {
    const activeUsers = await User.aggregate([
      // Stage 1: Match only active users
      { $match: { isActive: true } },
      
      // Stage 2: Lookup user's posts
      {
        $lookup: {
          from: 'posts',
          localField: '_id',
          foreignField: 'author',
          as: 'userPosts'
        }
      },
      
      // Stage 3: Calculate post count and engagement
      {
        $addFields: {
          postCount: { $size: '$userPosts' },
          totalEngagement: {
            $sum: '$userPosts.likeCount'
          }
        }
      },
      
      // Stage 4: Sort by activity (follower count + post count + engagement)
      {
        $addFields: {
          activityScore: {
            $add: [
              { $multiply: ['$followerCount', 10] },
              { $multiply: ['$postCount', 5] },
              '$totalEngagement'
            ]
          }
        }
      },
      
      { $sort: { activityScore: -1 } },
      
      // Stage 5: Limit to top 20 active users
      { $limit: 20 },
      
      // Stage 6: Project relevant fields
      {
        $project: {
          username: 1,
          profilePhoto: 1,
          bio: 1,
          followerCount: 1,
          followingCount: 1,
          postCount: 1,
          totalEngagement: 1,
          activityScore: 1,
          createdAt: 1
        }
      }
    ]);

    res.json({ success: true, data: activeUsers });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// 3. GET Engagement Analytics - Posts by Likes Distribution
router.get('/engagement/likes-distribution', async (req, res) => {
  try {
    const likesDistribution = await Post.aggregate([
      { $match: { isVisible: true } },
      
      // Bucket posts by like count
      {
        $bucket: {
          groupBy: '$likeCount',
          boundaries: [0, 10, 50, 100, 500, 1000, 10000],
          default: 'Other',
          output: {
            count: { $sum: 1 },
            avgEngagement: { $avg: '$engagementScore' },
            avgComments: { $avg: '$commentCount' }
          }
        }
      },
      
      { $sort: { _id: 1 } }
    ]);

    res.json({ success: true, data: likesDistribution });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// 4. GET User Demographics & Engagement
router.get('/engagement/user-demographics', async (req, res) => {
  try {
    const demographics = await User.aggregate([
      // Stage 1: Group users and calculate stats
      {
        $group: {
          _id: null,
          totalUsers: { $sum: 1 },
          avgFollowers: { $avg: '$followerCount' },
          avgFollowing: { $avg: '$followingCount' },
          totalFollowers: { $sum: '$followerCount' },
          totalPosts: { $sum: '$totalPosts' },
          activeCount: {
            $sum: {
              $cond: [{ $eq: ['$isActive', true] }, 1, 0]
            }
          }
        }
      },
      
      // Stage 2: Project formatted output
      {
        $project: {
          _id: 0,
          totalUsers: 1,
          activeUsers: '$activeCount',
          avgFollowersPerUser: {
            $round: ['$avgFollowers', 2]
          },
          avgFollowingPerUser: {
            $round: ['$avgFollowing', 2]
          },
          totalFollowers: 1,
          totalPosts: 1,
          avgPostsPerUser: {
            $round: [{ $divide: ['$totalPosts', '$totalUsers'] }, 2]
          }
        }
      }
    ]);

    res.json({ success: true, data: demographics[0] });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// 5. GET Hashtag Analytics
router.get('/trending/hashtags', async (req, res) => {
  try {
    const hashtags = await Post.aggregate([
      { $match: { hashtags: { $exists: true, $ne: [] } } },
      
      // Unwind hashtags array
      { $unwind: '$hashtags' },
      
      // Group by hashtag
      {
        $group: {
          _id: '$hashtags',
          count: { $sum: 1 },
          totalLikes: { $sum: '$likeCount' },
          avgEngagement: { $avg: '$engagementScore' },
          recentPosts: { $push: { postId: '$_id', likes: '$likeCount' } }
        }
      },
      
      // Sort by popularity
      { $sort: { count: -1 } },
      
      // Limit to top 20
      { $limit: 20 },
      
      // Project fields
      {
        $project: {
          hashtag: '$_id',
          _id: 0,
          postCount: '$count',
          totalLikes: 1,
          avgEngagement: { $round: ['$avgEngagement', 2] },
          trend: {
            $cond: [{ $gte: ['$count', 100] }, 'Trending', 'Popular']
          }
        }
      }
    ]);

    res.json({ success: true, data: hashtags });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// 6. GET Posts by Author - Aggregated Stats
router.get('/posts/author-stats/:userId', async (req, res) => {
  try {
    const authorStats = await Post.aggregate([
      { $match: { author: require('mongoose').Types.ObjectId(req.params.userId) } },
      
      {
        $group: {
          _id: '$author',
          totalPosts: { $sum: 1 },
          totalLikes: { $sum: '$likeCount' },
          totalComments: { $sum: '$commentCount' },
          avgLikesPerPost: { $avg: '$likeCount' },
          avgCommentsPerPost: { $avg: '$commentCount' },
          avgEngagement: { $avg: '$engagementScore' },
          mostLikedPost: { $max: '$likeCount' },
          leastLikedPost: { $min: '$likeCount' }
        }
      },
      
      {
        $lookup: {
          from: 'users',
          localField: '_id',
          foreignField: '_id',
          as: 'userInfo'
        }
      },
      
      { $unwind: '$userInfo' },
      
      {
        $project: {
          _id: 0,
          username: '$userInfo.username',
          totalPosts: 1,
          totalLikes: 1,
          totalComments: 1,
          avgLikesPerPost: { $round: ['$avgLikesPerPost', 2] },
          avgCommentsPerPost: { $round: ['$avgCommentsPerPost', 2] },
          avgEngagement: { $round: ['$avgEngagement', 2] },
          mostLikedPost: 1,
          leastLikedPost: 1
        }
      }
    ]);

    res.json({ success: true, data: authorStats[0] });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// 7. GET Comment Activity Analytics
router.get('/engagement/comment-analysis', async (req, res) => {
  try {
    const commentAnalysis = await Post.aggregate([
      { $match: { 'comments': { $exists: true, $ne: [] } } },
      
      { $unwind: '$comments' },
      
      {
        $group: {
          _id: null,
          totalComments: { $sum: 1 },
          avgCommentsPerPost: { $avg: '$commentCount' },
          mostCommentedPost: { $max: '$commentCount' },
          averageCommentLikes: { $avg: '$comments.likeCount' }
        }
      },
      
      {
        $project: {
          _id: 0,
          totalComments: 1,
          avgCommentsPerPost: { $round: ['$avgCommentsPerPost', 2] },
          mostCommentedPost: 1,
          averageCommentLikes: { $round: ['$averageCommentLikes', 2] }
        }
      }
    ]);

    res.json({ success: true, data: commentAnalysis[0] });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;

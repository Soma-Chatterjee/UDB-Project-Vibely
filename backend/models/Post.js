const mongoose = require('mongoose');

const CommentSchema = new mongoose.Schema(
  {
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    content: {
      type: String,
      required: true,
      maxlength: 500,
      trim: true
    },
    likes: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
      }
    ],
    likeCount: {
      type: Number,
      default: 0
    }
  },
  { timestamps: true }
);

const PostSchema = new mongoose.Schema(
  {
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true // INDEX: Essential for filtering posts by user_id
    },
    caption: {
      type: String,
      default: '',
      maxlength: 2200
    },
    images: [
      {
        url: String,
        cloudinaryId: String
      }
    ],
    video: {
      url: String,
      cloudinaryId: String,
      duration: Number
    },
    location: {
      type: String,
      default: ''
    },
    hashtags: [String],
    likes: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
      }
    ],
    likeCount: {
      type: Number,
      default: 0
    },
    comments: [CommentSchema], // EMBEDDED: Comments are always retrieved with post
    commentCount: {
      type: Number,
      default: 0
    },
    saves: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
      }
    ],
    saveCount: {
      type: Number,
      default: 0
    },
    viewCount: {
      type: Number,
      default: 0
    },
    isVisible: {
      type: Boolean,
      default: true
    },
    engagementScore: {
      type: Number,
      default: 0 // Calculated: likes + (comments * 2) + (saves * 1.5)
    }
  },
  { timestamps: true }
);

// Auto-update engagement score
PostSchema.methods.updateEngagementScore = function() {
  this.engagementScore = this.likeCount + (this.commentCount * 2) + (this.saveCount * 1.5);
  return this.engagementScore;
};

// Index for filtering by author_id and sorting by creation date
PostSchema.index({ author: 1, createdAt: -1 });
// Index for engagement-based queries (most liked, trending)
PostSchema.index({ engagementScore: -1, createdAt: -1 });
// Index for hashtag searches
PostSchema.index({ hashtags: 1 });

module.exports = mongoose.model('Post', PostSchema);

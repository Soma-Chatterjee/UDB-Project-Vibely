const mongoose = require('mongoose');

const StorySchema = new mongoose.Schema(
  {
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    mediaUrl: {
      type: String,
      required: true // GridFS file ID or URL
    },
    mediaId: {
      type: String, // MongoDB GridFS file ID
      required: true
    },
    mediaType: {
      type: String,
      enum: ['image', 'video'],
      required: true
    },
    text: {
      type: String,
      maxlength: 200,
      trim: true,
      default: ''
    },
    viewers: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
      }
    ],
    viewCount: {
      type: Number,
      default: 0
    },
    expiresAt: {
      type: Date,
      default: () => new Date(Date.now() + 24 * 60 * 60 * 1000), // 24 hours
      index: { expireAfterSeconds: 0 } // Auto-delete after expiration
    }
  },
  { timestamps: true }
);

StorySchema.pre('save', function (next) {
  // Auto-update viewer count
  if (this.viewers && this.viewers.length > 0) {
    this.viewCount = this.viewers.length;
  }
  next();
});

module.exports = mongoose.model('Story', StorySchema);

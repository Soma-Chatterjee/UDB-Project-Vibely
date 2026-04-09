import React, { useState, useEffect } from 'react';
import { FiX, FiHeart, FiMessageCircle, FiBookmark, FiTrash2 } from 'react-icons/fi';
import { FaHeart, FaBookmark } from 'react-icons/fa';
import axios from 'axios';
import '../styles/PostModal.css';

const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';

function PostModal({ post, currentUser, onClose, onPostDeleted }) {
  const [isLiked, setIsLiked] = useState(false);
  const [likeCount, setLikeCount] = useState(post.likeCount || 0);
  const [isSaved, setIsSaved] = useState(false);
  const [comments, setComments] = useState(post.comments || []);
  const [commentText, setCommentText] = useState('');
  const [isPostingComment, setIsPostingComment] = useState(false);
  const [isDeletingPost, setIsDeletingPost] = useState(false);
  const [deletingCommentId, setDeletingCommentId] = useState(null);

  const token = localStorage.getItem('token');
  const headers = token ? { 'Authorization': `Bearer ${token}` } : {};

  // Close on ESC key
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  // Stop event propagation
  const handleModalClick = (e) => {
    e.stopPropagation();
  };

  const handleLike = async () => {
    try {
      if (!isLiked) {
        await axios.post(`${API_URL}/posts/${post._id}/like`, {}, { headers });
        setIsLiked(true);
        setLikeCount(likeCount + 1);
      } else {
        await axios.post(`${API_URL}/posts/${post._id}/unlike`, {}, { headers });
        setIsLiked(false);
        setLikeCount(likeCount - 1);
      }
    } catch (error) {
      console.error('Error liking post:', error);
    }
  };

  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!commentText.trim()) return;

    setIsPostingComment(true);
    try {
      const response = await axios.post(
        `${API_URL}/posts/${post._id}/comment`,
        { content: commentText },
        { headers }
      );
      setComments([...comments, response.data.comment]);
      setCommentText('');
    } catch (error) {
      console.error('Error adding comment:', error);
      alert('Failed to add comment');
    } finally {
      setIsPostingComment(false);
    }
  };

  const handleSave = async () => {
    try {
      if (!isSaved) {
        await axios.post(`${API_URL}/posts/${post._id}/save`, {}, { headers });
        setIsSaved(true);
      } else {
        await axios.post(`${API_URL}/posts/${post._id}/unsave`, {}, { headers });
        setIsSaved(false);
      }
    } catch (error) {
      console.error('Error saving post:', error);
    }
  };

  const getMediaType = (filename) => {
    if (!filename) return 'image';
    const ext = filename.toLowerCase().split('.').pop();
    if (['mp4', 'webm', 'ogg'].includes(ext)) return 'video';
    if (['mp3', 'wav', 'ogg'].includes(ext)) return 'audio';
    return 'image';
  };

  const getMediaUrl = () => {
    if (post.media?.[0]) return `${API_URL.replace('/api', '')}${post.media[0]}`;
    if (post.images?.[0]?.url) return post.images[0].url;
    if (post.video?.url) return post.video.url;
    return '';
  };

  const getPostMediaKind = () => {
    if (post.media?.[0]) return getMediaType(post.media[0]);
    if (post.video?.url) return 'video';
    return 'image';
  };

  const getCommentAuthorName = (comment) => {
    if (!comment?.author) return 'Unknown';
    if (typeof comment.author === 'string') return 'Unknown';
    return comment.author.username || 'Unknown';
  };

  const getCommentText = (comment) => comment?.content || comment?.text || '';

  const currentUserId = currentUser?._id || currentUser?.id || null;
  const isOwnPost = post.author?._id && currentUserId && post.author._id.toString() === currentUserId.toString();

  const canDeleteComment = () => isOwnPost;

  const handleDeleteComment = async (commentId) => {
    const confirmed = window.confirm('Delete this comment?');
    if (!confirmed) return;

    try {
      setDeletingCommentId(commentId);
      await axios.delete(`${API_URL}/posts/${post._id}/comment/${commentId}`, { headers });
      setComments(prev => prev.filter(comment => comment._id !== commentId));
    } catch (error) {
      console.error('Error deleting comment:', error);
      alert('Failed to delete comment');
    } finally {
      setDeletingCommentId(null);
    }
  };

  const handleDeletePost = async () => {
    const confirmed = window.confirm('Delete this post permanently?');
    if (!confirmed) return;

    try {
      setIsDeletingPost(true);
      await axios.delete(`${API_URL}/posts/${post._id}`, { headers });
      if (typeof onPostDeleted === 'function') {
        onPostDeleted(post._id);
      } else {
        onClose();
      }
    } catch (error) {
      console.error('Error deleting post:', error);
      alert('Failed to delete post');
    } finally {
      setIsDeletingPost(false);
    }
  };

  return (
    <div className="post-modal-overlay" onClick={onClose}>
      <div className="post-modal-content" onClick={handleModalClick}>
        <button className="close-button" onClick={onClose} title="Close">
          <FiX size={24} />
        </button>

        <div className="post-modal-main">
          {/* Left side - Media */}
          <div className="post-modal-media">
            {getMediaUrl() ? (
              getPostMediaKind() === 'video' ? (
                <video
                  src={getMediaUrl()}
                  controls
                  className="modal-media-item"
                />
              ) : getPostMediaKind() === 'audio' ? (
                <audio
                  src={getMediaUrl()}
                  controls
                  className="modal-media-item"
                />
              ) : (
                <img
                  src={getMediaUrl()}
                  alt="Post"
                  className="modal-media-item"
                />
              )
            ) : (
              <div className="no-media-placeholder">No media</div>
            )}
          </div>

          {/* Right side - Details */}
          <div className="post-modal-details">
            {/* Header */}
            <div className="modal-header">
              <div className="post-author-info">
                {post.author?.profilePhoto ? (
                  <img src={post.author.profilePhoto} alt={post.author.username} className="author-avatar" />
                ) : (
                  <div className="author-avatar placeholder">U</div>
                )}
                <div>
                  <h3>{post.author?.username || 'Unknown'}</h3>
                  <p className="post-time">{new Date(post.createdAt).toLocaleDateString()}</p>
                </div>
              </div>
            </div>

            {/* Caption */}
            {post.caption && (
              <div className="post-caption">
                <p>{post.caption}</p>
                {post.hashtags && post.hashtags.length > 0 && (
                  <div className="hashtags">
                    {post.hashtags.map((tag, idx) => (
                      <span key={idx} className="hashtag">#{tag}</span>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Comments */}
            <div className="comments-section">
              <h4>Comments ({comments.length})</h4>
              <div className="comments-list">
                {comments.length > 0 ? (
                  comments.map((comment) => (
                    <div key={comment._id} className="comment-item">
                      <div className="comment-header-row">
                        <div className="comment-author">
                          <strong>{getCommentAuthorName(comment)}</strong>
                        </div>
                        {canDeleteComment(comment) && (
                          <button
                            type="button"
                            className="comment-delete-btn"
                            onClick={() => handleDeleteComment(comment._id)}
                            disabled={deletingCommentId === comment._id}
                            title="Delete comment"
                          >
                            <FiTrash2 size={14} />
                          </button>
                        )}
                      </div>
                      <p className="comment-text">{getCommentText(comment)}</p>
                      <span className="comment-date">
                        {new Date(comment.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                  ))
                ) : (
                  <p className="no-comments">No comments yet</p>
                )}
              </div>
            </div>

            {/* Add Comment Form */}
            {currentUser && (
              <form className="add-comment-form" onSubmit={handleAddComment}>
                <input
                  type="text"
                  placeholder="Add a comment..."
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  disabled={isPostingComment}
                />
                <button
                  type="submit"
                  disabled={isPostingComment || !commentText.trim()}
                  className="comment-submit-btn"
                >
                  {isPostingComment ? 'Posting...' : 'Post'}
                </button>
              </form>
            )}

            {/* Actions */}
            <div className="modal-actions">
              <button
                className={`action-btn like-btn ${isLiked ? 'liked' : ''}`}
                onClick={handleLike}
                title="Like this post"
              >
                {isLiked ? <FaHeart color="#e0245e" /> : <FiHeart />}
                <span>{likeCount}</span>
              </button>
              <button className="action-btn comment-btn" title="View comments">
                <FiMessageCircle />
                <span>{comments.length}</span>
              </button>
              <button
                className={`action-btn save-btn ${isSaved ? 'saved' : ''}`}
                onClick={handleSave}
                title="Save this post"
              >
                {isSaved ? <FaBookmark color="#ffc107" /> : <FiBookmark />}
              </button>
            </div>

            {isOwnPost && (
              <button
                type="button"
                className="delete-post-btn"
                onClick={handleDeletePost}
                disabled={isDeletingPost}
              >
                <FiTrash2 size={16} />
                {isDeletingPost ? 'Deleting...' : 'Delete Post'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default PostModal;

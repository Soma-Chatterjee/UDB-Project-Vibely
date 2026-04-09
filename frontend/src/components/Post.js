import React, { useState, useEffect } from 'react';
import { FiHeart, FiMessageCircle, FiShare2, FiBookmark, FiMoreHorizontal } from 'react-icons/fi';
import { FaHeart, FaBookmark } from 'react-icons/fa';
import axios from 'axios';
import '../styles/Post.css';

const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';

function Post({ post, currentUser, onUpdate }) {
  const [isLiked, setIsLiked] = useState(false);
  const [likeCount, setLikeCount] = useState(post.likeCount || 0);
  const [isSaved, setIsSaved] = useState(false);
  const [isFollowing, setIsFollowing] = useState(false);
  const [showComments, setShowComments] = useState(false);
  const [comments, setComments] = useState(post.comments || []);
  const [commentText, setCommentText] = useState('');

  // Check if this is the current user's post
  const isOwnPost = currentUser && post.author && 
                    (currentUser._id === post.author._id || 
                     currentUser.id === post.author._id);

  // Load like/save/follow status from backend on mount
  useEffect(() => {
    if (!currentUser) return;

    const token = localStorage.getItem('token');
    if (!token) return;
    const headers = { 'Authorization': `Bearer ${token}` };

    const fetchStatuses = async () => {
      try {
        // Check if liked
        const likeRes = await axios.get(`${API_URL}/posts/${post._id}/is-liked`, { headers });
        setIsLiked(likeRes.data.isLiked || false);

        // Check if saved
        const saveRes = await axios.get(`${API_URL}/posts/${post._id}/is-saved`, { headers });
        setIsSaved(saveRes.data.isSaved || false);

        // Check if following post author
        const followRes = await axios.get(`${API_URL}/users/${post.author._id}/is-following`, { headers });
        setIsFollowing(followRes.data.isFollowing || false);
      } catch (error) {
        console.error('Error fetching post statuses:', error);
      }
    };

    fetchStatuses();
  }, [post._id, currentUser]);

  const handleLike = async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) return;
      const headers = { 'Authorization': `Bearer ${token}` };
      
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

  const handleFollow = async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) return;
      const headers = { 'Authorization': `Bearer ${token}` };
      
      if (!isFollowing) {
        await axios.post(`${API_URL}/users/follow/${post.author._id}`, {}, { headers });
        setIsFollowing(true);
      } else {
        await axios.post(`${API_URL}/users/unfollow/${post.author._id}`, {}, { headers });
        setIsFollowing(false);
      }
    } catch (error) {
      console.error('Error following user:', error);
    }
  };

  const handleSave = async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) return;
      const headers = { 'Authorization': `Bearer ${token}` };
      
      await axios.post(`${API_URL}/posts/${post._id}/save`, {}, { headers });
      setIsSaved(!isSaved);
    } catch (error) {
      console.error('Error saving post:', error);
    }
  };

  const handleComment = async (e) => {
    e.preventDefault();
    if (!commentText.trim()) return;

    try {
      const token = localStorage.getItem('token');
      if (!token) return;
      const headers = { 'Authorization': `Bearer ${token}` };
      
      const response = await axios.post(`${API_URL}/posts/${post._id}/comment`, {
        content: commentText
      }, { headers });
      setComments([...comments, response.data.comment]);
      setCommentText('');
    } catch (error) {
      console.error('Error adding comment:', error);
    }
  };

  return (
    <div className="post-card">
      {/* Post Header */}
      <div className="post-header">
        <div className="post-author">
          <img src={post.author.profilePhoto} alt={post.author.username} className="avatar" />
          <div className="post-author-info">
            <h3><a href={`/profile/${post.author.username}`}>{post.author.username}</a></h3>
            {post.location && <p className="location">{post.location}</p>}
          </div>
        </div>
        <div className="post-header-actions">
          {!isOwnPost && (
            <button 
              className={`follow-btn ${isFollowing ? 'following' : ''}`}
              onClick={handleFollow}
            >
              {isFollowing ? 'Following' : 'Follow'}
            </button>
          )}
          <button className="more-btn">
            <FiMoreHorizontal size={18} />
          </button>
        </div>
      </div>

      {/* Post Media */}
      <div className="post-media">
        {post.images && post.images.length > 0 && (
          <img src={post.images[0].url} alt="Post" className="post-image" />
        )}
        {post.video && (
          <video controls className="post-video" src={post.video.url} />
        )}
      </div>

      {/* Post Actions */}
      <div className="post-actions">
        <div className="action-buttons">
          <button 
            className={`action-btn ${isLiked ? 'liked' : ''}`}
            onClick={handleLike}
            title="Like"
          >
            {isLiked ? <FaHeart size={20} /> : <FiHeart size={20} />}
          </button>
          <button 
            className="action-btn"
            onClick={() => setShowComments(!showComments)}
            title="Comment"
          >
            <FiMessageCircle size={20} />
          </button>
          <button className="action-btn" title="Share">
            <FiShare2 size={20} />
          </button>
        </div>
        <button 
          className={`action-btn ${isSaved ? 'saved' : ''}`}
          onClick={handleSave}
          title="Save"
        >
          {isSaved ? <FaBookmark size={20} /> : <FiBookmark size={20} />}
        </button>
      </div>

      {/* Post Stats */}
      <div className="post-stats">
        <p><strong>{likeCount} likes</strong></p>
        {comments.length > 0 && <p><strong>{comments.length} comments</strong></p>}
      </div>

      {/* Post Caption */}
      {post.caption && (
        <div className="post-caption">
          <p>
            <strong><a href={`/profile/${post.author.username}`}>{post.author.username}</a></strong> {post.caption}
          </p>
          {post.hashtags && post.hashtags.length > 0 && (
            <div className="hashtags">
              {post.hashtags.map((tag, idx) => (
                <span key={idx} className="hashtag">#{tag}</span>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Comments Section */}
      {showComments && (
        <div className="comments-section">
          <div className="comments-list">
            {comments.length > 0 ? (
              comments.slice(-3).map(comment => (
                <div key={comment._id} className="comment">
                  <strong>
                    {comment.author?.username ? (
                      <a href={`/profile/${comment.author.username}`}>{comment.author.username}</a>
                    ) : (
                      'Unknown'
                    )}
                  </strong>
                  <p>{comment.content || comment.text}</p>
                </div>
              ))
            ) : (
              <p className="no-comments">No comments yet</p>
            )}
          </div>

          <form onSubmit={handleComment} className="comment-form">
            <input
              type="text"
              placeholder="Add a comment..."
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
            />
            <button type="submit" disabled={!commentText.trim()}>Post</button>
          </form>
        </div>
      )}

      {/* Post Date */}
      <p className="post-date">
        {new Date(post.createdAt).toLocaleDateString()}
      </p>
    </div>
  );
}

export default Post;

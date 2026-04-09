import React, { useState, useEffect, useRef, useCallback } from 'react';
import axios from 'axios';
import { FiX, FiCamera } from 'react-icons/fi';
import Post from '../components/Post';
import PostModal from '../components/PostModal';
import '../styles/Feed.css';

const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';
const API_BASE = process.env.REACT_APP_API_URL?.replace('/api', '') || 'http://localhost:5000';

function Feed({ currentUser }) {
  const [posts, setPosts] = useState([]);
  const [stories, setStories] = useState([]);
  const [loading, setLoading] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [page, setPage] = useState(1);
  const [selectedPost, setSelectedPost] = useState(null);
  const [selectedStory, setSelectedStory] = useState(null);
  const [storyIndex, setStoryIndex] = useState(0);
  const [storyCountdown, setStoryCountdown] = useState(8);

  const observerTarget = useRef(null);
  const [showStoryUpload, setShowStoryUpload] = useState(false);
  const [currentStoryGroupIndex, setCurrentStoryGroupIndex] = useState(0);

  // Auto-advance stories with countdown
  useEffect(() => {
    if (!selectedStory) return;

    setStoryCountdown(8); // Reset countdown

    const countdownInterval = setInterval(() => {
      setStoryCountdown(prev => {
        if (prev <= 1) {
          // Time to advance
          if (storyIndex < selectedStory.stories.length - 1) {
            setStoryIndex(storyIndex + 1);
          } else {
            const nextGroupIndex = currentStoryGroupIndex + 1;
            if (nextGroupIndex < stories.length) {
              setCurrentStoryGroupIndex(nextGroupIndex);
              setSelectedStory(stories[nextGroupIndex]);
              setStoryIndex(0);
            } else {
              setSelectedStory(null);
              setCurrentStoryGroupIndex(0);
              setStoryIndex(0);
            }
          }
          return 8;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(countdownInterval);
  }, [selectedStory, storyIndex, currentStoryGroupIndex, stories]);

  // Fetch stories
  const fetchStories = useCallback(async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get(`${API_URL}/stories/feed`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      setStories(response.data.stories || []);
    } catch (error) {
      console.error('Error fetching stories:', error);
    }
  }, []);

  // Fetch posts with infinite scroll
  const fetchPosts = useCallback(async (pageNum) => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      const response = await axios.get(`${API_URL}/posts/all?page=${pageNum}&limit=10`, {
        headers: token ? { 'Authorization': `Bearer ${token}` } : {}
      });
      
      if (response.data.posts.length === 0) {
        setHasMore(false);
      } else {
        setPosts(prev => pageNum === 1 ? response.data.posts : [...prev, ...response.data.posts]);
      }
    } catch (error) {
      console.error('Error fetching posts:', error);
      setHasMore(false);
    } finally {
      setLoading(false);
    }
  }, []);

  // Initial load and periodic refresh
  useEffect(() => {
    const refreshStories = async () => {
      try {
        const token = localStorage.getItem('token');
        const response = await axios.get(`${API_URL}/stories/feed`, {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        setStories(response.data.stories || []);
      } catch (error) {
        console.error('Error fetching stories:', error);
      }
    };

    // Fetch immediately on mount
    refreshStories();

    // Refresh stories frequently to catch newly followed users' stories
    const storyInterval = setInterval(refreshStories, 3000);

    return () => clearInterval(storyInterval);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Infinite scroll observer
  useEffect(() => {
    const observer = new IntersectionObserver(
      entries => {
        if (entries[0].isIntersecting && hasMore && !loading) {
          setPage(prev => prev + 1);
        }
      },
      { threshold: 0.1 }
    );

    const currentTarget = observerTarget.current;

    if (currentTarget) {
      observer.observe(currentTarget);
    }

    return () => {
      if (currentTarget) {
        observer.unobserve(currentTarget);
      }
    };
  }, [hasMore, loading]);

  // Fetch when page changes
  useEffect(() => {
    if (page > 1) {
      fetchPosts(page);
    }
  }, [page, fetchPosts]);

  const handlePostUpdate = (updatedPost) => {
    setPosts(posts.map(p => p._id === updatedPost._id ? updatedPost : p));
  };

  const handleStoryUpload = async (file, text) => {
    try {
      const token = localStorage.getItem('token');
      
      // Upload file to GridFS
      const formData = new FormData();
      formData.append('file', file);

      const uploadRes = await axios.post(`${API_URL}/upload/upload`, formData, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      // Create story with uploaded file
      const mediaType = file.type.startsWith('image') ? 'image' : 'video';
      await axios.post(
        `${API_URL}/stories/create`,
        {
          mediaId: uploadRes.data.fileId,
          mediaUrl: uploadRes.data.url,
          mediaType,
          text
        },
        {
          headers: { 'Authorization': `Bearer ${token}` }
        }
      );

      setShowStoryUpload(false);
      fetchStories();
    } catch (error) {
      console.error('Error uploading story:', error);
      alert('Failed to upload story');
    }
  };

  return (
    <div className="feed-container">
      {/* Stories Section */}
      <div className="stories-section">
        <div className="story-item your-story" onClick={() => setShowStoryUpload(true)}>
          <div className="story-avatar">
            <span>+</span>
          </div>
          <p>Your Story</p>
        </div>
        
        {stories.map((storyGroup, index) => (
          <div 
            key={storyGroup.author._id} 
            className="story-item"
            onClick={() => {
              setSelectedStory(storyGroup);
              setStoryIndex(0);
              setCurrentStoryGroupIndex(index);
            }}
            style={{ cursor: 'pointer' }}
          >
            <div 
              className="story-avatar"
              style={{ backgroundImage: `url(${storyGroup.author.profilePhoto})` }}
            >
              <div className="story-ring"></div>
            </div>
            <p className="story-username">{storyGroup.author.username}</p>
          </div>
        ))}
      </div>

      {/* Posts Section */}
      <div className="posts-section">
        {posts.length === 0 && !loading ? (
          <div className="empty-state">
            <p>No posts yet. Follow users to see their posts!</p>
          </div>
        ) : (
          posts.map(post => (
            <div key={post._id} onClick={() => setSelectedPost(post)} style={{ cursor: 'pointer' }}>
              <Post post={post} currentUser={currentUser} onUpdate={handlePostUpdate} />
            </div>
          ))
        )}
        
        {/* Infinite scroll trigger */}
        <div 
          ref={observerTarget} 
          className="scroll-trigger"
          style={{ 
            height: '1px',
            visibility: 'hidden',
            pointerEvents: 'none'
          }}
        />
        {loading && <div className="loading" style={{ textAlign: 'center', padding: '20px' }}>Loading more posts...</div>}
        {!hasMore && posts.length > 0 && (
          <div className="end-of-feed" style={{ textAlign: 'center', padding: '20px', color: '#999' }}>You've reached the end!</div>
        )}
      </div>

      {/* Post Detail Modal */}
      {selectedPost && (
        <PostModal
          post={selectedPost}
          currentUser={currentUser}
          onClose={() => setSelectedPost(null)}
          onPostDeleted={(postId) => {
            setPosts(prev => prev.filter(post => post._id !== postId));
            setSelectedPost(null);
          }}
        />
      )}

      {/* Story Viewer Modal */}
      {selectedStory && (
        <div className="story-viewer-overlay" onClick={() => {
          setSelectedStory(null);
          setCurrentStoryGroupIndex(0);
          setStoryIndex(0);
        }}>
          <div className="story-viewer" onClick={(e) => e.stopPropagation()}>
            {/* Progress Bars */}
            <div className="story-progress-container">
              {selectedStory.stories && selectedStory.stories.map((_, index) => (
                <div key={index} className={`story-progress-bar ${index === storyIndex ? 'active' : index < storyIndex ? 'completed' : ''}`} style={{
                  width: index === storyIndex ? `${(storyCountdown / 8) * 100}%` : index < storyIndex ? '100%' : '0%'
                }} />
              ))}
            </div>

            {/* Countdown Timer */}
            <div className="story-countdown">{storyCountdown}s</div>

            <button className="story-close" onClick={() => {
              setSelectedStory(null);
              setCurrentStoryGroupIndex(0);
              setStoryIndex(0);
            }}>×</button>
            
            {selectedStory.stories && selectedStory.stories[storyIndex] && (
              <>
                <div className="story-media">
                  {selectedStory.stories[storyIndex].mediaType === 'video' ? (
                    <video 
                      src={`${API_URL.replace('/api', '')}${selectedStory.stories[storyIndex].mediaUrl}`}
                      autoPlay
                      muted
                      loop
                      onClick={(e) => e.stopPropagation()}
                    />
                  ) : (
                    <img 
                      src={`${API_URL.replace('/api', '')}${selectedStory.stories[storyIndex].mediaUrl}`}
                      alt="Story"
                      onClick={(e) => e.stopPropagation()}
                    />
                  )}
                  
                  {/* Gradient Overlay */}
                  <div className="story-gradient-overlay" />
                </div>
                
                {/* Story Info Overlay */}
                <div className="story-info-overlay">
                  <div className="story-header">
                    <div
                      className="story-author-avatar"
                      style={{ backgroundImage: `url(${selectedStory.author.profilePhoto})` }}
                      aria-hidden="true"
                    />
                    <div className="story-header-text">
                      <p className="story-author-name">{selectedStory.author.username}</p>
                      <p className="story-time">Now</p>
                    </div>
                  </div>
                  
                  {selectedStory.stories[storyIndex].text && (
                    <p className="story-text">{selectedStory.stories[storyIndex].text}</p>
                  )}
                </div>
                
                {/* Navigation */}
                <div className="story-nav">
                  {storyIndex > 0 && (
                    <button className="prev-story" onClick={() => setStoryIndex(storyIndex - 1)}>‹</button>
                  )}
                  {(storyIndex < selectedStory.stories.length - 1 || currentStoryGroupIndex < stories.length - 1) && (
                    <button className="next-story" onClick={() => {
                      if (storyIndex < selectedStory.stories.length - 1) {
                        setStoryIndex(storyIndex + 1);
                      } else if (currentStoryGroupIndex < stories.length - 1) {
                        const nextGroupIndex = currentStoryGroupIndex + 1;
                        setCurrentStoryGroupIndex(nextGroupIndex);
                        setSelectedStory(stories[nextGroupIndex]);
                        setStoryIndex(0);
                      }
                    }}>›</button>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Story Upload Modal */}
      {showStoryUpload && (
        <StoryUploadModal 
          onClose={() => setShowStoryUpload(false)}
          onUpload={handleStoryUpload}
        />
      )}
    </div>
  );
}

// Story Upload Component
function StoryUploadModal({ onClose, onUpload }) {
  const [file, setFile] = useState(null);
  const [text, setText] = useState('');
  const [preview, setPreview] = useState(null);
  const fileInputRef = useRef(null);

  const handleFileSelect = (e) => {
    const selectedFile = e.target.files[0];
    if (selectedFile) {
      setFile(selectedFile);
      const reader = new FileReader();
      reader.onloadend = () => {
        setPreview(reader.result);
      };
      reader.readAsDataURL(selectedFile);
    }
  };

  const handleSubmit = async () => {
    if (!file) {
      alert('Please select a photo or video');
      return;
    }
    await onUpload(file, text);
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content story-upload-modal" onClick={e => e.stopPropagation()}>
        <button className="modal-close" onClick={onClose} title="Close">
          <FiX size={24} />
        </button>
        
        {preview ? (
          <>
            <div className="story-preview">
              {file.type.startsWith('image') ? (
                <img src={preview} alt="Story preview" />
              ) : (
                <video src={preview} />
              )}
            </div>
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Add text to your story..."
              maxLength="200"
              className="story-text"
            />
            <div className="modal-actions">
              <button onClick={() => {
                setFile(null);
                setPreview(null);
                setText('');
              }} className="btn-secondary">
                Choose Another
              </button>
              <button onClick={handleSubmit} className="btn-primary">
                Post Story
              </button>
            </div>
          </>
        ) : (
          <div className="upload-area">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,video/*"
              onChange={handleFileSelect}
              style={{ display: 'none' }}
            />
            <button 
              onClick={() => fileInputRef.current?.click()}
              className="upload-button"
            >
              <FiCamera size={20} />
              Select Photo or Video
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export default Feed;


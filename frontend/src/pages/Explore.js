import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { FiSearch, FiMessageCircle, FiCamera, FiHeart } from 'react-icons/fi';
import PostModal from '../components/PostModal';
import '../styles/Explore.css';

const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';

function Explore({ currentUser }) {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('posts');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState({ users: [], posts: [], hashtags: [] });
  const [explorePosts, setExplorePosts] = useState([]);
  const [suggestedUsers, setSuggestedUsers] = useState([]);
  const [trendingHashtags, setTrendingHashtags] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMorePosts, setHasMorePosts] = useState(true);
  const [searching, setSearching] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [followingStatus, setFollowingStatus] = useState({});
  const [selectedPost, setSelectedPost] = useState(null);
  const [showPostModal, setShowPostModal] = useState(false);
  const [page, setPage] = useState(1);
  const searchInputRef = useRef(null);
  const postsObserverRef = useRef(null);
  const initialPostsLoadedRef = useRef(false);

  useEffect(() => {
    fetchExploreData();
    (async () => {
      await loadExplorePosts(1);
      initialPostsLoadedRef.current = true;
      setPage(2);
    })();
  }, []);

  useEffect(() => {
    if (activeTab !== 'posts' || searchQuery) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && hasMorePosts && !loadingMore) {
          setPage(prev => prev + 1);
        }
      },
      { threshold: 0.1, rootMargin: '200px 0px' }
    );

    const current = postsObserverRef.current;
    if (current) observer.observe(current);

    return () => observer.disconnect();
  }, [activeTab, searchQuery, hasMorePosts, loadingMore]);

  useEffect(() => {
    if (activeTab !== 'posts' || searchQuery || !initialPostsLoadedRef.current) return;
    loadExplorePosts(page);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, activeTab, searchQuery]);

  const fetchExploreData = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      const response = await axios.get(`${API_URL}/feed/explore/suggestions`, {
        headers: token ? { 'Authorization': `Bearer ${token}` } : {}
      });
      setSuggestedUsers(response.data.suggestedUsers || []);
      setTrendingHashtags(response.data.trendingHashtags || []);
    } catch (error) {
      console.error('Error fetching explore data:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadExplorePosts = async (pageNum = 1) => {
    try {
      setLoadingMore(true);
      const token = localStorage.getItem('token');
      const response = await axios.get(`${API_URL}/feed/discover?page=${pageNum}&limit=12`, {
        headers: token ? { 'Authorization': `Bearer ${token}` } : {}
      });

      const nextPosts = response.data.posts || [];
      setExplorePosts(prev => pageNum === 1 ? nextPosts : [...prev, ...nextPosts]);
      const pagination = response.data.pagination || {};
      const hasPagination = typeof pagination.pages === 'number' && pagination.pages > 0;
      const inferredHasMore = nextPosts.length >= 12;
      setHasMorePosts(hasPagination ? (pagination.page || pageNum) < pagination.pages : inferredHasMore);
    } catch (error) {
      console.error('Error loading explore posts:', error);
      setHasMorePosts(false);
    } finally {
      setLoadingMore(false);
    }
  };

  const handleSearch = async (query) => {
    setSearchQuery(query);
    
    if (query.trim().length === 0) {
      setSearchResults({ users: [], posts: [], hashtags: [] });
      setShowSuggestions(false);
      return;
    }

    try {
      setSearching(true);
      setShowSuggestions(true);
      const token = localStorage.getItem('token');
      const response = await axios.get(`${API_URL}/feed/search`, {
        params: { q: query },
        headers: token ? { 'Authorization': `Bearer ${token}` } : {}
      });
      setSearchResults(response.data);
    } catch (error) {
      console.error('Error searching:', error);
      setSearchResults({ users: [], posts: [], hashtags: [] });
    } finally {
      setSearching(false);
    }
  };

  const handleSearchResultClick = (type, value) => {
    if (type === 'hashtag') {
      // Navigate to hashtag page or filter
      setActiveTab('hashtags');
    } else if (type === 'user') {
      // Navigate to user profile
      navigate(`/profile/${value.username}`);
    } else if (type === 'post') {
      handlePostClick(value._id);
    }
    setShowSuggestions(false);
    setSearchQuery('');
  };

  const handlePostClick = async (postId) => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get(`${API_URL}/posts/${postId}`, {
        headers: token ? { 'Authorization': `Bearer ${token}` } : {}
      });

      setSelectedPost(response.data.post || null);
      setShowPostModal(true);
    } catch (error) {
      console.error('Error loading post details:', error);
    }
  };

  const handleFollowUser = async (userId, isFollowing) => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        alert('Please log in to follow users');
        return;
      }

      const headers = { 'Authorization': `Bearer ${token}` };

      if (isFollowing) {
        await axios.post(`${API_URL}/users/unfollow/${userId}`, {}, { headers });
      } else {
        await axios.post(`${API_URL}/users/follow/${userId}`, {}, { headers });
      }

      // Update local state for immediate UI feedback
      setFollowingStatus(prev => ({
        ...prev,
        [userId]: !isFollowing
      }));
    } catch (error) {
      console.error('Error toggling follow:', error);
      alert('Failed to update follow status');
    }
  };

  const goToUserProfile = (username) => {
    if (!username) return;
    navigate(`/profile/${username}`);
  };

  const EmptyState = ({ type }) => (
    <div className="empty-state">
      <p className="empty-icon">
        {type === 'users' && '👥'}
        {type === 'posts' && <FiCamera size={48} />}
        {type === 'hashtags' && '#'}
      </p>
      <p className="empty-text">No {type} found</p>
      <p className="empty-subtext">Try searching or explore trending content</p>
    </div>
  );

  return (
    <div className="explore-container">
      <div className="explore-header">
        <h1>Explore</h1>
        <div className="search-wrapper">
          <input
            ref={searchInputRef}
            type="search"
            placeholder="Search posts, users, hashtags..."
            className="search-input"
            value={searchQuery}
            onChange={(e) => handleSearch(e.target.value)}
            onFocus={() => searchQuery && setShowSuggestions(true)}
          />
          {searching && <span className="search-spinner">🔍</span>}
          
          {/* Search Suggestions Dropdown */}
          {showSuggestions && searchQuery && (
            <div className="search-suggestions">
              {searchResults.users.length === 0 && 
               searchResults.posts.length === 0 && 
               searchResults.hashtags.length === 0 ? (
                <div className="suggestion-item no-results">
                  No results found for "{searchQuery}"
                </div>
              ) : (
                <>
                  {/* Users */}
                  {searchResults.users.length > 0 && (
                    <div className="suggestion-group">
                      <div className="suggestion-group-title">Users</div>
                      {searchResults.users.map(user => (
                        <div
                          key={user._id}
                          className="suggestion-item user-suggestion"
                          onClick={() => handleSearchResultClick('user', user)}
                        >
                          <img 
                            src={user.profilePhoto || 'https://via.placeholder.com/32'} 
                            alt={user.username}
                            className="suggestion-avatar"
                          />
                          <div className="suggestion-info">
                            <div className="suggestion-name">{user.username}</div>
                            {user.bio && <div className="suggestion-bio">{user.bio.substring(0, 50)}...</div>}
                            <div className="suggestion-followers">{user.followerCount} followers</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                  
                  {/* Hashtags */}
                  {searchResults.hashtags.length > 0 && (
                    <div className="suggestion-group">
                      <div className="suggestion-group-title">Hashtags</div>
                      {searchResults.hashtags.map((tag, idx) => (
                        <div
                          key={idx}
                          className="suggestion-item hashtag-suggestion"
                          onClick={() => handleSearchResultClick('hashtag', tag)}
                        >
                          <span className="hashtag-icon">#</span>
                          <div className="suggestion-info">
                            <div className="suggestion-name">{tag.hashtag}</div>
                            <div className="suggestion-count">{tag.postCount} posts</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                  
                  {/* Posts */}
                  {searchResults.posts.length > 0 && (
                    <div className="suggestion-group">
                      <div className="suggestion-group-title">Posts</div>
                      {searchResults.posts.slice(0, 3).map(post => (
                        <div
                          key={post._id}
                          className="suggestion-item post-suggestion"
                          onClick={() => handleSearchResultClick('post', post)}
                        >
                          {post.images?.[0] && (
                            <img 
                              src={post.images[0].url} 
                              alt="Post"
                              className="suggestion-post-img"
                            />
                          )}
                          <div className="suggestion-info">
                            <div className="suggestion-name">@{post.author?.username}</div>
                            <div className="suggestion-caption">
                              {post.caption?.substring(0, 50)}...
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Show tabs only when not searching */}
      {!searchQuery && (
        <div className="explore-tabs">
          <button
            className={`tab ${activeTab === 'posts' ? 'active' : ''}`}
            onClick={() => setActiveTab('posts')}
          >
            Posts
          </button>
          <button
            className={`tab ${activeTab === 'users' ? 'active' : ''}`}
            onClick={() => setActiveTab('users')}
          >
            Users
          </button>
          <button
            className={`tab ${activeTab === 'hashtags' ? 'active' : ''}`}
            onClick={() => setActiveTab('hashtags')}
          >
            Hashtags
          </button>
        </div>
      )}

      {loading ? (
        <div className="loading">Loading...</div>
      ) : (
        <div className="explore-content">
          {!searchQuery ? (
            <>
              {activeTab === 'posts' && (
                <div className="posts-grid">
                  {explorePosts.length > 0 ? (
                    <>
                      {explorePosts.map(post => (
                      <div key={post._id} className="post-tile" onClick={() => handlePostClick(post._id)}>
                        {post.images && post.images[0] && (
                          <img 
                            src={post.images[0].url} 
                            alt="Post"
                            onError={(e) => {
                              e.target.src = 'https://via.placeholder.com/300';
                            }}
                          />
                        )}
                        <div className="post-tile-overlay">
                          <span><FiHeart size={18} /> {post.likeCount || 0}</span>
                          <span><FiMessageCircle size={18} /> {post.commentCount || 0}</span>
                        </div>
                      </div>
                    ))}
                      <div ref={postsObserverRef} className="posts-sentinel" />
                      {loadingMore && <div className="loading-more">Loading more posts...</div>}
                    </>
                  ) : (
                    <EmptyState type="posts" />
                  )}
                </div>
              )}

              {activeTab === 'users' && (
                <div className="users-list">
                  {suggestedUsers.length > 0 ? (
                    suggestedUsers.map(user => {
                      const isFollowing = followingStatus[user._id] || false;
                      return (
                        <div
                          key={user._id}
                          className="user-card"
                          onClick={() => goToUserProfile(user.username)}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              goToUserProfile(user.username);
                            }
                          }}
                        >
                          <img 
                            src={user.profilePhoto || 'https://via.placeholder.com/64'} 
                            alt={user.username}
                            className="user-avatar"
                            onError={(e) => {
                              e.target.src = 'https://via.placeholder.com/64';
                            }}
                          />
                          <h3>
                            {user.username}
                          </h3>
                          {user.bio && <p className="user-bio">{user.bio}</p>}
                          <p className="user-followers">{user.followerCount || 0} followers</p>
                          <button 
                            className={`follow-btn ${isFollowing ? 'following' : ''}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleFollowUser(user._id, isFollowing);
                            }}
                          >
                            {isFollowing ? 'Following' : 'Follow'}
                          </button>
                        </div>
                      );
                    })
                  ) : (
                    <EmptyState type="users" />
                  )}
                </div>
              )}

              {activeTab === 'hashtags' && (
                <div className="hashtags-list">
                  {trendingHashtags.length > 0 ? (
                    trendingHashtags.map((tag, idx) => (
                      <div key={idx} className="hashtag-card">
                        <h3>#{tag.hashtag}</h3>
                        <p>{tag.postCount || 0} posts</p>
                        <button 
                          className="view-btn"
                          onClick={() => window.location.href = `/explore?hashtag=${tag.hashtag}`}
                        >
                          View Posts
                        </button>
                      </div>
                    ))
                  ) : (
                    <EmptyState type="hashtags" />
                  )}
                </div>
              )}
            </>
          ) : (
            <div className="search-results">
              {searchResults.users.length === 0 && 
               searchResults.posts.length === 0 && 
               searchResults.hashtags.length === 0 ? (
                <EmptyState type="results" />
              ) : (
                <>
                  {searchResults.users.length > 0 && (
                    <div className="search-result-section">
                      <h2>Users</h2>
                      <div className="users-list">
                        {searchResults.users.map(user => (
                          <div key={user._id} className="user-card">
                            <img 
                              src={user.profilePhoto || 'https://via.placeholder.com/64'} 
                              alt={user.username}
                              className="user-avatar"
                              onError={(e) => {
                                e.target.src = 'https://via.placeholder.com/64';
                              }}
                            />
                            <h3>{user.username}</h3>
                            {user.bio && <p className="user-bio">{user.bio}</p>}
                            <p className="user-followers">{user.followerCount || 0} followers</p>
                            <button className="follow-btn">Follow</button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {searchResults.hashtags.length > 0 && (
                    <div className="search-result-section">
                      <h2>Hashtags</h2>
                      <div className="hashtags-list">
                        {searchResults.hashtags.map((tag, idx) => (
                          <div key={idx} className="hashtag-card">
                            <h3>#{tag.hashtag}</h3>
                            <p>{tag.postCount || 0} posts</p>
                            <button className="view-btn">View Posts</button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {searchResults.posts.length > 0 && (
                    <div className="search-result-section">
                      <h2>Posts</h2>
                      <div className="posts-grid">
                        {searchResults.posts.map(post => (
                          <div key={post._id} className="post-tile" onClick={() => handlePostClick(post._id)}>
                            {post.images && post.images[0] && (
                              <img 
                                src={post.images[0].url} 
                                alt="Post"
                                onError={(e) => {
                                  e.target.src = 'https://via.placeholder.com/300';
                                }}
                              />
                            )}
                            <div className="post-tile-overlay">
                              <span><FiHeart size={18} /> {post.likeCount || 0}</span>
                              <span><FiMessageCircle size={18} /> {post.commentCount || 0}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      )}

      {showPostModal && selectedPost && (
        <PostModal
          post={selectedPost}
          currentUser={currentUser}
          onClose={() => {
            setShowPostModal(false);
            setSelectedPost(null);
          }}
          onPostDeleted={(postId) => {
            setExplorePosts(prev => prev.filter(post => post._id !== postId));
            setSearchResults(prev => ({
              ...prev,
              posts: prev.posts.filter(post => post._id !== postId)
            }));
            setShowPostModal(false);
            setSelectedPost(null);
          }}
        />
      )}
    </div>
  );
}

export default Explore;

import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { FiMessageCircle, FiUserCheck, FiLayout, FiUser, FiSettings, FiX, FiHeart } from 'react-icons/fi';
import PostModal from '../components/PostModal';
import '../styles/Profile.css';

const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';
const API_BASE = API_URL.replace('/api', '');

function Profile({ currentUser }) {
  const { username } = useParams();
  const navigate = useNavigate();
  const [profile, setProfile] = useState(null);
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [stories, setStories] = useState([]);
  const [selectedStory, setSelectedStory] = useState(null);
  const [selectedPost, setSelectedPost] = useState(null);
  const [isFollowing, setIsFollowing] = useState(false);
  const [isOwnProfile, setIsOwnProfile] = useState(false);
  const [connectionsModal, setConnectionsModal] = useState({ open: false, type: 'followers', title: '' });
  const [connectionsList, setConnectionsList] = useState([]);
  const [connectionsLoading, setConnectionsLoading] = useState(false);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [settingsSaving, setSettingsSaving] = useState(false);
  const [settingsForm, setSettingsForm] = useState({
    displayName: '',
    bio: '',
    website: '',
    profilePhoto: ''
  });
  const [settingsPhotoPreview, setSettingsPhotoPreview] = useState('');
  const settingsPhotoInputRef = useRef(null);
  const token = localStorage.getItem('token');
  const headers = token ? { 'Authorization': `Bearer ${token}` } : {};
  const currentUserId = currentUser?._id || currentUser?.id;

  const checkFollowStatus = async (targetUserId) => {
    if (!targetUserId || !currentUserId || !token) return;

    try {
      const followResponse = await axios.get(`${API_URL}/users/${targetUserId}/is-following`, { headers });
      setIsFollowing(!!followResponse.data.isFollowing);
    } catch (error) {
      console.error('Error checking follow status:', error);
    }
  };

  // Fetch profile and determine if it's own profile
  useEffect(() => {
    if (currentUser && username) {
      const ownProfile = currentUser.username === username;
      setIsOwnProfile(ownProfile);
      if (ownProfile) {
        setIsFollowing(false);
      }
    }
  }, [currentUser, username]);

  useEffect(() => {
    const profileUserId = profile?._id || profile?.id;
    if (!profileUserId || !currentUserId || isOwnProfile) return;
    checkFollowStatus(profileUserId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile?._id, profile?.id, currentUserId, isOwnProfile, token]);

  useEffect(() => {
    if (!profile) return;

    setSettingsForm({
      displayName: profile.displayName || '',
      bio: profile.bio || '',
      website: profile.website || '',
      profilePhoto: profile.profilePhoto || ''
    });
    setSettingsPhotoPreview(profile.profilePhoto || '');
  }, [profile]);

  // Fetch profile, posts, and stories
  useEffect(() => {
    if (username) {
      fetchProfile(username);
      fetchStories(username);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [username]);

  const fetchProfile = async (profileUsername) => {
    try {
      setLoading(true);
      setError(null);
      const response = await axios.get(`${API_URL}/users/profile/${profileUsername}`, { headers });
      const userData = response.data.user || response.data;
      const resolvedProfileId = userData._id || userData.id;
      setProfile({ ...userData, _id: resolvedProfileId });
      
      // Check if following
      if (!resolvedProfileId) {
        setIsFollowing(false);
      } else if (!currentUserId || resolvedProfileId.toString() === currentUserId.toString()) {
        setIsFollowing(false);
      } else {
        await checkFollowStatus(resolvedProfileId);
      }
      
      const userId = resolvedProfileId;
      if (userId) {
        try {
          const postsResponse = await axios.get(`${API_URL}/posts/user/${userId}`, { headers });
          setPosts(postsResponse.data.posts || []);
        } catch (postsError) {
          setPosts([]);
        }
      }
    } catch (error) {
      console.error('Error fetching profile:', error);
      setError('User not found');
      setProfile(null);
      setPosts([]);
    } finally {
      setLoading(false);
    }
  };

  const fetchStories = async (profileUsername) => {
    try {
      const response = await axios.get(`${API_URL}/stories/user/${profileUsername}`, { headers });
      setStories(response.data.stories || []);
    } catch (error) {
      console.error('Error fetching stories:', error);
      setStories([]);
    }
  };

  const handleProfilePhotoUpdate = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('file', file);

    try {
      const token = localStorage.getItem('token');
      const response = await axios.post(`${API_URL}/upload/upload`, formData, {
        headers: { 'Authorization': `Bearer ${token}` }
      });

      setSettingsForm(prev => ({ ...prev, profilePhoto: response.data.url }));
      setSettingsPhotoPreview(response.data.url);
    } catch (error) {
      console.error('Error updating profile photo:', error);
      alert('Failed to update profile photo');
    }
  };

  const openSettings = () => {
    setSettingsModalOpen(true);
  };

  const closeSettings = () => {
    setSettingsModalOpen(false);
  };

  const handleSettingsChange = (e) => {
    const { name, value } = e.target;
    setSettingsForm(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();

    try {
      setSettingsSaving(true);
      const response = await axios.put(
        `${API_URL}/users/profile`,
        {
          displayName: settingsForm.displayName,
          bio: settingsForm.bio,
          website: settingsForm.website,
          profilePhoto: settingsForm.profilePhoto
        },
        { headers }
      );

      const updatedUser = response.data.user;
      setProfile(prev => ({
        ...prev,
        displayName: updatedUser.displayName,
        bio: updatedUser.bio,
        website: updatedUser.website,
        profilePhoto: updatedUser.profilePhoto
      }));

      if (currentUser && currentUser.username === profile?.username) {
        const storedUser = JSON.parse(localStorage.getItem('user') || '{}');
        localStorage.setItem('user', JSON.stringify({
          ...storedUser,
          displayName: updatedUser.displayName,
          bio: updatedUser.bio,
          website: updatedUser.website,
          profilePhoto: updatedUser.profilePhoto
        }));
      }

      setSettingsModalOpen(false);
    } catch (error) {
      console.error('Error saving profile settings:', error);
      alert(error.response?.data?.message || 'Failed to save profile settings');
    } finally {
      setSettingsSaving(false);
    }
  };

  const handleFollow = async () => {
    // Save original state for rollback
    const previousFollowingState = isFollowing;
    
    try {
      // Toggle state immediately for UX feedback
      setIsFollowing(!isFollowing);
      
      if (previousFollowingState) {
        // Currently following - so unfollow
        await axios.post(`${API_URL}/users/unfollow/${profile._id}`, {}, { headers });
      } else {
        // Not following - so follow
        await axios.post(`${API_URL}/users/follow/${profile._id}`, {}, { headers });
      }
      
      // Refresh profile to update follower count from server
      if (profile && username) {
        fetchProfile(username);
      }
    } catch (error) {
      console.error('Error toggling follow:', error);
      // Rollback state on error
      setIsFollowing(previousFollowingState);
      // Show better error message
      const errorMsg = error.response?.data?.message || 'Failed to update follow status. Please try again.';
      alert(errorMsg);
    }
  };

  const handleMessage = () => {
    if (profile) {
      navigate(`/messages`, { state: { startConversationWith: profile._id, userUsername: profile.username } });
    }
  };

  const handleDeactivateAccount = async () => {
    try {
      await axios.put(`${API_URL}/users/account/deactivate`, {}, { headers });
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = '/';
    } catch (error) {
      console.error('Error deactivating account:', error);
      alert(error.response?.data?.message || 'Failed to deactivate account');
    }
  };

  const handleDeleteAccount = async () => {
    try {
      await axios.delete(`${API_URL}/users/account`, { headers });
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = '/';
    } catch (error) {
      console.error('Error deleting account:', error);
      alert(error.response?.data?.message || 'Failed to delete account');
    }
  };

  const openConnections = async (type) => {
    if (!profile?._id) return;

    setConnectionsModal({
      open: true,
      type,
      title: type === 'followers' ? 'Followers' : 'Following'
    });
    setConnectionsLoading(true);
    setConnectionsList([]);

    try {
      const response = await axios.get(`${API_URL}/users/${profile._id}/${type}`, { headers });
      setConnectionsList(response.data[type] || []);
    } catch (error) {
      console.error(`Error loading ${type}:`, error);
      setConnectionsList([]);
    } finally {
      setConnectionsLoading(false);
    }
  };

  const closeConnections = () => {
    setConnectionsModal({ open: false, type: 'followers', title: '' });
    setConnectionsList([]);
  };

  const goToUserProfile = (userName) => {
    closeConnections();
    navigate(`/profile/${userName}`);
  };

  const currentStatusLabel = profile?.isActive ? 'Active' : 'Deactivated';

  const scrollToPosts = () => {
    document.getElementById('profile-posts-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const getStoryMediaUrl = (story) => {
    if (!story) return '';
    if (story.mediaUrl?.startsWith('http')) return story.mediaUrl;
    if (story.mediaUrl) return `${API_BASE}${story.mediaUrl}`;
    if (story.url?.startsWith('http')) return story.url;
    if (story.url) return `${API_BASE}${story.url}`;
    if (story.image?.startsWith('http')) return story.image;
    if (story.image) return `${API_BASE}${story.image}`;
    return '';
  };

  const isVideoStory = (story) => story?.mediaType === 'video';

  const StoryThumb = ({ story }) => {
    const src = getStoryMediaUrl(story);
    return isVideoStory(story) ? (
      <video src={src} muted playsInline preload="metadata" />
    ) : (
      <img src={src} alt="Story" />
    );
  };

  const handleOpenPost = (post) => {
    setSelectedPost(post);
  };

  const handleClosePost = () => {
    setSelectedPost(null);
  };

  const handlePostDeleted = (deletedPostId) => {
    setPosts(prev => prev.filter(post => post._id !== deletedPostId));
    setSelectedPost(null);
  };

  if (loading) {
    return (
      <div className="profile-page">
        <div className="loading-state">
          <div className="spinner"></div>
          <p>Loading profile...</p>
        </div>
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className="profile-page">
        <div className="error-state">
          <FiUser size={64} />
          <h2>User not found</h2>
          <p>The user you're looking for doesn't exist or has been deleted.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="profile-page">
      {settingsModalOpen && isOwnProfile && (
        <div className="settings-modal-overlay" onClick={closeSettings}>
          <div className="settings-modal" onClick={(e) => e.stopPropagation()}>
            <div className="settings-modal-header">
              <h3>Edit Profile</h3>
              <button className="settings-close-btn" onClick={closeSettings}>
                <FiX size={20} />
              </button>
            </div>

            <form className="settings-modal-body" onSubmit={handleSaveSettings}>
              <div className="settings-photo-row">
                <div className="settings-photo-ring">
                  <img
                    src={settingsPhotoPreview || profile?.profilePhoto || 'https://ui-avatars.com/api/?name=User&background=random&size=200'}
                    alt={profile?.username}
                  />
                </div>
                <div className="settings-photo-copy">
                  <strong>{profile?.username}</strong>
                  <p>Update your photo, name and bio from here.</p>
                  <button
                    type="button"
                    className="settings-photo-btn"
                    onClick={() => settingsPhotoInputRef.current?.click()}
                  >
                    Change photo
                  </button>
                  <input
                    ref={settingsPhotoInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleProfilePhotoUpdate}
                    style={{ display: 'none' }}
                  />
                </div>
              </div>

              <label className="settings-field">
                <span>Name</span>
                <input
                  type="text"
                  name="displayName"
                  value={settingsForm.displayName}
                  onChange={handleSettingsChange}
                  placeholder="Add your name"
                />
              </label>

              <label className="settings-field">
                <span>Bio</span>
                <textarea
                  name="bio"
                  value={settingsForm.bio}
                  onChange={handleSettingsChange}
                  placeholder="Tell people about yourself"
                  maxLength={150}
                />
                <div className="field-hint">{settingsForm.bio.length}/150</div>
              </label>

              <label className="settings-field">
                <span>Website</span>
                <input
                  type="text"
                  name="website"
                  value={settingsForm.website}
                  onChange={handleSettingsChange}
                  placeholder="Add website link"
                />
              </label>

              <div className="account-status-card">
                <div>
                  <span className="account-status-label">Account status</span>
                  <strong className={`account-status-value ${profile?.isActive ? 'active' : 'inactive'}`}>
                    {currentStatusLabel}
                  </strong>
                </div>
                <p>Manage your account visibility and removal from here.</p>
                <div className="account-status-actions">
                  <button type="button" className="owner-action-btn neutral-btn" onClick={handleDeactivateAccount}>
                    Deactivate
                  </button>
                  <button type="button" className="owner-action-btn delete-btn" onClick={handleDeleteAccount}>
                    Delete
                  </button>
                </div>
              </div>

              <div className="settings-modal-actions">
                <button type="button" className="owner-action-btn neutral-btn" onClick={closeSettings}>
                  Cancel
                </button>
                <button type="submit" className="owner-action-btn save-btn" disabled={settingsSaving}>
                  {settingsSaving ? 'Saving...' : 'Save changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {connectionsModal.open && (
        <div className="connections-modal-overlay" onClick={closeConnections}>
          <div className="connections-modal" onClick={(e) => e.stopPropagation()}>
            <div className="connections-modal-header">
              <h3>{connectionsModal.title}</h3>
              <button className="connections-close-btn" onClick={closeConnections}>
                <FiX size={20} />
              </button>
            </div>

            <div className="connections-modal-body">
              {connectionsLoading ? (
                <div className="connections-loading">Loading {connectionsModal.title.toLowerCase()}...</div>
              ) : connectionsList.length > 0 ? (
                connectionsList.map(user => (
                  <div key={user._id} className="connection-row" onClick={() => goToUserProfile(user.username)}>
                    <img
                      src={user.profilePhoto || 'https://ui-avatars.com/api/?name=User&background=random'}
                      alt={user.username}
                      className="connection-avatar"
                    />
                    <div className="connection-info">
                      <strong>{user.username}</strong>
                      {user.bio && <p>{user.bio}</p>}
                    </div>
                    <span className="connection-chevron">›</span>
                  </div>
                ))
              ) : (
                <div className="connections-empty">No {connectionsModal.type} yet</div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Story Viewer Modal */}
      {selectedStory && (
        <div className="story-viewer-overlay" onClick={() => setSelectedStory(null)}>
          <div className="story-viewer" onClick={(e) => e.stopPropagation()}>
            <button 
              className="story-close-btn"
              onClick={() => setSelectedStory(null)}
              title="Close"
            >
              <FiX size={24} />
            </button>
            {isVideoStory(selectedStory) ? (
              <video src={getStoryMediaUrl(selectedStory)} autoPlay muted controls playsInline />
            ) : (
              <img src={getStoryMediaUrl(selectedStory)} alt="Story" />
            )}
            <div className="story-info">
              <p>{selectedStory.author?.username || 'Story'}</p>
            </div>
          </div>
        </div>
      )}

      {selectedPost && (
        <PostModal
          post={selectedPost}
          currentUser={currentUser}
          onClose={handleClosePost}
          onPostDeleted={handlePostDeleted}
        />
      )}

      {/* Profile Header */}
      <div className="profile-header-section">
        <div className="profile-header-content">
          <div className="profile-avatar-wrapper">
            <img 
              src={profile?.profilePhoto || 'https://ui-avatars.com/api/?name=User&background=random'} 
              alt={profile?.username} 
              className="profile-avatar"
              onError={(e) => {
                e.target.src = 'https://ui-avatars.com/api/?name=User&background=random&size=200';
              }}
            />
            <div className="profile-avatar-ring"></div>
          </div>
          
          <div className="profile-info-section">
            <div className="profile-title-row">
              <div className="profile-name-stack">
                <div className="profile-name-row">
                  <h1>{profile?.displayName || profile?.username}</h1>
                  {profile?.isVerified && (
                    <span className="verified-badge" title="Verified">
                      <FiUserCheck size={16} />
                    </span>
                  )}
                </div>
                <p className="profile-handle">@{profile?.username}</p>
              </div>
              {isOwnProfile && (
                <div className="profile-owner-actions">
                  <button className="settings-btn" title="Settings" onClick={openSettings}>
                    <FiSettings size={20} />
                  </button>
                </div>
              )}
            </div>

            <div className="profile-stats">
              <button className="stat-item stat-button" type="button" onClick={scrollToPosts}>
                <span className="stat-value">{posts.length}</span>
                <span className="stat-label">posts</span>
              </button>
              <button className="stat-item stat-button" type="button" onClick={() => openConnections('followers')}>
                <span className="stat-value">{profile?.followerCount || 0}</span>
                <span className="stat-label">followers</span>
              </button>
              <button className="stat-item stat-button" type="button" onClick={() => openConnections('following')}>
                <span className="stat-value">{profile?.followingCount || 0}</span>
                <span className="stat-label">following</span>
              </button>
            </div>

            {profile?.bio && (
              <p className="profile-bio">{profile.bio}</p>
            )}

            {profile?.website && (
              <a href={profile.website} className="profile-website" target="_blank" rel="noopener noreferrer">
                {profile.website}
              </a>
            )}

            {!isOwnProfile && (
              <div className="profile-actions profile-actions-compact">
                <button className="action-btn primary-btn" onClick={handleFollow}>
                  <FiUserCheck size={18} />
                  {isFollowing ? 'Following' : 'Follow'}
                </button>
                <button className="action-btn" onClick={handleMessage}>
                  <FiMessageCircle size={18} />
                  Message
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Stories Carousel - Only show if there are stories */}
      {stories && stories.length > 0 && (
        <div className="stories-section">
          <h3>Stories</h3>
          <div className="stories-carousel">
            {stories.map(story => (
              <div 
                key={story._id || story.id} 
                className="story-item"
                onClick={() => setSelectedStory(story)}
              >
                <div className="story-thumbnail">
                  <StoryThumb story={story} />
                  <div className="story-gradient"></div>
                </div>
                <p className="story-name">{story.author?.username || 'Story'}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Posts Section */}
      <div className="posts-section" id="profile-posts-section">
        <div className="section-header">
          <FiLayout size={18} />
          <span>Posts</span>
        </div>

        {posts.length > 0 ? (
          <div className="posts-grid">
            {posts.map(post => (
              <div
                key={post._id}
                className="post-item"
                onClick={() => handleOpenPost(post)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleOpenPost(post);
                  }
                }}
              >
                <div className="post-media">
                  {post.images && post.images[0] ? (
                    <img 
                      src={post.images[0].url} 
                      alt="Post"
                      onError={(e) => {
                        e.target.src = 'https://via.placeholder.com/300?text=Image';
                      }}
                    />
                  ) : post.video ? (
                    <video 
                      src={post.video.url}
                      onError={(e) => {
                        e.target.style.display = 'none';
                        e.target.parentElement.style.background = '#f0f0f0';
                      }}
                    />
                  ) : (
                    <div className="post-placeholder">No media</div>
                  )}
                </div>
                <div className="post-stats-overlay">
                  <span><FiHeart size={16} /> {post.likeCount || 0}</span>
                  <span><FiMessageCircle size={16} /> {post.commentCount || 0}</span>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="empty-state">
            <div className="empty-icon"><FiLayout size={48} /></div>
            <h3>No posts yet</h3>
            <p>{profile?.username} hasn't shared any posts yet</p>
          </div>
        )}
      </div>
    </div>
  );
}

export default Profile;

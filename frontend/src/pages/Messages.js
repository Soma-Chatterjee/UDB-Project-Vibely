import React, { useState, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { FiX, FiPaperclip, FiMessageCircle, FiSend, FiUsers, FiRefreshCw, FiArrowLeft } from 'react-icons/fi';
import '../styles/Messages.css';

const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';

function Messages({ currentUser }) {
  const location = useLocation();
  const navigate = useNavigate();
  const [conversations, setConversations] = useState([]);
  const [selectedConversation, setSelectedConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [messageText, setMessageText] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [showSearch, setShowSearch] = useState(false);
  const [loading, setLoading] = useState(true);
  const [sendingMessage, setSendingMessage] = useState(false);
  const [attachmentFile, setAttachmentFile] = useState(null);
  const [attachmentPreview, setAttachmentPreview] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [showMobileCta, setShowMobileCta] = useState(true);
  const messagesEndRef = useRef(null);
  const attachmentInputRef = useRef(null);
  const conversationsListRef = useRef(null);
  const lastListScrollTopRef = useRef(0);
  const [pendingUserId, setPendingUserId] = useState(location.state?.startConversationWith || null);
  const currentUserId = currentUser?._id || currentUser?.id || null;

  const token = localStorage.getItem('token');
  const headers = token ? { 'Authorization': `Bearer ${token}` } : {};

  // Fetch conversations on mount
  useEffect(() => {
    fetchConversations();
    // Poll for new messages every 2 seconds
    const interval = setInterval(fetchConversations, 2000);
    return () => clearInterval(interval);
  }, []);

  // Auto-select conversation with specific user if passed via state
  useEffect(() => {
    if (!pendingUserId || conversations.length === 0) return;

    const existingConversation = conversations.find(conv => 
      conv.otherParticipant && 
      (conv.otherParticipant._id === pendingUserId || conv.otherParticipant._id?.toString() === pendingUserId?.toString())
    );

    if (existingConversation) {
      setSelectedConversation(existingConversation);
      setPendingUserId(null);
      return;
    }

    handleStartConversation(pendingUserId).then(() => setPendingUserId(null));
  }, [conversations, pendingUserId]);

  // Fetch messages when conversation selected
  useEffect(() => {
    if (selectedConversation) {
      fetchMessages(selectedConversation._id);
      // Mark as read
      markConversationAsRead(selectedConversation._id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedConversation]);

  // Scroll to bottom when messages change
  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  useEffect(() => {
    if (!messageText.trim()) {
      setIsTyping(false);
      return;
    }

    setIsTyping(true);
    const timeout = setTimeout(() => setIsTyping(false), 1200);
    return () => clearTimeout(timeout);
  }, [messageText]);

  useEffect(() => {
    const listNode = conversationsListRef.current;
    if (!listNode || typeof window === 'undefined') return;

    const handleListScroll = () => {
      if (!window.matchMedia('(max-width: 768px)').matches) {
        setShowMobileCta(false);
        return;
      }

      const currentTop = listNode.scrollTop;
      const previousTop = lastListScrollTopRef.current;
      const scrollingDown = currentTop > previousTop + 8;
      const scrollingUp = currentTop < previousTop - 8;

      if (currentTop < 30 || scrollingUp) {
        setShowMobileCta(true);
      } else if (scrollingDown) {
        setShowMobileCta(false);
      }

      lastListScrollTopRef.current = currentTop;
    };

    handleListScroll();
    listNode.addEventListener('scroll', handleListScroll);
    return () => listNode.removeEventListener('scroll', handleListScroll);
  }, [conversations.length]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const formatTime = (value) => {
    if (!value) return '';
    return new Date(value).toLocaleTimeString([], {
      hour: 'numeric',
      minute: '2-digit'
    });
  };

  const getAttachmentType = (file) => {
    if (!file) return '';
    if (file.type.startsWith('image/')) return 'image';
    if (file.type.startsWith('video/')) return 'video';
    return 'file';
  };

  const getAttachmentLabel = (file) => {
    if (!file) return 'Attachment';
    if (file.type.startsWith('image/')) return 'Photo';
    if (file.type.startsWith('video/')) return 'Video';
    return 'File';
  };

  const fetchConversations = async () => {
    try {
      const response = await axios.get(`${API_URL}/messages/conversations`, { headers });
      setConversations(response.data.conversations || []);
      setLoading(false);
    } catch (error) {
      console.error('Error fetching conversations:', error);
      setLoading(false);
    }
  };

  const fetchMessages = async (conversationId) => {
    try {
      const response = await axios.get(
        `${API_URL}/messages/conversations/${conversationId}/messages?limit=100`,
        { headers }
      );
      setMessages(response.data.messages || []);
    } catch (error) {
      console.error('Error fetching messages:', error);
      setMessages([]);
    }
  };

  const markConversationAsRead = async (conversationId) => {
    try {
      await axios.put(`${API_URL}/messages/conversations/${conversationId}/read`, {}, { headers });
    } catch (error) {
      console.error('Error marking as read:', error);
    }
  };

  const handleSearchUsers = async (query) => {
    setSearchQuery(query);

    if (query.trim().length < 2) {
      setSearchResults([]);
      return;
    }

    try {
      const response = await axios.get(`${API_URL}/messages/search?q=${query}`, { headers });
      setSearchResults(response.data.users || []);
    } catch (error) {
      console.error('Error searching users:', error);
      setSearchResults([]);
    }
  };

  const handleStartConversation = async (userId) => {
    try {
      const response = await axios.post(`${API_URL}/messages/conversations/start/${userId}`, {}, { headers });
      const newConversation = response.data.conversation;
      
      // Add to conversations list if not already there
      const exists = conversations.find(c => c._id === newConversation._id);
      if (!exists) {
        setConversations([newConversation, ...conversations]);
      }
      
      setSelectedConversation(newConversation);
      setSearchQuery('');
      setSearchResults([]);
      setShowSearch(false);

      return newConversation;
    } catch (error) {
      console.error('Error starting conversation:', error);
      return null;
    }
  };

  const handleAttachmentPick = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setAttachmentFile(file);

    const reader = new FileReader();
    reader.onloadend = () => setAttachmentPreview(reader.result || '');
    reader.readAsDataURL(file);
  };

  const clearAttachment = () => {
    setAttachmentFile(null);
    setAttachmentPreview('');
    if (attachmentInputRef.current) {
      attachmentInputRef.current.value = '';
    }
  };

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if ((!messageText.trim() && !attachmentFile) || !selectedConversation) return;

    setSendingMessage(true);
    try {
      let attachmentUrl = '';
      let attachmentType = '';
      let attachmentName = '';

      if (attachmentFile) {
        const uploadFormData = new FormData();
        uploadFormData.append('file', attachmentFile);

        const uploadResponse = await axios.post(`${API_URL}/upload/upload`, uploadFormData, {
          headers: {
            ...headers,
            'Content-Type': 'multipart/form-data'
          }
        });

        attachmentUrl = uploadResponse.data.url;
        attachmentType = getAttachmentType(attachmentFile);
        attachmentName = attachmentFile.name;
      }

      const response = await axios.post(
        `${API_URL}/messages/conversations/${selectedConversation._id}/messages`,
        {
          content: messageText,
          recipientId: selectedConversation.otherParticipant._id,
          attachmentUrl,
          attachmentType,
          attachmentName
        },
        { headers }
      );

      setMessages([...messages, response.data.message]);
      setMessageText('');
      clearAttachment();
      
      // Update conversation
      fetchConversations();
    } catch (error) {
      console.error('Error sending message:', error);
    } finally {
      setSendingMessage(false);
    }
  };

  const openParticipantProfile = () => {
    const profileUsername = selectedConversation?.otherParticipant?.username;
    if (profileUsername) {
      navigate(`/profile/${profileUsername}`);
    }
  };

  const refreshConversation = async () => {
    if (!selectedConversation?._id) return;
    await fetchConversations();
    await fetchMessages(selectedConversation._id);
    await markConversationAsRead(selectedConversation._id);
  };

  const filteredConversations = conversations.filter(conv =>
    conv.otherParticipant?.username?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const sortedConversations = [...filteredConversations].sort((a, b) => {
    const aTime = a.lastMessageAt ? new Date(a.lastMessageAt).getTime() : 0;
    const bTime = b.lastMessageAt ? new Date(b.lastMessageAt).getTime() : 0;
    return bTime - aTime;
  });

  if (loading) {
    return (
      <div className="messages-container">
        <div className="messages-loading">Loading messages...</div>
      </div>
    );
  }

  return (
    <div className={`messages-container ${selectedConversation ? 'mobile-chat-active' : 'mobile-list-active'}`}>
      {/* Sidebar */}
      <div className="messages-sidebar">
        <div className="messages-header">
          <h2>Messages</h2>
          <button className="new-message-btn" onClick={() => setShowSearch(!showSearch)}>
            ✏️
          </button>
        </div>

        <div className="messages-search">
          <input
            type="text"
            placeholder="Search conversations..."
            value={searchQuery}
            onChange={(e) => handleSearchUsers(e.target.value)}
            onClick={() => setShowSearch(true)}
          />
          {searchQuery && (
            <button 
              className="clear-search" 
              onClick={() => {
                setSearchQuery('');
                setSearchResults([]);
              }}
              title="Clear"
            >
              <FiX size={20} />
            </button>
          )}
        </div>

        {/* Search Results */}
        {showSearch && searchResults.length > 0 && (
          <div className="search-results-dropdown">
            {searchResults.map(user => (
              <div
                key={user._id}
                className="search-result-item"
                onClick={() => handleStartConversation(user._id)}
              >
                <img 
                  src={user.profilePhoto || 'https://ui-avatars.com/api/?name=User'} 
                  alt={user.username}
                  className="search-result-avatar"
                />
                <div className="search-result-info">
                  <div className="search-result-username">{user.username}</div>
                  {user.bio && <div className="search-result-bio">{user.bio.substring(0, 40)}</div>}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Conversations List */}
        <div className="conversations-list" ref={conversationsListRef}>
          {sortedConversations.length > 0 ? (
            sortedConversations.map(conv => (
              <div
                key={conv._id}
                className={`conversation-item ${selectedConversation?._id === conv._id ? 'active' : ''}`}
                onClick={() => setSelectedConversation(conv)}
              >
                <div className="conversation-avatar-wrapper">
                  <img 
                    src={conv.otherParticipant?.profilePhoto || 'https://ui-avatars.com/api/?name=User'} 
                    alt={conv.otherParticipant?.username}
                    className="conversation-avatar"
                  />
                </div>
                <div className="conversation-info">
                  <div className="conversation-name">{conv.otherParticipant?.username}</div>
                  <div className="conversation-last-message">
                    {conv.lastMessage?.content ? `${conv.lastMessage.content.substring(0, 34)}${conv.lastMessage.content.length > 34 ? '...' : ''}` : 'No messages yet'}
                  </div>
                </div>
                <div className="conversation-meta">
                  {conv.lastMessageAt && (
                    <div className="conversation-time">{formatTime(conv.lastMessageAt)}</div>
                  )}
                  {conv.unreadCount > 0 && (
                    <div className="unread-badge">{conv.unreadCount}</div>
                  )}
                </div>
              </div>
            ))
          ) : (
            <div className="empty-conversations">
              <p>No conversations yet</p>
              <button 
                className="start-conversation-btn"
                onClick={() => setShowSearch(true)}
              >
                Start a conversation
              </button>
            </div>
          )}
        </div>

        <button
          type="button"
          className={`mobile-new-chat-cta ${showMobileCta && !showSearch ? 'visible' : 'hidden'}`}
          onClick={() => setShowSearch(true)}
        >
          <FiMessageCircle size={16} />
          New message
        </button>
      </div>

      {/* Chat Area */}
      <div className="messages-chat">
        {selectedConversation ? (
          <>
            {/* Chat Header */}
            <div className="chat-header">
              <div className="chat-user-info">
                <button
                  type="button"
                  className="mobile-back-btn"
                  onClick={() => setSelectedConversation(null)}
                  title="Back to conversations"
                >
                  <FiArrowLeft size={18} />
                </button>
                <img 
                  src={selectedConversation.otherParticipant?.profilePhoto || 'https://ui-avatars.com/api/?name=User'} 
                  alt={selectedConversation.otherParticipant?.username}
                />
                <div>
                  <h3>{selectedConversation.otherParticipant?.username}</h3>
                  <p>{selectedConversation.otherParticipant?.isActive ? 'Active now' : 'Recently active'}</p>
                </div>
              </div>
              <div className="chat-actions">
                <button className="chat-action-btn" title="Open profile" onClick={openParticipantProfile}>
                  <FiUsers size={18} />
                </button>
                <button className="chat-action-btn" title="Refresh chat" onClick={refreshConversation}>
                  <FiRefreshCw size={18} />
                </button>
                <button className="chat-action-btn" title="Start new chat" onClick={() => setShowSearch(true)}>
                  <FiMessageCircle size={18} />
                </button>
              </div>
            </div>

            {/* Messages */}
            <div className="messages-content">
              {messages.map(msg => (
                <div key={msg._id} className={`message ${msg.sender?._id === currentUserId ? 'own' : 'other'}`}>
                  {msg.sender?._id !== currentUserId && (
                    <img 
                      src={msg.sender.profilePhoto || 'https://ui-avatars.com/api/?name=User'} 
                      alt=""
                      className="message-avatar"
                    />
                  )}
                  <div className="message-bubble">
                      {msg.attachmentUrl && (
                        <div className="message-attachment">
                          {msg.attachmentType === 'video' ? (
                            <video src={`${API_URL.replace('/api', '')}${msg.attachmentUrl}`} controls />
                          ) : msg.attachmentType === 'image' ? (
                            <img src={`${API_URL.replace('/api', '')}${msg.attachmentUrl}`} alt={msg.attachmentName || 'Attachment'} />
                          ) : (
                            <a href={`${API_URL.replace('/api', '')}${msg.attachmentUrl}`} target="_blank" rel="noreferrer">
                              {msg.attachmentName || 'Open attachment'}
                            </a>
                          )}
                        </div>
                      )}
                    <span className="message-text">{msg.content}</span>
                    <span className="message-time">{formatTime(msg.createdAt)}</span>
                      {msg.sender?._id === currentUserId && (
                        <span className="message-receipt">{msg.isRead ? 'Seen' : 'Sent'}</span>
                      )}
                  </div>
                </div>
              ))}
              <div ref={messagesEndRef} />
            </div>

              {isTyping && messageText.trim() && (
                <div className="typing-indicator">You are typing...</div>
              )}

            {/* Message Input */}
            <form className="message-input-form" onSubmit={handleSendMessage}>
                <button
                  type="button"
                  className="attach-btn"
                  onClick={() => attachmentInputRef.current?.click()}
                  title="Attach photo or video"
                >
                  <FiPaperclip size={18} />
                </button>
                <input
                  ref={attachmentInputRef}
                  type="file"
                  accept="image/*,video/*"
                  onChange={handleAttachmentPick}
                  className="attachment-input"
                />
              <input
                type="text"
                value={messageText}
                onChange={(e) => setMessageText(e.target.value)}
                placeholder="Aa"
                className="message-input"
                disabled={sendingMessage}
              />
                {attachmentPreview && (
                  <div className="attachment-preview">
                    <div className="attachment-preview-label">
                      {attachmentFile ? getAttachmentLabel(attachmentFile) : 'Attachment'}
                    </div>
                    <button type="button" className="attachment-remove" onClick={clearAttachment}>×</button>
                    {attachmentFile?.type.startsWith('image/') ? (
                      <img src={attachmentPreview} alt="Attachment preview" />
                    ) : (
                      <video src={attachmentPreview} />
                    )}
                  </div>
                )}
              <button 
                type="submit" 
                className="send-btn"
                  disabled={(!messageText.trim() && !attachmentFile) || sendingMessage}
              >
                  <FiSend size={18} />
              </button>
            </form>

              <div className="chat-info-panel">
                <div className="chat-info-card">
                  <img
                    src={selectedConversation.otherParticipant?.profilePhoto || 'https://ui-avatars.com/api/?name=User'}
                    alt={selectedConversation.otherParticipant?.username}
                  />
                  <h4>{selectedConversation.otherParticipant?.username}</h4>
                  <p>{selectedConversation.otherParticipant?.bio || 'No bio yet'}</p>
                  <div className="chat-info-stats">
                    <div>
                      <strong>{selectedConversation.unreadCount || 0}</strong>
                      <span>Unread</span>
                    </div>
                    <div>
                      <strong>{messages.length}</strong>
                      <span>Msgs</span>
                    </div>
                  </div>
                  <div className="chat-info-actions">
                    <button type="button" onClick={openParticipantProfile}><FiUsers size={14} /> Profile</button>
                    <button type="button" onClick={refreshConversation}><FiRefreshCw size={14} /> Refresh</button>
                  </div>
                </div>
              </div>
          </>
        ) : (
          <div className="no-conversation">
            <div className="no-conversation-icon"><FiMessageCircle size={48} /></div>
            <h3>Your messages</h3>
            <p>Send private photos and messages to a friend.</p>
          </div>
        )}
      </div>
    </div>
  );
}

export default Messages;

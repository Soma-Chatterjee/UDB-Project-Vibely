import React, { useState, useRef } from 'react';
import axios from 'axios';
import { FiX, FiImage, FiMapPin, FiHash } from 'react-icons/fi';
import '../styles/CreatePost.css';

const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';

function CreatePost({ currentUser }) {
  const [formData, setFormData] = useState({
    caption: '',
    location: '',
    hashtags: ''
  });
  const [files, setFiles] = useState([]);
  const [filePreviews, setFilePreviews] = useState([]);
  const [uploadedFileIds, setUploadedFileIds] = useState([]);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');
  const fileInputRef = useRef(null);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleFileChange = async (e) => {
    const selectedFiles = Array.from(e.target.files);
    if (selectedFiles.length === 0) return;

    // Reset error state
    setError('');

    // Validate file types
    const validImageTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
    const validAudioTypes = ['audio/mpeg', 'audio/wav', 'audio/ogg', 'audio/mp3'];
    const validVideoTypes = ['video/mp4', 'video/webm', 'video/ogg', 'video/quicktime'];

    const isValidType = (fileType) => {
      return validImageTypes.includes(fileType) ||
             validAudioTypes.includes(fileType) ||
             validVideoTypes.includes(fileType);
    };

    const getMediaType = (fileType) => {
      if (validImageTypes.includes(fileType)) return 'image';
      if (validAudioTypes.includes(fileType)) return 'audio';
      if (validVideoTypes.includes(fileType)) return 'video';
      return 'unknown';
    };

    // Check file types first
    for (const file of selectedFiles) {
      if (!isValidType(file.type)) {
        setError(`❌ "${file.name}" is not a valid file type. Please upload images, audio, or video files only.`);
        return;
      }
    }

    // For video files, check duration
    for (const file of selectedFiles) {
      if (getMediaType(file.type) === 'video') {
        try {
          const duration = await getVideoDuration(file);
          if (duration > 30) {
            setError(`❌ "${file.name}" is too long. Videos must be 30 seconds or less. (Duration: ${Math.round(duration)}s)`);
            return;
          }
        } catch (err) {
          console.error('Error checking video duration:', err);
          // Continue anyway if we can't determine duration
        }
      }
    }

    // If all validations pass, upload the files
    setUploading(true);
    try {
      const token = localStorage.getItem('token');
      
      for (const file of selectedFiles) {
        const formDataUpload = new FormData();
        formDataUpload.append('file', file);

        const uploadRes = await axios.post(`${API_URL}/upload/upload`, formDataUpload, {
          headers: {
            'Authorization': `Bearer ${token}`
          }
        });

        setFiles(prev => [...prev, file]);
        setFilePreviews(prev => [...prev, uploadRes.data.url]);
        setUploadedFileIds(prev => [...prev, uploadRes.data.fileId]);
      }
      
      setSuccess(`✅ ${selectedFiles.length} file(s) uploaded successfully!`);
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError('❌ Failed to upload file(s). Please try again.');
      console.error('Upload error:', err);
    } finally {
      setUploading(false);
    }
  };

  // Helper function to get video duration
  const getVideoDuration = (file) => {
    return new Promise((resolve, reject) => {
      const video = document.createElement('video');
      const objectUrl = URL.createObjectURL(file);
      
      video.addEventListener('loadedmetadata', () => {
        URL.revokeObjectURL(objectUrl);
        resolve(video.duration);
      });
      
      video.addEventListener('error', () => {
        URL.revokeObjectURL(objectUrl);
        reject(new Error('Could not load video'));
      });
      
      video.src = objectUrl;
    });
  };

  const removeFile = (index) => {
    setFiles(files.filter((_, i) => i !== index));
    setFilePreviews(filePreviews.filter((_, i) => i !== index));
    setUploadedFileIds(uploadedFileIds.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSuccess('');

    try {
      const token = localStorage.getItem('token');
      if (!token) {
        setError('Please log in first');
        setLoading(false);
        return;
      }

      if (!formData.caption.trim()) {
        setError('Please add a caption');
        setLoading(false);
        return;
      }

      if (filePreviews.length === 0) {
        setError('Please add at least one photo or video');
        setLoading(false);
        return;
      }

      const hashtags = formData.hashtags
        .split(',')
        .map(tag => tag.trim().toLowerCase().replace(/^#/, ''))
        .filter(tag => tag);

      const postData = {
        caption: formData.caption,
        location: formData.location,
        hashtags: hashtags,
        images: uploadedFileIds.map(fileId => ({
          url: `${API_URL}/upload/file/${fileId}`,
          cloudinaryId: fileId
        }))
      };

      await axios.post(`${API_URL}/posts/create`, postData, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });
      
      setSuccess('✓ Post created successfully! 🎉');
      setFormData({ caption: '', location: '', hashtags: '' });
      setFiles([]);
      setFilePreviews([]);
      setUploadedFileIds([]);
      
      setTimeout(() => {
        setSuccess('');
        window.location.href = '/';
      }, 2000);
    } catch (err) {
      setError(err.response?.data?.message || 'Error creating post');
      console.error('Error:', err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="create-post-container">
      <div className="create-post-card">
        <h1>Create New Post</h1>
        <p className="subtitle">Share your moment with the world</p>

        {error && <div className="error-message">{error}</div>}
        {success && <div className="success-message">{success}</div>}

        <form onSubmit={handleSubmit} className="create-form">
          {/* File Upload */}
          <div className="form-group">
            <label className="upload-label">
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept="image/*,audio/*,video/*"
                onChange={handleFileChange}
                className="file-input"
                disabled={uploading}
              />
              <div className={`upload-area ${uploading ? 'uploading' : ''}`}>
                <FiImage size={48} className="upload-icon" />
                {uploading ? (
                  <>
                    <h3>Uploading...</h3>
                    <p>Please wait while we upload your files</p>
                  </>
                ) : (
                  <>
                    <h3>Upload Photos or Videos</h3>
                    <p>Click to select or drag and drop</p>
                  </>
                )}
              </div>
            </label>

            {filePreviews.length > 0 && (
              <div className="preview-container">
                <p className="preview-label">✓ {filePreviews.length} file(s) uploaded</p>
                <div className="preview-images">
                  {filePreviews.map((preview, idx) => (
                    <div key={idx} className="preview-item">
                      {files[idx]?.type.startsWith('image') ? (
                        <img src={preview} alt={`Preview ${idx + 1}`} />
                      ) : (
                        <video src={preview} />
                      )}
                      <button
                        type="button"
                        className="remove-btn"
                        onClick={() => removeFile(idx)}
                      >
                        <FiX size={18} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Caption */}
          <div className="form-group">
            <label htmlFor="caption">Caption *</label>
            <textarea
              id="caption"
              name="caption"
              value={formData.caption}
              onChange={handleChange}
              placeholder="Write a caption for your post..."
              maxLength="2200"
              rows="5"
              className="caption-input"
            />
            <div className="input-footer">
              <small className="char-count">{formData.caption.length}/2200 characters</small>
            </div>
          </div>

          {/* Location */}
          <div className="form-group">
            <label htmlFor="location">
              <FiMapPin className="label-icon" />
              Location (Optional)
            </label>
            <input
              id="location"
              type="text"
              name="location"
              value={formData.location}
              onChange={handleChange}
              placeholder="e.g., New York City, USA"
              className="location-input"
            />
          </div>

          {/* Hashtags */}
          <div className="form-group">
            <label htmlFor="hashtags">
              <FiHash className="label-icon" />
              Hashtags (Optional)
            </label>
            <input
              id="hashtags"
              type="text"
              name="hashtags"
              value={formData.hashtags}
              onChange={handleChange}
              placeholder="travel, photography, sunset (comma separated)"
              className="hashtags-input"
            />
          </div>

          {/* Submit Button */}
          <button 
            type="submit" 
            className="submit-btn"
            disabled={loading || !formData.caption.trim() || filePreviews.length === 0}
          >
            {loading ? 'Creating Post...' : '✓ Create Post'}
          </button>
        </form>
      </div>
    </div>
  );
}

export default CreatePost;

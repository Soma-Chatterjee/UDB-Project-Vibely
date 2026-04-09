import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import { FiMail, FiLock, FiUser, FiArrowRight, FiEye, FiEyeOff } from 'react-icons/fi';
import '../styles/Auth.css';

const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';

// Password strength validation
const STRONG_PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&#^])[A-Za-z\d@$!%*?&#^]{8,}$/;

const getPasswordStrength = (password) => {
  if (!password) return { strength: 0, color: 'gray', text: 'No password' };
  if (password.length < 8) return { strength: 1, color: '#ef4444', text: 'Weak' };
  
  let strength = 1;
  if (/[a-z]/.test(password)) strength++;
  if (/[A-Z]/.test(password)) strength++;
  if (/\d/.test(password)) strength++;
  if (/[@$!%*?&#^]/.test(password)) strength++;
  
  const strengthLevels = {
    1: { color: '#ef4444', text: 'Weak' },
    2: { color: '#f97316', text: 'Fair' },
    3: { color: '#eab308', text: 'Good' },
    4: { color: '#84cc16', text: 'Strong' },
    5: { color: '#22c55e', text: 'Very Strong' }
  };
  
  return { strength, color: strengthLevels[strength].color, text: strengthLevels[strength].text };
};

function Auth({ setToken }) {
  const navigate = useNavigate();
  const [isLogin, setIsLogin] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  
  const [formData, setFormData] = useState({
    username: '',
    email: '',
    password: '',
    confirmPassword: ''
  });

  // Check if already logged in - prevent accessing auth page when logged in
  useEffect(() => {
    const token = localStorage.getItem('token');
    if (token) {
      // User is already logged in, redirect to home
      navigate('/');
    }
  }, [navigate]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setLoading(true);

    try {
      if (isLogin) {
        // Login
        const response = await axios.post(`${API_URL}/auth/login`, {
          email: formData.email,
          password: formData.password
        });
        
        setSuccess('Login successful! Redirecting...');
        
        setTimeout(() => {
          setToken(response.data.token, response.data.user);
        }, 1000);
      } else {
        // Register
        if (formData.password !== formData.confirmPassword) {
          setError('Passwords do not match');
          setLoading(false);
          return;
        }

        if (!STRONG_PASSWORD_REGEX.test(formData.password)) {
          setError('Password must be at least 8 characters and include uppercase, lowercase, number, and special character (@$!%*?&#^)');
          setLoading(false);
          return;
        }

        const response = await axios.post(`${API_URL}/auth/register`, {
          username: formData.username,
          email: formData.email,
          password: formData.password
        });
        
        setSuccess('Account created! Redirecting...');
        
        setTimeout(() => {
          setToken(response.data.token, response.data.user);
        }, 1000);
      }
    } catch (err) {
      const errorMsg = err.response?.data?.message || err.response?.data?.errors?.[0]?.msg || 'An error occurred';
      setError(errorMsg);
    } finally {
      setLoading(false);
    }
  };

  const passwordStrength = getPasswordStrength(formData.password);

  return (
    <div className="auth-container">
      <div className="auth-wrapper">
        {/* Left Side - Visual */}
        <div className="auth-visual">
          <div className="visual-content">
            <div className="visual-logo-background">
              <img src="/logo.png" alt="Vibely Logo" />
            </div>
          </div>
        </div>

        {/* Right Side - Form */}
        <div className="auth-form-wrapper">
          <div className="auth-form-container">
            {/* Logo for mobile */}
            <div className="mobile-logo">
              <img src="/logo.png" alt="Vibely Logo" />
              <h1>Vibely</h1>
            </div>

            {/* Form */}
            <form className="auth-form" onSubmit={handleSubmit}>
              <div className="form-header">
                <h3>{isLogin ? 'Log in' : 'Sign Up'}</h3>
                {isLogin && <p className="form-subtext">to see photos and videos from your friends</p>}
              </div>

              {/* Error Message */}
              {error && (
                <div className="alert alert-error">
                  <span>{error}</span>
                </div>
              )}

              {/* Success Message */}
              {success && (
                <div className="alert alert-success">
                  <span>{success}</span>
                </div>
              )}

              {/* Form Fields */}
              {!isLogin && (
                <div className="form-group">
                  <div className="input-wrapper">
                    <FiUser className="input-icon" />
                    <input
                      type="text"
                      name="username"
                      placeholder="Username"
                      value={formData.username}
                      onChange={handleChange}
                      required
                    />
                  </div>
                </div>
              )}

              <div className="form-group">
                <div className="input-wrapper">
                  <FiMail className="input-icon" />
                  <input
                    type="email"
                    name="email"
                    placeholder="Email address"
                    value={formData.email}
                    onChange={handleChange}
                    required
                  />
                </div>
              </div>

              <div className="form-group">
                <div className="input-wrapper">
                  <FiLock className="input-icon" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    name="password"
                    placeholder="Password"
                    value={formData.password}
                    onChange={handleChange}
                    required
                  />
                  <button
                    type="button"
                    className="toggle-password"
                    onClick={() => setShowPassword(!showPassword)}
                  >
                    {showPassword ? <FiEyeOff /> : <FiEye />}
                  </button>
                </div>
                {!isLogin && formData.password && (
                  <div className="password-strength">
                    <div className="strength-bar">
                      <div 
                        className="strength-fill" 
                        style={{ 
                          width: `${(passwordStrength.strength / 5) * 100}%`,
                          backgroundColor: passwordStrength.color 
                        }}
                      ></div>
                    </div>
                    <span className="strength-text" style={{ color: passwordStrength.color }}>
                      {passwordStrength.text}
                    </span>
                  </div>
                )}
              </div>

              {!isLogin && (
                <div className="form-group">
                  <div className="input-wrapper">
                    <FiLock className="input-icon" />
                    <input
                      type={showConfirmPassword ? 'text' : 'password'}
                      name="confirmPassword"
                      placeholder="Confirm Password"
                      value={formData.confirmPassword}
                      onChange={handleChange}
                      required
                    />
                    <button
                      type="button"
                      className="toggle-password"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    >
                      {showConfirmPassword ? <FiEyeOff /> : <FiEye />}
                    </button>
                  </div>
                </div>
              )}

              {/* Submit Button */}
              <button
                type="submit"
                className="btn-submit"
                disabled={loading}
              >
                {loading ? (
                  <span className="loading-spinner"></span>
                ) : (
                  <>
                    <span>{isLogin ? 'Log In' : 'Sign Up'}</span>
                    <FiArrowRight />
                  </>
                )}
              </button>
            </form>

            {/* Divider */}
            <div className="form-divider">
              <span>or</span>
            </div>

            {/* Toggle */}
            <div className="auth-toggle">
              {isLogin ? (
                <p>
                  Don't have an account?{' '}
                  <button
                    type="button"
                    className="toggle-btn"
                    onClick={() => {
                      setIsLogin(false);
                      setError('');
                      setSuccess('');
                      setFormData({ username: '', email: '', password: '', confirmPassword: '' });
                    }}
                  >
                    Sign Up
                  </button>
                </p>
              ) : (
                <p>
                  Have an account?{' '}
                  <button
                    type="button"
                    className="toggle-btn"
                    onClick={() => {
                      setIsLogin(true);
                      setError('');
                      setSuccess('');
                      setFormData({ username: '', email: '', password: '', confirmPassword: '' });
                    }}
                  >
                    Log In
                  </button>
                </p>
              )}
            </div>

            {/* Footer */}
            {isLogin && (
              <div className="auth-footer">
                <a href="#forgot">Forgotten password?</a>
              </div>
            )}
          </div>

          {/* Copyright */}
          <div className="auth-copyright">
            <p>© 2026 Vibely Inc. All rights reserved</p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Auth;

/**
 WhaleScale Authentication Modal Component
  ========================================
  
  Purpose:
    Provides a reusable authentication interface for login and signup
    functionality with extended profile fields for the WhaleScale application.
  
  Author:
    Ciaran Burr
  
  License:
    MIT
 */

import React, { useState, useEffect } from 'react'
import './AuthModal.css'

// get csrf from cooki
function getCookie(name) {
  let cookieValue = null;
  if (document.cookie && document.cookie !== '') {
    const cookies = document.cookie.split(';');
    for (let i = 0; i < cookies.length; i++) {
      const cookie = cookies[i].trim();
      if (cookie.substring(0, name.length + 1) === (name + '=')) {
        cookieValue = decodeURIComponent(cookie.substring(name.length + 1));
        break;
      }
    }
  }
  return cookieValue;
}

// check email valid
function isValidEmail(email) {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

const API_BASE_URL = window.location.origin;

const AuthModal = ({ isOpen, onClose, onAuthSuccess }) => {
  const [isLogin, setIsLogin] = useState(true)
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [location, setLocation] = useState('')
  const [usageReason, setUsageReason] = useState('')
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  
  // fetch csrftoken function
  const fetchCsrfToken = async () => {
    try {
      await fetch(`${API_BASE_URL}/accounts/api/csrf/`, {
        method: 'GET',
        credentials: 'include',
      });
    } catch (error) {
      console.error('Error fetching CSRF token:', error);
    }
  };
  
  // fetch CSRF token when modal opens
  useEffect(() => {
    if (isOpen) {
      fetchCsrfToken();
    }
  }, [isOpen]);

  // reset form
  useEffect(() => {
    setError('');
    setUsername('');
    setEmail('');
    setPassword('');
    setLocation('');
    setUsageReason('');
  }, [isLogin]);

  useEffect(() => {
    if (!isOpen) return;

    // escape closes modal
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setIsSubmitting(true)

    // client-side validation
    if (!isLogin) {
      if (!email || !isValidEmail(email)) {
        setError('Please enter a valid email address');
        setIsSubmitting(false);
        return;
      }
    }

    try {
      const csrftoken = getCookie('dev_csrftoken') || getCookie('prod_csrftoken') || getCookie('csrftoken');
      const url = isLogin ? '/accounts/api/login/' : '/accounts/api/signup/'
      
      const payload = {
        username,
        password
      };

      if (!isLogin) {
        payload.email = email;
        payload.location = location;
        payload.usage_reason = usageReason;
      }
            
      const response = await fetch(`${API_BASE_URL}${url}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRFToken': csrftoken,
        },
        credentials: 'include',
        body: JSON.stringify(payload)
      });

      // parse response as JSON
      let data;
      const contentType = response.headers.get('content-type');
      
      if (contentType && contentType.includes('application/json')) {
        data = await response.json();
      } else {
        const textResponse = await response.text();
        console.error('Non-JSON response:', textResponse);
        throw new Error(`Server responded with non-JSON content (${response.status})`);
      }

      if (response.ok) {
        // if there's a redirect URL use it
        if (data.redirect_url) {
          window.location.href = data.redirect_url;
        } else {
          onAuthSuccess(data);
          onClose();
        }
      } else {
        setError(data.error || `Request failed with status ${response.status}`);
      }
    } catch (err) {
      console.error('Auth error:', err);
      setError(`Failed to connect to server: ${err.message}`);
    } finally {
      setIsSubmitting(false);
    }
  }

  // styles
  const styles = {
    modalTitle: {
      color: '#222222',
      fontSize: '1.5rem',
      fontWeight: 'bold',
      marginBottom: '20px',
      textAlign: 'center'
    },
    formField: {
      marginBottom: '15px'
    },
    label: {
      color: '#333333',
      fontWeight: 'bold',
      display: 'block',
      marginBottom: '5px'
    },
    input: {
      border: '1px solid #666666',
      padding: '10px 12px',
      borderRadius: '4px',
      width: '100%',
      fontSize: '14px',
      boxSizing: 'border-box'
    },
    inputError: {
      border: '1px solid #d32f2f',
      padding: '10px 12px',
      borderRadius: '4px',
      width: '100%',
      fontSize: '14px',
      boxSizing: 'border-box'
    },
    textarea: {
      border: '1px solid #666666',
      padding: '10px 12px',
      borderRadius: '4px',
      width: '100%',
      fontSize: '14px',
      boxSizing: 'border-box',
      resize: 'vertical',
      minHeight: '80px'
    },
    submitButton: {
      background: '#0056b3',
      color: 'white',
      border: 'none',
      padding: '12px 16px',
      borderRadius: '4px',
      fontWeight: 'bold',
      cursor: 'pointer',
      width: '100%',
      marginTop: '15px',
      fontSize: '16px'
    },
    disabledButton: {
      background: '#6c757d',
      color: 'white',
      border: 'none',
      padding: '12px 16px',
      borderRadius: '4px',
      fontWeight: 'bold',
      width: '100%',
      marginTop: '15px',
      cursor: 'not-allowed',
      fontSize: '16px'
    },
    switchText: {
      color: '#333333',
      textAlign: 'center',
      marginTop: '20px'
    },
    switchButton: {
      background: 'none',
      border: 'none',
      color: '#0056b3',
      fontWeight: 'bold',
      cursor: 'pointer',
      padding: '0',
      margin: '0',
      textDecoration: 'underline'
    },
    closeButton: {
      background: 'none',
      border: 'none',
      color: '#333333',
      fontSize: '1.5rem',
      fontWeight: 'bold',
      position: 'absolute',
      top: '15px',
      right: '15px',
      cursor: 'pointer',
      width: '30px',
      height: '30px',
      borderRadius: '50%',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center'
    },
    errorMessage: {
      background: '#fff8f8',
      color: '#d32f2f',
      border: '1px solid #ffcdd2',
      borderRadius: '4px',
      padding: '12px',
      marginBottom: '20px'
    },
    fieldDescription: {
      fontSize: '12px',
      color: '#666',
      marginTop: '3px',
      fontStyle: 'italic'
    }
  };

  if (!isOpen) return null;

  return (
    <div 
      className="auth-modal-overlay" 
      role="dialog" 
      aria-modal="true" 
      aria-labelledby="auth-modal-title"
    >
      <div className="auth-modal-content">
        <button 
          onClick={onClose}
          className="auth-modal-close"
          aria-label="Close authentication dialog"
          style={styles.closeButton}
        >
          <span aria-hidden="true">✕</span>
        </button>
        
        <h2 className="auth-modal-title" id="auth-modal-title" style={styles.modalTitle}>
          {isLogin ? 'Login' : 'Create Account'}
        </h2>
        
        {error && (
          <div className="auth-modal-error" role="alert" aria-live="assertive" style={styles.errorMessage}>
            {error}
          </div>
        )}
        
        <div className="auth-modal-form">
          <div className="auth-modal-field" style={styles.formField}>
            <label className="auth-modal-label" htmlFor="auth-username" style={styles.label}>
              Username *
            </label>
            <input
              type="text"
              id="auth-username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="auth-modal-input"
              style={styles.input}
              required
              aria-required="true"
              autoComplete={isLogin ? "username" : "new-username"}
            />
          </div>

          {!isLogin && (
            <div className="auth-modal-field" style={styles.formField}>
              <label className="auth-modal-label" htmlFor="auth-email" style={styles.label}>
                Email Address *
              </label>
              <input
                type="email"
                id="auth-email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="auth-modal-input"
                style={(!isValidEmail(email) && email.length > 0) ? styles.inputError : styles.input}
                required
                aria-required="true"
                autoComplete="email"
                placeholder="your.email@example.com"
              />
              <div style={styles.fieldDescription}>
                Required for account creation and password recovery
              </div>
            </div>
          )}
          
          <div className="auth-modal-field" style={styles.formField}>
            <label className="auth-modal-label" htmlFor="auth-password" style={styles.label}>
              Password *
            </label>
            <input
              type="password"
              id="auth-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="auth-modal-input"
              style={styles.input}
              required
              aria-required="true"
              autoComplete={isLogin ? "current-password" : "new-password"}
            />
          </div>
          
          {!isLogin && (
            <>
              <div className="auth-modal-field" style={styles.formField}>
                <label className="auth-modal-label" htmlFor="auth-location" style={styles.label}>
                  Where are you from? *
                </label>
                <input
                  type="text"
                  id="auth-location"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="auth-modal-input"
                  style={styles.input}
                  required
                  aria-required="true"
                  placeholder="e.g., San Francisco, CA or United Kingdom"
                  maxLength={200}
                />
                <div style={styles.fieldDescription}>
                  City, Country, or Region
                </div>
              </div>

              <div className="auth-modal-field" style={styles.formField}>
                <label className="auth-modal-label" htmlFor="auth-usage-reason" style={styles.label}>
                  Why are you using WhaleScale? *
                </label>
                <textarea
                  id="auth-usage-reason"
                  value={usageReason}
                  onChange={(e) => setUsageReason(e.target.value)}
                  className="auth-modal-input"
                  style={styles.textarea}
                  required
                  aria-required="true"
                  placeholder="e.g., Research project, academic study, professional measurement, etc."
                  maxLength={1000}
                />
                <div style={styles.fieldDescription}>
                  Brief explanation ({usageReason.length}/1000 characters)
                </div>
              </div>
            </>
          )}
          
          <button
            type="submit"
            onClick={handleSubmit}
            className="auth-modal-submit"
            disabled={isSubmitting}
            aria-busy={isSubmitting}
            style={isSubmitting ? styles.disabledButton : styles.submitButton}
          >
            {isSubmitting ? 'Processing...' : (isLogin ? 'Login' : 'Create Account')}
          </button>
        </div>
        
        <p className="auth-modal-switch" style={styles.switchText}>
          {isLogin ? "Don't have an account? " : "Already have an account? "}
          <button
            onClick={() => setIsLogin(!isLogin)}
            className="auth-modal-switch-btn"
            type="button"
            style={styles.switchButton}
          >
            {isLogin ? 'Sign up' : 'Login'}
          </button>
        </p>
      </div>
    </div>
  )
}

export default AuthModal
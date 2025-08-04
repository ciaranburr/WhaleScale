// File: TopBar.js
// Authors: Alan Qiao, August Hao, Ciaran Burr
// Purpose: Component for global navigation bar managing tab switching, authentication, and tool interactions

"use client"

import "./TopBar.css"
import React, { useState, useEffect } from "react"
import AuthModal from './AuthModal'
import HelpModal from './HelpModal'

// utility function to get CSRF token from cookies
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

const API_BASE_URL = window.location.origin;

export default function TopBar({ activeTab, setActiveTab, activeTool, setActiveTool, sidebarSubmitted }) {
  const [user, setUser] = useState(null)
  const [showAuthModal, setShowAuthModal] = useState(false)
  const [showHelp, setShowHelp] = useState(true)
  const [helpMode, setHelpMode] = useState("onboarding")

  // define high contrast tab styles
  const tabStyle = {
    color: "#000000",
    fontWeight: "bold"
  };

  useEffect(() => {
    checkAuth()
    
    // fetch CSRF token when component mounts
    const fetchCsrfToken = async () => {
      try {
        await fetch(`${API_BASE_URL}/accounts/api/csrf/`, {
          method: 'GET',
          credentials: 'include',
        });
      } catch (error) {
        // handle error silently
      }
    };
    
    fetchCsrfToken();

    // listen for login modal events from other components
    const handleShowLoginModal = () => {
      setShowAuthModal(true);
    };

    window.addEventListener('showLoginModal', handleShowLoginModal);

    // cleanup event listener
    return () => {
      window.removeEventListener('showLoginModal', handleShowLoginModal);
    };
  }, [])

  const checkAuth = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/accounts/api/user/`, {
        credentials: 'include'
      })
      
      // handle non-JSON responses
      const contentType = response.headers.get('content-type');
      if (!contentType || !contentType.includes('application/json')) {
        const textResponse = await response.text();
        throw new Error('Server responded with non-JSON content');
      }
      
      if (response.ok) {
        const data = await response.json()
        setUser(data)
        // dispatch auth change event when user state changes
        window.dispatchEvent(new CustomEvent('authStateChanged', { 
          detail: { user: data, isAuthenticated: true } 
        }));
      } else {
        setUser(null)
        // dispatch auth change event when user is not authenticated
        window.dispatchEvent(new CustomEvent('authStateChanged', { 
          detail: { user: null, isAuthenticated: false } 
        }));
      }
    } catch (error) {
      setUser(null)
      // dispatch auth change event on error
      window.dispatchEvent(new CustomEvent('authStateChanged', { 
        detail: { user: null, isAuthenticated: false } 
      }));
    }
  }

  const handleLogout = async () => {
    try {
      const csrftoken = getCookie('dev_csrftoken') || getCookie('prod_csrftoken') || getCookie('csrftoken');
      
      const response = await fetch(`${API_BASE_URL}/accounts/api/logout/`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRFToken': csrftoken,
        }
      })
      
      if (response.ok) {
        setUser(null)
        // dispatch auth change event after logout
        window.dispatchEvent(new CustomEvent('authStateChanged', { 
          detail: { user: null, isAuthenticated: false } 
        }));
        localStorage.clear()
        sessionStorage.clear()
        window.location.reload()
      }
    } catch (error) {
      // handle error silently
    }
  }

  return (
    <div className="top-bar" role="navigation" aria-label="Main navigation">
      <div className="tabs" role="tablist">
        <button 
          className={`tab ${activeTab === "measure" ? "active" : ""}`} 
          onClick={() => setActiveTab("measure")}
          role="tab"
          aria-selected={activeTab === "measure"}
          id="measure-tab"
          style={tabStyle}
        >
          Measure
        </button>
        <button
          className={`tab ${activeTab === "xcertainty" ? "active" : ""}`}
          onClick={() => setActiveTab("xcertainty")}
          role="tab"
          aria-selected={activeTab === "xcertainty"}
          id="xcertainty-tab"
          style={tabStyle}
        >
          Xcertainty
        </button>
        <button
          className={`tab ${activeTab === "about" ? "active" : ""}`}
          onClick={() => setActiveTab("about")}
          role="tab"
          aria-selected={activeTab === "about"}
          id="about-tab"
          style={tabStyle}
        >
          About
        </button>
      </div>

      {/* corresponding tabpanels that match the aria-controls values */}
      <div id="measure-content" role="tabpanel" aria-labelledby="measure-tab" style={{display: activeTab === "measure" ? "block" : "none"}}>
        {/* content for the measure tab */}
      </div>
      
      <div id="xcertainty-content" role="tabpanel" aria-labelledby="xcertainty-tab" style={{display: activeTab === "xcertainty" ? "block" : "none"}}>
        {/* content for the xcertainty tab */}
      </div>

      <div id="about-content" role="tabpanel" aria-labelledby="about-tab" style={{display: activeTab === "about" ? "block" : "none"}}>
        {/* content for the about tab */}
      </div>

      <div className="tools-and-auth" role="toolbar" aria-label="Tools and authentication">
        {/* measurement Tools */}
        <div className="tools-section">
          <button
            className={`tool-button ${activeTool === "ruler" ? "active" : ""}`}
            onClick={() => {
              if (!sidebarSubmitted) {
                alert("📏 You must submit the sidebar first.");
              } else {
                setActiveTool(activeTool === "ruler" ? null : "ruler");
              }
            }}
            title={sidebarSubmitted ? "Measure Length - Click for straight ruler, Shift+Click for curved ruler" : "📏 (Must Submit)"}
            disabled={!sidebarSubmitted}
            style={{
              opacity: sidebarSubmitted ? 1 : 0.5,
              cursor: sidebarSubmitted ? "pointer" : "not-allowed",
            }}
            aria-pressed={activeTool === "ruler"}
            aria-label="Ruler tool for measuring length"
          >
            <span aria-hidden="true">📏</span>
          </button>

          <button
            className={`tool-button ${activeTool === "angle" ? "active" : ""}`}
            onClick={() => setActiveTool(activeTool === "angle" ? null : "angle")}
            title="Measure Angle"
            aria-pressed={activeTool === "angle"}
            aria-label="Angle tool for measuring angles"
          >
            <span aria-hidden="true">📐</span>
          </button>
          
          <button
            className={`tool-button ${activeTool === "pencil" ? "active" : ""}`}
            onClick={() => setActiveTool(activeTool === "pencil" ? null : "pencil")}
            title="Draw"
            aria-pressed={activeTool === "pencil"}
            aria-label="Pencil tool for drawing curves"
          >
            <span aria-hidden="true">✏️</span>
          </button>
          
          <button
            className={`tool-button ${activeTool === "area" ? "active" : ""}`}
            onClick={() => setActiveTool(activeTool === "area" ? null : "area")}
            title="Measure Area"
            aria-pressed={activeTool === "area"}
            aria-label="Area tool for measuring areas"
          >
            <span aria-hidden="true">🔲</span>
          </button>
          
          <button 
            className="tool-button" 
            title="Help" 
            onClick={() => {
              setShowHelp(true)
              setHelpMode("docs")
            }}
            aria-label="Help and documentation"
          >
            <span aria-hidden="true">❓</span>
          </button>
        </div>

        {/* authentication section */}
        <div className="auth-section">
          {user ? (
            <div className="user-info" role="status" aria-live="polite">
              <span className="username">Hi, {user.username}</span>
              
              {/* admin panel button */}
              {user.username === '@dmin' && (
                <button 
                  className="admin-panel-button" 
                  onClick={() => window.location.href = '/accounts/admin/dashboard/'}
                  aria-label="Go to admin panel"
                  style={{
                    background: '#667eea',
                    color: 'white',
                    border: 'none',
                    padding: '6px 12px',
                    borderRadius: '4px',
                    marginRight: '10px',
                    cursor: 'pointer',
                    fontSize: '12px',
                    fontWeight: 'bold'
                  }}
                >
                  🛠️ Admin Panel
                </button>
              )}
              
              <button 
                className="logout-button" 
                onClick={handleLogout}
                aria-label="Log out of your account"
              >
                Logout
              </button>
            </div>
          ) : (
            <button 
              className="login-button" 
              onClick={() => setShowAuthModal(true)}
              aria-label="Log in to your account"
            >
              Login
            </button>
          )}
        </div>
      </div>

      <AuthModal 
        isOpen={showAuthModal} 
        onClose={() => setShowAuthModal(false)}
        onAuthSuccess={(userData) => {
          setUser(userData)
          setShowAuthModal(false)
          // dispatch auth change event after successful login
          window.dispatchEvent(new CustomEvent('authStateChanged', { 
            detail: { user: userData, isAuthenticated: true } 
          }));
        }}
      />
      <HelpModal
        isOpen={showHelp}
        onClose={() => {
          setShowHelp(false);
          setHelpMode("docs");
        }}
        mode={helpMode}
        setHelpMode={setHelpMode}
        setShowHelp={setShowHelp}
      />
    </div>
  )
}
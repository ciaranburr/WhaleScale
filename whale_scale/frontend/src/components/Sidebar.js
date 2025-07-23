// File: sidebar.js
// FIXED: Proper auto-scrape control with checkboxes that actually work

"use client";
import React, { useState, useEffect } from "react";
import "./Sidebar.css";

const API_BASE_URL = window.location.origin;

export default function Sidebar({ 
  metadata, 
  formData, 
  onImageUpload, 
  onSubmit, 
  onInputChange, 
  isExtractingMetadata, 
  onShowSavedData, 
  currentWhaleId,
  autoScrapeSettings,      // NEW: Receive from App.js
  setAutoScrapeSettings    // NEW: Receive from App.js
}) {
  const [error, setError] = useState("");
  const [inputConflict, setInputConflict] = useState(false);
  const [user, setUser] = useState(null);
  const [showLoginPrompt, setShowLoginPrompt] = useState(false);
  
  // Use the settings from App.js if provided, otherwise use local state
  const [localAutoScrapeSettings, setLocalAutoScrapeSettings] = useState({
    altitude: true,           // DEFAULT: auto-scrape ENABLED
    focalLength: true,        // DEFAULT: auto-scrape ENABLED
    imageWidth: true,         // DEFAULT: auto-scrape ENABLED
    imageHeight: true,        // DEFAULT: auto-scrape ENABLED
    fov: true,               // DEFAULT: auto-scrape ENABLED
    sensorWidth: true,       // DEFAULT: auto-scrape ENABLED
    altitudeOffset: true     // DEFAULT: auto-scrape ENABLED
  });

  const currentAutoScrapeSettings = autoScrapeSettings || localAutoScrapeSettings;

  // Check authentication status on component mount
  useEffect(() => {
    checkAuthStatus();
  }, []);

  // Listen for auth state changes from other components
  useEffect(() => {
    const handleAuthStateChange = (event) => {
      const { user: newUser, isAuthenticated } = event.detail;
      console.log('Sidebar received auth state change:', { newUser, isAuthenticated });
      setUser(isAuthenticated ? newUser : null);
    };

    window.addEventListener('authStateChanged', handleAuthStateChange);
    return () => {
      window.removeEventListener('authStateChanged', handleAuthStateChange);
    };
  }, []);

  // Add state to track initial metadata load
  const [hasInitialMetadataLoaded, setHasInitialMetadataLoaded] = useState(false);

  // Reset when a new image is uploaded (detect by checking if isExtractingMetadata goes from true to false)
  const [wasExtractingMetadata, setWasExtractingMetadata] = useState(false);
  
  useEffect(() => {
    if (wasExtractingMetadata && !isExtractingMetadata) {
      // Image extraction just finished - this is a new image
      console.log("New image detected - resetting auto-scrape flags");
      setHasInitialMetadataLoaded(false);
    }
    setWasExtractingMetadata(isExtractingMetadata);
  }, [isExtractingMetadata]);

  // FIXED: Auto-scrape when metadata loads AND user has enabled checkboxes
  useEffect(() => {
    if (metadata && Object.keys(metadata).length > 0 && !isExtractingMetadata) {
      if (!hasInitialMetadataLoaded) {
        // FIRST TIME: Mark loaded AND auto-scrape based on default checkbox states
        console.log("Initial metadata load - auto-scraping based on default checkbox settings");
        setHasInitialMetadataLoaded(true);
        
        // Auto-scrape on first load based on default settings
        Object.entries(currentAutoScrapeSettings).forEach(([fieldName, shouldAutoScrape]) => {
          if (shouldAutoScrape && metadata[fieldName] !== undefined && metadata[fieldName] !== "") {
            console.log(`Auto-scraping ${fieldName}: ${metadata[fieldName]} (checkbox enabled by default: ${shouldAutoScrape})`);
            
            // Only auto-fill if field is empty on first load
            if (!formData[fieldName] || formData[fieldName] === "") {
              onInputChange(fieldName, metadata[fieldName]);
            }
          } else if (!shouldAutoScrape && metadata[fieldName] !== undefined) {
            console.log(`Skipping auto-scrape for ${fieldName} (checkbox disabled)`);
          }
        });
        return;
      }
      
      // SUBSEQUENT TIMES: Auto-scrape based on checkbox states (triggered by checkbox changes)
      console.log("Processing metadata with auto-scrape settings:", currentAutoScrapeSettings);
      
      Object.entries(currentAutoScrapeSettings).forEach(([fieldName, shouldAutoScrape]) => {
        // Only proceed if checkbox is checked AND metadata has the field
        if (shouldAutoScrape && metadata[fieldName] !== undefined && metadata[fieldName] !== "") {
          console.log(`Auto-scraping ${fieldName}: ${metadata[fieldName]} (checkbox enabled: ${shouldAutoScrape})`);
          
          // FIXED: Always update when this useEffect runs (it's triggered by checkbox changes)
          onInputChange(fieldName, metadata[fieldName]);
        } else if (!shouldAutoScrape && metadata[fieldName] !== undefined) {
          console.log(`Skipping auto-scrape for ${fieldName} (checkbox disabled)`);
        }
      });
    }
  }, [metadata, hasInitialMetadataLoaded, currentAutoScrapeSettings]);

  // Function to check if user is authenticated
  const checkAuthStatus = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/accounts/api/user/`, {
        credentials: 'include'
      });
      
      const contentType = response.headers.get('content-type');
      if (!contentType || !contentType.includes('application/json')) {
        setUser(null);
        return;
      }
      
      if (response.ok) {
        const data = await response.json();
        setUser(data);
      } else {
        setUser(null);
      }
    } catch (error) {
      console.error('Auth check failed:', error);
      setUser(null);
    }
  };

  // Handle saved data button click
  const handleSavedDataClick = () => {
    if (user) {
      onShowSavedData();
    } else {
      setShowLoginPrompt(true);
    }
  };

  // Close login prompt and redirect to login
  const handleLoginPromptClose = () => {
    setShowLoginPrompt(false);
  };

  // Function to handle image upload from Sidebar
  const handleImageUpload = (event) => {
    const file = event.target.files[0];
    if (file) {
      onImageUpload(file);
      setError("");
    }
  };

  // Function to handle input changes
  const handleChange = (name, value) => {
    onInputChange(name, value);
    setInputConflict(false);
  };

  // FIXED: Function to handle auto-scrape checkbox changes with immediate effect
  const handleAutoScrapeChange = (fieldName, enabled) => {
    console.log(`Auto-scrape checkbox changed for ${fieldName}: ${enabled}`);
    
    // Update the settings (use App.js setter if provided, otherwise local)
    const updateSettings = setAutoScrapeSettings || setLocalAutoScrapeSettings;
    updateSettings(prev => ({
      ...prev,
      [fieldName]: enabled
    }));
    
    // IMMEDIATE EFFECT: If enabling and metadata exists, auto-fill right now
    if (enabled && metadata && metadata[fieldName] !== undefined && metadata[fieldName] !== "") {
      console.log(`Immediately applying auto-scrape for ${fieldName}: ${metadata[fieldName]}`);
      // FIXED: Always update when manually toggling checkbox, even if field has a value
      onInputChange(fieldName, metadata[fieldName]);
    }
    
    // Optional: Clear field when disabling (uncomment if desired)
    // if (!enabled && formData[fieldName]) {
    //   console.log(`Clearing ${fieldName} because auto-scrape was disabled`);
    //   onInputChange(fieldName, "");
    // }
  };

  // Function to clear whale name
  const handleClearWhaleName = () => {
    handleChange("whaleName", "");
  };

  const handleSubmit = async () => {
    try {
      setError("");
  
      if (!formData.imageWidth || !formData.imageHeight) {
        setError("⚠️ Please upload an image before submitting.");
        return;
      }
  
      if (!formData.widthSegments || isNaN(formData.widthSegments) || parseInt(formData.widthSegments) <= 0) {
        setError("⚠️ Please enter a valid number of width segments.");
        return;
      }
  
      const payload = {
        altitude: parseFloat(formData.altitude),
        focal_length: parseFloat(formData.focalLength),
        image_width: parseInt(formData.imageWidth),
        fov: parseFloat(formData.fov),
        sensor_width: parseFloat(formData.sensorWidth)
      };
  
      const response = await fetch("/api/collatrix/compute_pixel_dimension/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
  
      const result = await response.json();
  
      if (response.ok && result.pixel_dimension) {
        onSubmit({ ...formData, pixelDimension: result.pixel_dimension });
      } else {
        throw new Error(result.error || "Failed to compute pixel dimension");
      }
    } catch (err) {
      setError(`❌ Error: ${err.message}`);
    }
  };
  
  const handleExport = () => {
    console.log("Export button clicked");
    
    if (typeof window.exportDataToCSV === 'function') {
      console.log("Export function found, executing...");
      try {
        window.exportDataToCSV();
        console.log("Export function executed successfully");
      } catch (err) {
        console.error("Error during export:", err);
        setError(`❌ Export error: ${err.message}`);
      }
    } else {
      console.error("Export function not found on window object");
      setError("⚠️ Export function not available. Please submit data first.");
    }
  };

  // Define a style for labels to ensure proper contrast
  const labelStyle = {
    color: "#FFFFFF",
    fontWeight: "bold"
  };

  // Function to render inputs with optional checkbox
  const renderInput = (label, name, disabled = false, hasAutoScrape = false) => (
    <div className="input-group">
      <label htmlFor={`input-${name}`} style={labelStyle}>{label}</label>
      <input
        type="number"
        id={`input-${name}`}
        name={name}
        value={formData[name]}
        disabled={disabled || isExtractingMetadata}
        onChange={(e) => handleChange(name, e.target.value)}
        aria-describedby={`${name}-help`}
      />
      <span id={`${name}-help`} className="sr-only">Enter the {label.toLowerCase()}</span>
      
      {/* Auto-scrape checkbox */}
      {hasAutoScrape && (
        <div style={{ fontSize: '11px', marginTop: '3px', color: '#ffffff' }}>
          <input
            type="checkbox"
            id={`auto-${name}`}
            checked={currentAutoScrapeSettings[name] || false}
            onChange={(e) => handleAutoScrapeChange(name, e.target.checked)}
            style={{ marginRight: '5px' }}
            disabled={isExtractingMetadata}
          />
          <label htmlFor={`auto-${name}`}>Auto-scrape from image</label>
        </div>
      )}
    </div>
  );

  return (
    <div className="sidebar" role="complementary" aria-label="Configuration controls">
      <div className="upload-section">
        <label className="upload-button" htmlFor="image-upload" tabIndex="0" aria-label="Upload an image" onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            document.getElementById("image-upload").click();
          }
        }}>
          📄 Add Image
          <input type="file" id="image-upload" accept="image/*" onChange={handleImageUpload} style={{ display: "none" }} aria-describedby="upload-help" />
        </label>
        <p id="upload-help" className="sr-only">Choose an image to upload for processing.</p>
      </div>

      {/* Whale name input */}
      <div className="input-group">
        <label htmlFor="whale-name" style={labelStyle}>
          Whale Name
          {formData.whaleName && (
            <span style={{ fontSize: '12px', color: '#4CAF50', marginLeft: '5px' }}>
              (Persists between images)
            </span>
          )}
        </label>
        <div style={{ display: 'flex', gap: '5px' }}>
          <input
            type="text"
            id="whale-name"
            name="whaleName"
            value={formData.whaleName || ""}
            onChange={(e) => handleChange("whaleName", e.target.value)}
            placeholder="Enter whale name"
            disabled={isExtractingMetadata}
            style={{ flex: 1 }}
          />
          {formData.whaleName && (
            <button
              type="button"
              onClick={handleClearWhaleName}
              style={{
                padding: '4px 8px',
                background: '#ff6b6b',
                color: 'white',
                border: 'none',
                borderRadius: '3px',
                cursor: 'pointer',
                fontSize: '12px'
              }}
              title="Clear whale name"
            >
              ✕
            </button>
          )}
        </div>
        
        {currentWhaleId && (
          <div style={{ 
            fontSize: '12px', 
            color: '#666', 
            marginTop: '3px',
            padding: '3px 6px',
            backgroundColor: '#f0f8ff',
            borderRadius: '3px',
            border: '1px solid #e0e0e0'
          }}>
            Current ID: <strong>{currentWhaleId}</strong>
          </div>
        )}
        
        {!formData.whaleName && (
          <div style={{ 
            fontSize: '11px', 
            color: '#FFFFFF', 
            marginTop: '3px',
            fontStyle: 'italic'
          }}>
            💡 Tip: Whale name will persist between images for batch processing
          </div>
        )}
      </div>

      {/* Loading message */}
      {isExtractingMetadata && (
        <div style={{ 
          padding: "10px", 
          margin: "10px 0", 
          backgroundColor: "#f0f8ff", 
          border: "1px solid #007acc",
          borderRadius: "4px",
          textAlign: "center",
          color: "#007acc",
          fontWeight: "bold"
        }}>
          🔍 Scraping image metadata...
        </div>
      )}

      {/* All inputs with auto-scrape checkboxes */}
      {renderInput("Altitude (m)", "altitude", false, true)}
      {renderInput("Altitude Offset (m)", "altitudeOffset", false, true)}
      {renderInput("Image Width (px)", "imageWidth", false, true)}
      {renderInput("Image Height (px)", "imageHeight", false, true)}
      {renderInput("Focal Length (mm)", "focalLength", false, true)}
      {renderInput("Field of View (°)", "fov", false, true)}
      {renderInput("Sensor Width (mm)", "sensorWidth", false, true)}

      {/* Width segments */}
      <div className="input-group">
        <label htmlFor="width-segments" style={labelStyle}>
          # Width Segments <span aria-hidden="true">⚠️</span>
          <span className="sr-only">required field</span>
        </label>
        <input 
          type="number" 
          id="width-segments" 
          name="widthSegments"
          value={formData.widthSegments} 
          onChange={(e) => handleChange("widthSegments", e.target.value)} 
          disabled={isExtractingMetadata}
          aria-required="true"
          aria-describedby="width-segments-help"
        />
        <span id="width-segments-help" className="sr-only">Enter the number of width segments. This field is required.</span>
      </div>

      {/* Color inputs */}
      <div className="input-group">
        <label htmlFor="crosshair-size" style={labelStyle}>Crosshair Size</label>
        <input
          type="range"
          id="crosshair-size"
          name="crosshairSize"
          min="0"
          max="100"
          value={formData.crosshairSize}
          onChange={(e) => handleChange("crosshairSize", e.target.value)}
          disabled={isExtractingMetadata}
          aria-valuenow={formData.crosshairSize}
          aria-valuemin="0"
          aria-valuemax="100"
          aria-label="Adjust crosshair size"
        />
      </div>

      <div className="input-group">
        <label htmlFor="crosshair-color" style={labelStyle}>Crosshair Color</label>
        <input
          type="color"
          id="crosshair-color"
          name="crosshairColor"
          value={formData.crosshairColor || "#FF0000"}
          onChange={(e) => handleChange("crosshairColor", e.target.value)}
          disabled={isExtractingMetadata}
          className="color-picker"
          aria-label="Select crosshair color"
        />
      </div>

      <div className="input-group">
        <label htmlFor="segment-color" style={labelStyle}>Segment Color</label>
        <input
          type="color"
          id="segment-color"
          name="segmentColor"
          value={formData.segmentColor}
          onChange={(e) => handleChange("segmentColor", e.target.value)}
          disabled={isExtractingMetadata}
          className="color-picker"
          aria-label="Select segment color"
        />
      </div>

      {/* Error and submit */}
      {inputConflict && (
        <p style={{ color: "#cc7000", fontWeight: "bold" }} role="alert">
          ⚠️ Your input does not match extracted metadata.
        </p>
      )}

      {error && (
        <p style={{ color: "#d32f2f", fontWeight: "bold" }} role="alert" aria-live="assertive">
          {error}
        </p>
      )}

      <button 
        className="submit-button" 
        onClick={handleSubmit}
        disabled={isExtractingMetadata}
        aria-label="Submit configuration"
      >
        Submit
      </button>
      <p style={{ fontSize: "0.8em", color: "#000000", marginTop: "4px", marginBottom: "12px" }}>
        <span aria-hidden="true">⚠️</span> <span style={{ fontWeight: "bold" }}>required field</span>
      </p>
      
      <button 
        className="export-button" 
        onClick={handleExport}
        disabled={isExtractingMetadata}
        aria-label="Export data to CSV"
        style={{ marginBottom: "8px" }}
      >
        Export 📤
      </button>
      
      <button
        className="saved-data-button"
        onClick={handleSavedDataClick}
        disabled={isExtractingMetadata}
        style={{
          width: "100%",
          padding: "10px",
          background: user ? "#2196F3" : "#9E9E9E",
          color: "white",
          border: "none",
          borderRadius: "4px",
          cursor: isExtractingMetadata ? "not-allowed" : (user ? "pointer" : "pointer"),
          fontSize: "14px",
          fontWeight: "bold",
          opacity: isExtractingMetadata ? 0.5 : 1
        }}
        aria-label={user ? "View previously saved data and measurements" : "Login required to view saved data"}
      >
        📁 {user ? "View Saved Data" : "View Saved Data (Login Required)"}
      </button>

      {/* Login modal */}
      {showLoginPrompt && (
        <div style={{
          position: "fixed",
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: "rgba(0, 0, 0, 0.7)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          zIndex: 1000
        }}>
          <div style={{
            backgroundColor: "white",
            padding: "30px",
            borderRadius: "8px",
            maxWidth: "400px",
            margin: "20px",
            textAlign: "center",
            boxShadow: "0 4px 20px rgba(0, 0, 0, 0.3)"
          }}>
            <h3 style={{ color: "#333", marginBottom: "15px" }}>🔒 Login Required</h3>
            <p style={{ color: "#666", marginBottom: "20px", lineHeight: "1.5" }}>
              You need to be logged in to view and manage your saved measurements and whale data.
            </p>
            <div style={{ display: "flex", gap: "10px", justifyContent: "center" }}>
              <button
                onClick={handleLoginPromptClose}
                style={{
                  padding: "10px 20px",
                  backgroundColor: "#f5f5f5",
                  border: "1px solid #ddd",
                  borderRadius: "4px",
                  cursor: "pointer",
                  color: "#333"
                }}
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  handleLoginPromptClose();
                  window.dispatchEvent(new CustomEvent('showLoginModal'));
                }}
                style={{
                  padding: "10px 20px",
                  backgroundColor: "#2196F3",
                  border: "none",
                  borderRadius: "4px",
                  color: "white",
                  cursor: "pointer",
                  fontWeight: "bold"
                }}
              >
                Login
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
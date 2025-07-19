// File: sidebar.js
// Enhanced version with auto-scrape checkboxes for metadata fields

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
  currentWhaleId 
}) {
  const [error, setError] = useState("");
  const [inputConflict, setInputConflict] = useState(false);
  const [user, setUser] = useState(null);
  const [showLoginPrompt, setShowLoginPrompt] = useState(false);
  
  // NEW: Auto-scrape settings state
  const [autoScrapeSettings, setAutoScrapeSettings] = useState({
    altitude: true,
    focalLength: true,
    imageWidth: true,
    imageHeight: true,
    fov: true,
    sensorWidth: false, // Often manual since it's not always in EXIF
    altitudeOffset: false // Always manual
  });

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

  // NEW: Handle metadata updates with auto-scrape logic
  useEffect(() => {
    if (metadata && Object.keys(metadata).length > 0) {
      console.log('Processing metadata with auto-scrape settings:', autoScrapeSettings);
      
      // Only auto-update fields that have auto-scrape enabled AND the field is empty or user hasn't manually edited it
      Object.entries(autoScrapeSettings).forEach(([fieldName, shouldAutoScrape]) => {
        if (shouldAutoScrape && metadata[fieldName] !== undefined && metadata[fieldName] !== "") {
          // Only update if current value is empty or if this is fresh metadata extraction
          if (!formData[fieldName] || formData[fieldName] === "" || isExtractingMetadata) {
            console.log(`Auto-scraping ${fieldName}: ${metadata[fieldName]}`);
            onInputChange(fieldName, metadata[fieldName]);
          } else {
            console.log(`Skipping auto-scrape for ${fieldName} - user has manual value`);
          }
        }
      });
    }
  }, [metadata, autoScrapeSettings, isExtractingMetadata]);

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

  // NEW: Function to handle auto-scrape checkbox changes
  const handleAutoScrapeChange = (fieldName, enabled) => {
    setAutoScrapeSettings(prev => ({
      ...prev,
      [fieldName]: enabled
    }));
    
    // If enabling auto-scrape and we have metadata, immediately apply it
    if (enabled && metadata && metadata[fieldName] !== undefined && metadata[fieldName] !== "") {
      console.log(`Immediately applying auto-scrape for ${fieldName}: ${metadata[fieldName]}`);
      handleChange(fieldName, metadata[fieldName]);
    }
  };

  // Function to clear whale name
  const handleClearWhaleName = () => {
    handleChange("whaleName", "");
  };

  const handleSubmit = async () => {
    try {
      setError("");
  
      // Validate that an image was uploaded
      if (!formData.imageWidth || !formData.imageHeight) {
        setError("⚠️ Please upload an image before submitting.");
        return;
      }
  
      // Validate width segments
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
  
  // Enhanced export function with detailed debugging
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

  const checkboxStyle = {
    marginRight: "5px"
  };

  const autoScrapeContainerStyle = {
    display: "flex",
    alignItems: "center",
    fontSize: "12px",
    color: "#4CAF50",
    marginTop: "3px"
  };

  // NEW: Enhanced input renderer with auto-scrape checkboxes
  const renderInputWithAutoScrape = (label, name, disabled = false, showAutoScrape = true) => (
    <div className="input-group">
      <label htmlFor={`input-${name}`} style={labelStyle}>
        {label}
        {name === "altitudeOffset" && (
          <span style={{ fontSize: '11px', color: '#FFE082', marginLeft: '5px' }}>
            (Added to GPS altitude)
          </span>
        )}
      </label>
      <input
        type="number"
        id={`input-${name}`}
        name={name}
        value={formData[name] || ""}
        disabled={disabled || isExtractingMetadata}
        onChange={(e) => handleChange(name, e.target.value)}
        aria-describedby={`${name}-help`}
        style={{
          backgroundColor: autoScrapeSettings[name] && !disabled ? '#e8f5e8' : 'white',
          border: autoScrapeSettings[name] && !disabled ? '2px solid #4CAF50' : '1px solid #ccc'
        }}
      />
      <span id={`${name}-help`} className="sr-only">Enter the {label.toLowerCase()}</span>
      
      {/* Auto-scrape checkbox */}
      {showAutoScrape && autoScrapeSettings.hasOwnProperty(name) && (
        <div style={autoScrapeContainerStyle}>
          <input
            type="checkbox"
            id={`auto-${name}`}
            checked={autoScrapeSettings[name]}
            onChange={(e) => handleAutoScrapeChange(name, e.target.checked)}
            style={checkboxStyle}
            disabled={isExtractingMetadata}
          />
          <label htmlFor={`auto-${name}`} style={{ fontSize: '11px', cursor: 'pointer' }}>
            Auto-scrape from image
          </label>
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

      {/* Auto-Scrape Settings Panel */}
      <div className="auto-scrape-panel" style={{
        backgroundColor: '#f0f8ff',
        padding: '10px',
        borderRadius: '4px',
        marginBottom: '15px',
        border: '1px solid #2196F3'
      }}>
        <h4 style={{ color: '#2196F3', margin: '0 0 8px 0', fontSize: '14px' }}>
          🔧 Auto-Scrape Settings
        </h4>
        <p style={{ fontSize: '11px', color: '#666', margin: '0 0 8px 0' }}>
          Choose which fields to auto-fill from image metadata:
        </p>
        
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '5px', fontSize: '11px' }}>
          {Object.entries(autoScrapeSettings).map(([field, enabled]) => {
            // Skip fields that should never be auto-scraped
            if (field === 'altitudeOffset') return null;
            
            const fieldLabels = {
              altitude: 'Altitude',
              focalLength: 'Focal Length',
              imageWidth: 'Image Width',
              imageHeight: 'Image Height',
              fov: 'Field of View',
              sensorWidth: 'Sensor Width'
            };
            
            return (
              <label key={field} style={{ display: 'flex', alignItems: 'center', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={enabled}
                  onChange={(e) => handleAutoScrapeChange(field, e.target.checked)}
                  style={{ marginRight: '4px' }}
                  disabled={isExtractingMetadata}
                />
                <span style={{ color: enabled ? '#4CAF50' : '#666' }}>
                  {fieldLabels[field]}
                </span>
              </label>
            );
          })}
        </div>
      </div>

      {/* Enhanced whale name input with persistence info */}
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
        
        {/* Show current whale ID if available */}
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
        
        {/* Helpful tip about persistence */}
        {!formData.whaleName && (
          <div style={{ 
            fontSize: '11px', 
            color: '#888', 
            marginTop: '3px',
            fontStyle: 'italic'
          }}>
            💡 Tip: Whale name will persist between images for batch processing
          </div>
        )}
      </div>

      {/* Loading message for metadata extraction */}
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

      {/* Enhanced input fields with auto-scrape checkboxes */}
      {renderInputWithAutoScrape("Altitude (m)", "altitude")}
      {renderInputWithAutoScrape("Altitude Offset (m)", "altitudeOffset", false, false)}
      {renderInputWithAutoScrape("Image Width (px)", "imageWidth")}
      {renderInputWithAutoScrape("Image Height (px)", "imageHeight")}
      {renderInputWithAutoScrape("Focal Length (mm)", "focalLength")}
      {renderInputWithAutoScrape("Field of View (°)", "fov")}
      {renderInputWithAutoScrape("Sensor Width (mm)", "sensorWidth")}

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
      
      {/* Authentication-protected saved data button */}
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

      {/* Login prompt modal */}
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
// File: HelpModal.js
// Author: Alan Qiao
// Purpose: This React component displays an interactive help modal for onboarding and documentation.
// It guides users through the WhaleScale measurement workflow via step-by-step instructions,
// includes keyboard navigation (arrow keys and escape), and supports both modal and list display modes.
// The tutorial dynamically renders sidebar field definitions and toggles visibility for specific sections.

import React, { useState, useEffect } from "react"
import "./HelpModal.css"

export default function HelpModal({ isOpen, onClose, mode = "docs", setHelpMode, setShowHelp }) {
  const [step, setStep] = useState(0)
  const [showSidebarDetails, setShowSidebarDetails] = useState(false)
  const [activeSection, setActiveSection] = useState('getting-started')

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        onClose()
      } else if (mode === "onboarding" && e.key === "ArrowRight" && step < steps.length - 1) {
        setStep(s => s + 1)
      } else if (mode === "onboarding" && e.key === "ArrowLeft" && step > 0) {
        setStep(s => s - 1)
      }
    }

    if (isOpen) {
      window.addEventListener("keydown", handleKeyDown)
    }

    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [isOpen, onClose, mode, step])

  // Focus trap for modal
  useEffect(() => {
    if (!isOpen) return;

    // Save the active element to restore focus later
    const activeElement = document.activeElement;

    // Return focus on cleanup
    return () => {
      if (activeElement) {
        activeElement.focus();
      }
    };
  }, [isOpen]);

  if (!isOpen) return null

  // Higher contrast styles
  const buttonStyles = {
    background: "#0056b3",
    color: "white",
    border: "none",
    padding: "8px 16px",
    borderRadius: "4px",
    cursor: "pointer",
    margin: "0 5px",
    fontWeight: "bold"
  };

  const disabledButtonStyles = {
    ...buttonStyles,
    background: "#6c757d",
    cursor: "not-allowed",
    opacity: 0.7
  };

  const toggleButtonStyles = {
    background: "#2e7d32",
    color: "white",
    border: "none",
    padding: "8px 16px",
    borderRadius: "4px",
    cursor: "pointer",
    fontWeight: "bold"
  };

  const modalTitleStyles = {
    color: "#222222",
    borderBottom: "2px solid #0056b3",
    paddingBottom: "10px"
  };

  const contentTextStyles = {
    color: "#333333",
    lineHeight: "1.6"
  };

  const sectionButtonStyles = {
    background: "transparent",
    border: "1px solid #ddd",
    padding: "8px 12px",
    margin: "2px",
    borderRadius: "4px",
    cursor: "pointer",
    fontSize: "14px",
    transition: "all 0.2s"
  };

  const activeSectionButtonStyles = {
    ...sectionButtonStyles,
    background: "#0056b3",
    border: "1px solid #0056b3",
    color: "white"
  };

  const steps = [
    {
      title: "Welcome to WhaleScale! 🐋",
      text: (
        <>
          <p><strong>WhaleScale</strong> is a professional photogrammetric measurement tool for whale research. This tutorial will guide you through measuring whales from drone images.</p>
          
          <div style={{background: "#f0f8ff", padding: "12px", borderRadius: "6px", margin: "10px 0"}}>
            <strong>🎯 What you'll learn:</strong>
            <ul>
              <li>How to upload and process whale images</li>
              <li>Setting up measurement parameters</li>
              <li>Using measurement tools (ruler, curve, area, angle)</li>
              <li>Managing whale data and exporting results</li>
              <li>Advanced uncertainty analysis with Xcertainty</li>
            </ul>
          </div>
          
          <p><strong>💡 Pro tip:</strong> Use arrow keys to navigate, or click the buttons below.</p>
        </>
      )
    },
    {
      title: "1. 📄 Upload Your Whale Image",
      text: (
        <>
          <p>Start by uploading a high-quality drone image of a whale:</p>
          
          <div style={{background: "#fff3cd", padding: "12px", borderRadius: "6px", margin: "10px 0"}}>
            <strong>📷 Image Requirements:</strong>
            <ul>
              <li>Drone/aerial image with EXIF metadata</li>
              <li>Clear view of whale from above</li>
              <li>Good contrast with water background</li>
              <li>Supported formats: JPG, PNG, TIFF</li>
            </ul>
          </div>
          
          <p><strong>How to upload:</strong></p>
          <ol>
            <li>Click <strong>"Add Image"</strong> button in the sidebar</li>
            <li>Or drag and drop directly onto the whale cartoon</li>
            <li>WhaleScale will automatically extract metadata (altitude, focal length, etc.)</li>
          </ol>
          
          <p><strong>🔍 What happens next:</strong> The system will automatically extract camera settings, GPS altitude, focal length, and other metadata from your image.</p>
        </>
      )
    },
    {
      title: "2. 🐋 Set Whale Name & Configure Parameters",
      text: (
        <>
          <p>Configure your measurement settings for accurate results:</p>
          
          <div style={{background: "#e8f5e8", padding: "12px", borderRadius: "6px", margin: "10px 0"}}>
            <strong>🏷️ Whale Identification:</strong>
            <ul>
              <li><strong>Whale Name:</strong> Enter a name (e.g., "Humpback_Adult")</li>
              <li>Names persist between images for batch processing</li>
              <li>System automatically generates unique IDs (e.g., "Humpback_Adult1", "Humpback_Adult2")</li>
            </ul>
          </div>
          
          <div style={{background: "#f0f8ff", padding: "12px", borderRadius: "6px", margin: "10px 0"}}>
            <strong>⚙️ Auto-Scrape Settings:</strong>
            <p>Enable checkboxes to automatically fill parameters from image metadata:</p>
            <ul>
              <li><strong>Altitude:</strong> Drone height when image was taken</li>
              <li><strong>Focal Length:</strong> Camera lens focal length (mm)</li>
              <li><strong>Image Dimensions:</strong> Width and height in pixels</li>
              <li><strong>Field of View:</strong> Camera viewing angle (degrees)</li>
              <li><strong>Sensor Width:</strong> Physical camera sensor size (mm)</li>
            </ul>
          </div>
          
          <p><strong>📐 Key Parameters:</strong></p>
          <ul>
            <li><strong># Width Segments:</strong> Number of width measurements along the whale's body (typically 5-10)</li>
            <li><strong>Altitude Offset:</strong> Manual correction if barometric altitude is inaccurate</li>
          </ul>
          
          <button 
            className="help-controls-button" 
            onClick={() => setShowSidebarDetails(prev => !prev)}
            aria-expanded={showSidebarDetails}
            aria-controls="sidebar-details"
            style={toggleButtonStyles}
          >
            {showSidebarDetails ? "Hide Parameter Details" : "Show All Parameter Details"}
          </button>
          {showSidebarDetails && (
            <div style={{ background: "#f8f9fa", padding: "12px", borderRadius: "6px", margin: "10px 0" }}>
              <ul style={{ paddingLeft: "20px", color: "#333333" }} id="sidebar-details">
                <li><strong>Altitude (m):</strong> Drone height when the image was taken. Critical for scale calculation.</li>
                <li><strong>Altitude Offset (m):</strong> Manual adjustment if barometric readings are off due to weather.</li>
                <li><strong>Image Width/Height (px):</strong> Pixel dimensions of your image (auto-detected).</li>
                <li><strong>Focal Length (mm):</strong> Camera lens focal length (auto-detected from EXIF).</li>
                <li><strong>Field of View (°):</strong> Camera's angular field of view (calculated or detected).</li>
                <li><strong>Sensor Width (mm):</strong> Physical width of camera sensor (e.g., 13.2mm for 1" sensor).</li>
                <li><strong># Width Segments:</strong> How many width measurements along the whale's body (5-10 typical).</li>
                <li><strong>Crosshair Size:</strong> Visual size of measurement crosshairs (adjust for visibility).</li>
                <li><strong>Colors:</strong> Customize measurement overlay colors for better visibility.</li>
              </ul>
            </div>
          )}
        </>
      )
    },
    {
      title: "3. ✅ Submit Configuration",
      text: (
        <>
          <p>Once your parameters are set, submit the configuration to enable measurement tools:</p>
          
          <div style={{background: "#fff3cd", padding: "12px", borderRadius: "6px", margin: "10px 0"}}>
            <strong>⚠️ Before Submitting:</strong>
            <ul>
              <li>Verify all auto-scraped values look correct</li>
              <li>Set appropriate number of width segments</li>
              <li>Enter whale name for proper data organization</li>
            </ul>
          </div>
          
          <p><strong>What happens when you submit:</strong></p>
          <ol>
            <li>System calculates pixel dimension (meters per pixel)</li>
            <li>Measurement tools become available in the top toolbar</li>
            <li>Whale ID is assigned and saved to database (if logged in)</li>
          </ol>
          
          <div style={{background: "#e8f5e8", padding: "12px", borderRadius: "6px", margin: "10px 0"}}>
            <strong>💾 Data Persistence:</strong>
            <p>If you're logged in, your whale names and measurements are saved permanently. Anonymous users' data is stored temporarily in the session.</p>
          </div>
        </>
      )
    },
    {
      title: "4. 📏 Master the Ruler Tool",
      text: (
        <>
          <p>The ruler tool is your primary measurement instrument. It measures total length and body width at multiple points:</p>
          
          <div style={{background: "#f0f8ff", padding: "12px", borderRadius: "6px", margin: "10px 0"}}>
            <strong>🎯 Two Ruler Modes:</strong>
            <br/>
            <strong>Straight Ruler:</strong> Click → Click (for straight whales)
            <br/>
            <strong>Curved Ruler:</strong> Hold Shift → Click multiple points → Release Shift (for curved whales)
          </div>
          
          <p><strong>Step-by-step process:</strong></p>
          <ol>
            <li><strong>Activate:</strong> Click the 📏 tool in top toolbar</li>
            <li><strong>Set spine:</strong> Click rostrum (nose), then tail (or multiple points for curves)</li>
            <li><strong>Adjust crosshairs:</strong> Drag red crosshairs to whale's body edges</li>
            <li><strong>Finalize:</strong> Click "Finalize Ruler" button</li>
          </ol>
          
          <div style={{background: "#e8f5e8", padding: "12px", borderRadius: "6px", margin: "10px 0"}}>
            <strong>🎨 Visual Guide:</strong>
            <ul>
              <li><strong>Red dots:</strong> Spine measurement points</li>
              <li><strong>Yellow line:</strong> Whale's spine/total length</li>
              <li><strong>Red crosshairs:</strong> Width measurement points (drag to adjust)</li>
              <li><strong>Yellow segments:</strong> Width measurement lines</li>
            </ul>
          </div>
          
          <p><strong>⚡ Pro Tips:</strong></p>
          <ul>
            <li>For curved whales, use 5-8 spine points for accuracy</li>
            <li>Drag crosshairs to the widest part of the whale at each segment</li>
            <li>Zoom in for precise crosshair placement</li>
            <li>The ruler generates both total length and multiple width measurements</li>
          </ul>
        </>
      )
    },
    {
      title: "5. 🛠️ Additional Measurement Tools",
      text: (
        <>
          <p>WhaleScale provides specialized tools for different measurement needs:</p>
          
          <div style={{background: "#fff8dc", padding: "12px", borderRadius: "6px", margin: "10px 0"}}>
            <strong>✏️ Manual Curve Tool</strong>
            <ul>
              <li><strong>Use for:</strong> Curved features like fluke span, pectoral fins</li>
              <li><strong>How to:</strong> Click points along the curve path</li>
              <li><strong>Output:</strong> Total curved distance in meters</li>
            </ul>
          </div>
          
          <div style={{background: "#f0e6ff", padding: "12px", borderRadius: "6px", margin: "10px 0"}}>
            <strong>🔲 Area Tool</strong>
            <ul>
              <li><strong>Use for:</strong> Body surface area, fluke area, scars</li>
              <li><strong>How to:</strong> Click points around the perimeter</li>
              <li><strong>Output:</strong> Enclosed area in square meters</li>
              <li><strong>Tip:</strong> Need at least 3 points to calculate area</li>
            </ul>
          </div>
          
          <div style={{background: "#ffe6e6", padding: "12px", borderRadius: "6px", margin: "10px 0"}}>
            <strong>📐 Angle Tool</strong>
            <ul>
              <li><strong>Use for:</strong> Fluke angles, body curvature, dive angles</li>
              <li><strong>How to:</strong> Click 3 points (first point, vertex, third point)</li>
              <li><strong>Output:</strong> Angle in degrees</li>
              <li><strong>Note:</strong> Middle point is the vertex of the angle</li>
            </ul>
          </div>
          
          <p><strong>🎮 Tool Controls:</strong></p>
          <ul>
            <li>Click tool icon to activate/deactivate</li>
            <li>Tools show real-time preview while measuring</li>
            <li>Use "Clear" button to restart a measurement</li>
            <li>Each tool shows specific finalize button when ready</li>
          </ul>
        </>
      )
    },
    {
      title: "6. 🐋 Advanced: Body Condition Analysis",
      text: (
        <>
          <p>Calculate whale body condition metrics for health assessment:</p>
          
          <div style={{background: "#e8f5e8", padding: "12px", borderRadius: "6px", margin: "10px 0"}}>
            <strong>📊 What it calculates:</strong>
            <ul>
              <li><strong>Body Volume:</strong> Estimated 3D volume in cubic meters</li>
              <li><strong>Body Area Index:</strong> Relative body condition metric</li>
              <li><strong>Surface Area:</strong> Estimated body surface area</li>
            </ul>
          </div>
          
          <p><strong>Requirements:</strong></p>
          <ul>
            <li>Complete ruler measurement with at least 3 width segments</li>
            <li>Accurate width crosshair placement</li>
            <li>Proper altitude and focal length data</li>
          </ul>
          
          <p><strong>How to use:</strong></p>
          <ol>
            <li>Complete a ruler measurement first</li>
            <li>Click "Calculate Body Volume from Ruler Data"</li>
            <li>System calculates multiple body condition metrics</li>
            <li>Results appear in the Data section</li>
          </ol>
          
          <div style={{background: "#fff3cd", padding: "12px", borderRadius: "6px", margin: "10px 0"}}>
            <strong>⚠️ Important:</strong> Body condition analysis requires high-quality measurements with accurate width placements. This is most useful for research applications studying whale health and condition over time.
          </div>
        </>
      )
    },
    {
      title: "7. 💾 Data Management & Export",
      text: (
        <>
          <p>WhaleScale provides comprehensive data management for your measurements:</p>
          
          <div style={{background: "#f0f8ff", padding: "12px", borderRadius: "6px", margin: "10px 0"}}>
            <strong>📊 Data Organization:</strong>
            <ul>
              <li><strong>By Whale:</strong> All measurements grouped by whale name/ID</li>
              <li><strong>By Session:</strong> Current session data vs. saved data</li>
              <li><strong>Comprehensive:</strong> Includes metadata, coordinates, and measurements</li>
            </ul>
          </div>
          
          <p><strong>🔄 Data Viewing Options:</strong></p>
          <ul>
            <li><strong>"View Saved Data":</strong> Browse all your previous measurements</li>
            <li><strong>Group by Whale:</strong> See all measurements for each whale</li>
            <li><strong>Load Measurements:</strong> Reload previous measurements into viewer</li>
            <li><strong>Delete Management:</strong> Remove unwanted images or measurements</li>
          </ul>
          
          <div style={{background: "#e8f5e8", padding: "12px", borderRadius: "6px", margin: "10px 0"}}>
            <strong>📤 Export Features:</strong>
            <ul>
              <li><strong>CSV Export:</strong> All measurements in spreadsheet format</li>
              <li><strong>Multi-whale Export:</strong> Select specific whales to include</li>
              <li><strong>Complete Metadata:</strong> Includes camera settings, GPS, timestamps</li>
              <li><strong>Width Segments:</strong> Individual width measurements included</li>
            </ul>
          </div>
          
          <p><strong>🔐 Account Benefits:</strong></p>
          <ul>
            <li><strong>Permanent Storage:</strong> Your data is saved forever</li>
            <li><strong>Cross-device Access:</strong> Access from any computer</li>
            <li><strong>Batch Processing:</strong> Process multiple images efficiently</li>
            <li><strong>Advanced Export:</strong> Select exactly what data to export</li>
          </ul>
        </>
      )
    },
    {
      title: "8. 🔬 Xcertainty: Advanced Uncertainty Analysis",
      text: (
        <>
          <p>Xcertainty provides Bayesian statistical analysis of your measurements with uncertainty quantification:</p>
          
          <div style={{background: "#f0e6ff", padding: "12px", borderRadius: "6px", margin: "10px 0"}}>
            <strong>🎯 What Xcertainty Does:</strong>
            <ul>
              <li>Quantifies measurement uncertainty using Bayesian statistics</li>
              <li>Accounts for equipment calibration errors</li>
              <li>Provides confidence intervals for measurements</li>
              <li>Analyzes measurement precision and reliability</li>
            </ul>
          </div>
          
          <p><strong>📊 Analysis Types Available:</strong></p>
          <ul>
            <li><strong>Independent Length:</strong> Basic uncertainty analysis (recommended)</li>
            <li><strong>Non-decreasing Length:</strong> For growth studies over time</li>
            <li><strong>Growth Curve:</strong> Population-level growth modeling</li>
            <li><strong>Calibration:</strong> Equipment calibration analysis</li>
          </ul>
          
          <div style={{background: "#e8f5e8", padding: "12px", borderRadius: "6px", margin: "10px 0"}}>
            <strong>🔍 How to Use:</strong>
            <ol>
              <li>Switch to "Xcertainty" tab</li>
              <li>Select whale measurements to analyze</li>
              <li>Choose analysis type (start with "Independent Length")</li>
              <li>Configure MCMC parameters if needed</li>
              <li>Run analysis and view uncertainty results</li>
            </ol>
          </div>
          
          <p><strong>📈 Results Include:</strong></p>
          <ul>
            <li>Mean length estimate with confidence intervals</li>
            <li>Measurement uncertainty quantification</li>
            <li>Equipment calibration assessment</li>
            <li>Statistical diagnostic information</li>
          </ul>
        </>
      )
    },
    {
      title: "9. 🎯 Best Practices & Tips",
      text: (
        <>
          <p>Follow these best practices for accurate and reliable measurements:</p>
          
          <div style={{background: "#fff3cd", padding: "12px", borderRadius: "6px", margin: "10px 0"}}>
            <strong>📷 Image Quality:</strong>
            <ul>
              <li>Use high-resolution images (8MP+)</li>
              <li>Ensure whale fills good portion of frame</li>
              <li>Avoid extreme angles or partial whale views</li>
              <li>Check for proper EXIF metadata</li>
            </ul>
          </div>
          
          <div style={{background: "#e8f5e8", padding: "12px", borderRadius: "6px", margin: "10px 0"}}>
            <strong>📐 Measurement Accuracy:</strong>
            <ul>
              <li>Verify altitude readings (check weather conditions)</li>
              <li>Use altitude offset for barometric pressure corrections</li>
              <li>Place measurement points at anatomical landmarks</li>
              <li>For ruler: rostrum tip to fluke notch for total length</li>
              <li>For widths: place at widest point of each body segment</li>
            </ul>
          </div>
          
          <div style={{background: "#f0f8ff", padding: "12px", borderRadius: "6px", margin: "10px 0"}}>
            <strong>🗂️ Data Organization:</strong>
            <ul>
              <li>Use consistent whale naming conventions</li>
              <li>Include date/location info in whale names if helpful</li>
              <li>Create account for permanent data storage</li>
              <li>Export data regularly as backup</li>
            </ul>
          </div>
          
          <p><strong>⚠️ Common Issues & Solutions:</strong></p>
          <ul>
            <li><strong>Missing metadata:</strong> Manually enter altitude/focal length</li>
            <li><strong>Inaccurate altitude:</strong> Use altitude offset for corrections</li>
            <li><strong>Blurry measurements:</strong> Zoom in for precise point placement</li>
            <li><strong>Tool not working:</strong> Make sure to submit sidebar first</li>
          </ul>
        </>
      )
    },
    {
      title: "🎉 You're Ready to Measure Whales!",
      text: (
        <>
          <p><strong>Congratulations!</strong> You now know how to use WhaleScale for professional whale photogrammetry.</p>
          
          <div style={{background: "#e8f5e8", padding: "12px", borderRadius: "6px", margin: "10px 0"}}>
            <strong>🚀 Quick Start Checklist:</strong>
            <ol>
              <li>✅ Upload high-quality drone image</li>
              <li>✅ Set whale name and verify parameters</li>
              <li>✅ Submit configuration</li>
              <li>✅ Use ruler tool for length and width measurements</li>
              <li>✅ Export your data</li>
            </ol>
          </div>
          
          <div style={{background: "#f0f8ff", padding: "12px", borderRadius: "6px", margin: "10px 0"}}>
            <strong>📚 Additional Resources:</strong>
            <ul>
              <li>Create an account for permanent data storage</li>
              <li>Try Xcertainty for advanced uncertainty analysis</li>
              <li>Use body condition analysis for health research</li>
              <li>Export data in CSV format for further analysis</li>
            </ul>
          </div>
          
          <p><strong>🔄 Need Help?</strong> You can always return to this tutorial from the ❓ button in the toolbar, or switch between different help sections.</p>
          
          <div style={{background: "#fff3cd", padding: "12px", borderRadius: "6px", margin: "10px 0"}}>
            <strong>🎯 Remember:</strong> Good measurements require good images and careful attention to anatomical landmarks. Take your time with crosshair placement for the most accurate results!
          </div>
        </>
      )
    }
  ];

  const helpSections = {
    'getting-started': {
      title: '🚀 Getting Started',
      content: (
        <div>
          <h3>Welcome to WhaleScale</h3>
          <p>WhaleScale is a professional photogrammetric measurement tool for whale research. This comprehensive guide will help you master all aspects of the system.</p>
          
          <div style={{background: "#f0f8ff", padding: "15px", borderRadius: "8px", margin: "15px 0"}}>
            <h4>🎯 Quick Start</h4>
            <ol>
              <li><strong>Upload Image:</strong> Add your drone whale image</li>
              <li><strong>Configure:</strong> Set whale name and verify parameters</li>
              <li><strong>Submit:</strong> Enable measurement tools</li>
              <li><strong>Measure:</strong> Use the ruler tool for primary measurements</li>
              <li><strong>Export:</strong> Save your data</li>
            </ol>
          </div>
          
          <div style={{background: "#e8f5e8", padding: "15px", borderRadius: "8px", margin: "15px 0"}}>
            <h4>📋 System Requirements</h4>
            <ul>
              <li>High-quality drone images with EXIF metadata</li>
              <li>Modern web browser (Chrome, Firefox, Safari, Edge)</li>
              <li>Stable internet connection</li>
              <li>Account recommended for data persistence</li>
            </ul>
          </div>
        </div>
      )
    },
    'image-management': {
      title: '📷 Image Management',
      content: (
        <div>
          <h3>Working with Images</h3>
          
          <div style={{background: "#fff3cd", padding: "15px", borderRadius: "8px", margin: "15px 0"}}>
            <h4>📄 Image Requirements</h4>
            <ul>
              <li><strong>Format:</strong> JPG, PNG, TIFF with EXIF data</li>
              <li><strong>Quality:</strong> High resolution (8MP+ recommended)</li>
              <li><strong>Content:</strong> Clear aerial view of whale</li>
              <li><strong>Metadata:</strong> GPS altitude, focal length, camera settings</li>
            </ul>
          </div>
          
          <div style={{background: "#f0f8ff", padding: "15px", borderRadius: "8px", margin: "15px 0"}}>
            <h4>⬆️ Upload Methods</h4>
            <ul>
              <li><strong>Sidebar Button:</strong> Click "Add Image" in the left panel</li>
              <li><strong>Drag & Drop:</strong> Drop image onto the whale cartoon</li>
              <li><strong>File Browser:</strong> Standard file selection dialog</li>
            </ul>
          </div>
          
          <div style={{background: "#e8f5e8", padding: "15px", borderRadius: "8px", margin: "15px 0"}}>
            <h4>🔍 Automatic Metadata Extraction</h4>
            <p>WhaleScale automatically extracts:</p>
            <ul>
              <li>GPS altitude and coordinates</li>
              <li>Camera focal length and settings</li>
              <li>Image dimensions and orientation</li>
              <li>Timestamp and camera information</li>
              <li>Field of view calculations</li>
            </ul>
          </div>
          
          <h4>💡 Best Practices</h4>
          <ul>
            <li>Ensure whale fills significant portion of frame</li>
            <li>Avoid extreme angles or partial views</li>
            <li>Check weather conditions for altitude accuracy</li>
            <li>Verify image sharpness and contrast</li>
          </ul>
        </div>
      )
    },
    'whale-identification': {
      title: '🐋 Whale Identification',
      content: (
        <div>
          <h3>Managing Whale Data</h3>
          
          <div style={{background: "#e8f5e8", padding: "15px", borderRadius: "8px", margin: "15px 0"}}>
            <h4>🏷️ Whale Naming System</h4>
            <ul>
              <li><strong>Persistent Names:</strong> Enter once, use across multiple images</li>
              <li><strong>Auto-ID Generation:</strong> System creates unique IDs (e.g., "Humpback1", "Humpback2")</li>
              <li><strong>Batch Processing:</strong> Same name groups measurements together</li>
              <li><strong>Session Continuity:</strong> Names persist during your session</li>
            </ul>
          </div>
          
          <div style={{background: "#f0f8ff", padding: "15px", borderRadius: "8px", margin: "15px 0"}}>
            <h4>📊 Data Organization</h4>
            <p>Your whale data is organized by:</p>
            <ul>
              <li><strong>Whale ID:</strong> Unique identifier for each whale</li>
              <li><strong>Images:</strong> All images associated with that whale</li>
              <li><strong>Measurements:</strong> All measurement data per whale</li>
              <li><strong>Sessions:</strong> Current vs. saved data tracking</li>
            </ul>
          </div>
          
          <h4>🔍 Source Indicators</h4>
          <p>Data sources are marked with icons:</p>
          <ul>
            <li><strong>🔴 Current Session:</strong> Data from current measurement session</li>
            <li><strong>💾 Database:</strong> Permanently saved data</li>
            <li><strong>✅ Metadata:</strong> Information from measurement metadata</li>
            <li><strong>📄 Filename:</strong> Data extracted from image filename</li>
          </ul>
          
          <h4>💡 Naming Best Practices</h4>
          <ul>
            <li>Use descriptive names: "BlueWhale_Adult", "Humpback_Calf"</li>
            <li>Include location/date if needed: "Monterey_2024_01"</li>
            <li>Avoid spaces and special characters</li>
            <li>Be consistent across your research project</li>
          </ul>
        </div>
      )
    },
    'parameters': {
      title: '⚙️ Parameters & Configuration',
      content: (
        <div>
          <h3>Measurement Parameters</h3>
          
          <div style={{background: "#fff3cd", padding: "15px", borderRadius: "8px", margin: "15px 0"}}>
            <h4>🔧 Auto-Scrape Settings</h4>
            <p>Enable checkboxes to automatically extract values from image metadata:</p>
            <ul>
              <li><strong>Altitude:</strong> Drone height from GPS/barometer</li>
              <li><strong>Focal Length:</strong> Camera lens focal length (mm)</li>
              <li><strong>Image Dimensions:</strong> Width and height in pixels</li>
              <li><strong>Field of View:</strong> Camera viewing angle</li>
              <li><strong>Sensor Width:</strong> Physical sensor dimensions</li>
            </ul>
          </div>
          
          <div style={{background: "#f0f8ff", padding: "15px", borderRadius: "8px", margin: "15px 0"}}>
            <h4>📐 Critical Parameters</h4>
            <ul>
              <li><strong>Altitude (m):</strong> Drone height - critical for scale calculation</li>
              <li><strong>Altitude Offset (m):</strong> Correction for barometric pressure errors</li>
              <li><strong>Focal Length (mm):</strong> Camera lens focal length</li>
              <li><strong>Sensor Width (mm):</strong> Physical camera sensor width (e.g., 13.2mm for 1" sensor)</li>
              <li><strong># Width Segments:</strong> Number of width measurements (5-10 typical)</li>
            </ul>
          </div>
          
          <div style={{background: "#e8f5e8", padding: "15px", borderRadius: "8px", margin: "15px 0"}}>
            <h4>🎨 Visual Settings</h4>
            <ul>
              <li><strong>Crosshair Size:</strong> Adjust visibility of measurement crosshairs</li>
              <li><strong>Crosshair Color:</strong> Choose color for width measurement points</li>
              <li><strong>Segment Color:</strong> Choose color for measurement lines</li>
            </ul>
          </div>
          
          <h4>⚠️ Parameter Validation</h4>
          <ul>
            <li>System validates all parameters before enabling tools</li>
            <li>Missing required values will prevent measurement</li>
            <li>Altitude and focal length are most critical</li>
            <li>Width segments must be greater than 0 for ruler measurements</li>
          </ul>
          
          <h4>💡 Common Issues</h4>
          <ul>
            <li><strong>No altitude data:</strong> Manually enter drone flight height</li>
            <li><strong>Wrong focal length:</strong> Check camera specifications</li>
            <li><strong>Bad weather:</strong> Use altitude offset for barometric corrections</li>
          </ul>
        </div>
      )
    },
    'measurement-tools': {
      title: '🛠️ Measurement Tools',
      content: (
        <div>
          <h3>Measurement Tools Guide</h3>
          
          <div style={{background: "#f0f8ff", padding: "15px", borderRadius: "8px", margin: "15px 0"}}>
            <h4>📏 Ruler Tool (Primary)</h4>
            <p><strong>Purpose:</strong> Total length and multiple width measurements</p>
            
            <p><strong>Two Modes:</strong></p>
            <ul>
              <li><strong>Straight:</strong> Click → Click (for straight whales)</li>
              <li><strong>Curved:</strong> Hold Shift → Click multiple points → Release Shift</li>
            </ul>
            
            <p><strong>Process:</strong></p>
            <ol>
              <li>Activate tool from toolbar</li>
              <li>Set spine line (rostrum to tail)</li>
              <li>Drag crosshairs to body edges</li>
              <li>Click "Finalize Ruler"</li>
            </ol>
          </div>
          
          <div style={{background: "#fff8dc", padding: "15px", borderRadius: "8px", margin: "15px 0"}}>
            <h4>✏️ Manual Curve Tool</h4>
            <p><strong>Purpose:</strong> Curved features (fluke span, pectoral fins)</p>
            <ul>
              <li>Click points along curve path</li>
              <li>Automatically calculates curved distance</li>
              <li>Good for irregular shapes</li>
              <li>Output: Total curved distance in meters</li>
            </ul>
          </div>
          
          <div style={{background: "#f0e6ff", padding: "15px", borderRadius: "8px", margin: "15px 0"}}>
            <h4>🔲 Area Tool</h4>
            <p><strong>Purpose:</strong> Surface areas (body area, scars, features)</p>
            <ul>
              <li>Click points around perimeter</li>
              <li>Minimum 3 points required</li>
              <li>Automatically closes polygon</li>
              <li>Output: Enclosed area in square meters</li>
            </ul>
          </div>
          
          <div style={{background: "#ffe6e6", padding: "15px", borderRadius: "8px", margin: "15px 0"}}>
            <h4>📐 Angle Tool</h4>
            <p><strong>Purpose:</strong> Angular measurements (fluke angles, body curvature)</p>
            <ul>
              <li>Click 3 points: first → vertex → third</li>
              <li>Middle point is the angle vertex</li>
              <li>Useful for behavioral analysis</li>
              <li>Output: Angle in degrees</li>
            </ul>
          </div>
          
          <h4>🎮 Tool Controls</h4>
          <ul>
            <li><strong>Activation:</strong> Click tool icon in top toolbar</li>
            <li><strong>Deactivation:</strong> Click same icon or choose another tool</li>
            <li><strong>Clear:</strong> Use "Clear" button to restart measurement</li>
            <li><strong>Finalize:</strong> Each tool shows completion button when ready</li>
          </ul>
          
          <h4>⌨️ Keyboard Shortcuts</h4>
          <ul>
            <li><strong>Shift + Click:</strong> Curved ruler mode</li>
            <li><strong>Escape:</strong> Cancel current measurement</li>
            <li><strong>Enter/Space:</strong> Add point at canvas center</li>
          </ul>
        </div>
      )
    },
    'body-condition': {
      title: '🐋 Body Condition Analysis',
      content: (
        <div>
          <h3>Advanced Body Condition Analysis</h3>
          
          <div style={{background: "#e8f5e8", padding: "15px", borderRadius: "8px", margin: "15px 0"}}>
            <h4>📊 What it Calculates</h4>
            <ul>
              <li><strong>Body Volume (BV):</strong> Estimated 3D volume in cubic meters</li>
              <li><strong>Body Area Index (BAI):</strong> Relative body condition metric</li>
              <li><strong>Surface Area (SA):</strong> Estimated total body surface area</li>
              <li><strong>Health Indicators:</strong> Metrics for assessing whale condition</li>
            </ul>
          </div>
          
          <div style={{background: "#fff3cd", padding: "15px", borderRadius: "8px", margin: "15px 0"}}>
            <h4>📋 Requirements</h4>
            <ul>
              <li>Complete ruler measurement first</li>
              <li>Minimum 3 width segments (5-7 recommended)</li>
              <li>Accurate crosshair placement at widest body points</li>
              <li>Proper altitude and focal length data</li>
              <li>High-quality whale image</li>
            </ul>
          </div>
          
          <div style={{background: "#f0f8ff", padding: "15px", borderRadius: "8px", margin: "15px 0"}}>
            <h4>🔬 Calculation Methods</h4>
            <ul>
              <li><strong>Volume Method:</strong> Circular cross-section approximation</li>
              <li><strong>Area Index:</strong> Parabolic body shape modeling</li>
              <li><strong>Surface Area:</strong> Elliptical body approximation</li>
              <li><strong>Statistical Analysis:</strong> Uncertainty quantification</li>
            </ul>
          </div>
          
          <h4>📈 Research Applications</h4>
          <ul>
            <li><strong>Health Assessment:</strong> Compare individual whale condition</li>
            <li><strong>Population Studies:</strong> Analyze group health trends</li>
            <li><strong>Temporal Analysis:</strong> Track condition changes over time</li>
            <li><strong>Environmental Impact:</strong> Correlate condition with environmental factors</li>
          </ul>
          
          <h4>💡 Best Practices</h4>
          <ul>
            <li>Use consistent measurement techniques across studies</li>
            <li>Ensure accurate width crosshair placement</li>
            <li>Document measurement conditions and methods</li>
            <li>Consider seasonal and behavioral factors</li>
          </ul>
          
          <h4>⚠️ Limitations</h4>
          <ul>
            <li>Assumes approximate body shape models</li>
            <li>Accuracy depends on measurement quality</li>
            <li>Best used for comparative analysis</li>
            <li>Not suitable for absolute volume determination</li>
          </ul>
        </div>
      )
    },
    'data-management': {
      title: '💾 Data Management',
      content: (
        <div>
          <h3>Managing Your Whale Data</h3>
          
          <div style={{background: "#f0f8ff", padding: "15px", borderRadius: "8px", margin: "15px 0"}}>
            <h4>📊 Data Organization</h4>
            <ul>
              <li><strong>By Whale:</strong> All measurements grouped by whale ID</li>
              <li><strong>By Image:</strong> All measurements per image</li>
              <li><strong>By Session:</strong> Current vs. previously saved data</li>
              <li><strong>Comprehensive:</strong> Includes metadata, coordinates, measurements</li>
            </ul>
          </div>
          
          <div style={{background: "#e8f5e8", padding: "15px", borderRadius: "8px", margin: "15px 0"}}>
            <h4>🔍 Viewing Options</h4>
            <ul>
              <li><strong>"View Saved Data":</strong> Browse all previous measurements</li>
              <li><strong>Group by Whale:</strong> Organize by individual whales</li>
              <li><strong>List All Images:</strong> Chronological view of all images</li>
              <li><strong>Filter and Search:</strong> Find specific measurements</li>
            </ul>
          </div>
          
          <div style={{background: "#fff3cd", padding: "15px", borderRadius: "8px", margin: "15px 0"}}>
            <h4>🔄 Data Actions</h4>
            <ul>
              <li><strong>Load Measurements:</strong> Reload previous measurements into viewer</li>
              <li><strong>Delete Images:</strong> Remove unwanted images and all measurements</li>
              <li><strong>Delete Measurements:</strong> Remove specific measurements only</li>
              <li><strong>Update Whale Info:</strong> Modify whale names and IDs</li>
            </ul>
          </div>
          
          <h4>💾 Storage Types</h4>
          <ul>
            <li><strong>Session Storage:</strong> Temporary data (anonymous users)</li>
            <li><strong>Database Storage:</strong> Permanent data (registered users)</li>
            <li><strong>Local Export:</strong> CSV files for external analysis</li>
          </ul>
          
          <h4>🔐 Account Benefits</h4>
          <ul>
            <li><strong>Permanent Storage:</strong> Data saved forever</li>
            <li><strong>Cross-device Access:</strong> Access from anywhere</li>
            <li><strong>Batch Processing:</strong> Efficient multi-image workflows</li>
            <li><strong>Advanced Features:</strong> Full export and management capabilities</li>
          </ul>
        </div>
      )
    },
    'export-import': {
      title: '📤 Export & Import',
      content: (
        <div>
          <h3>Data Export and Import</h3>
          
          <div style={{background: "#e8f5e8", padding: "15px", borderRadius: "8px", margin: "15px 0"}}>
            <h4>📄 CSV Export Features</h4>
            <ul>
              <li><strong>Complete Data:</strong> All measurements, metadata, and whale information</li>
              <li><strong>Multi-whale Export:</strong> Select specific whales to include</li>
              <li><strong>Horizontal Format:</strong> One row per whale with all measurements</li>
              <li><strong>Metadata Included:</strong> Camera settings, GPS, timestamps</li>
            </ul>
          </div>
          
          <div style={{background: "#f0f8ff", padding: "15px", borderRadius: "8px", margin: "15px 0"}}>
            <h4>📊 Export Data Structure</h4>
            <p><strong>Core Fields:</strong></p>
            <ul>
              <li>Whale_ID, Whale_Name, Image_Count</li>
              <li>Focal_Length_mm, Altitude_m, Image_Width_px</li>
              <li>Pixel_Dimension_m_per_px</li>
              <li>Ruler_Length_m, Manual_Curve_Length_m</li>
              <li>Area_m2, Angle_degrees</li>
              <li>Body_Volume_m3, Body_Area_Index</li>
            </ul>
            
            <p><strong>Width Segments:</strong></p>
            <ul>
              <li>Width_Segment_1_m, Width_Segment_1_Percentage</li>
              <li>Width_Segment_2_m, Width_Segment_2_Percentage</li>
              <li>... (continues for all segments)</li>
            </ul>
          </div>
          
          <div style={{background: "#fff3cd", padding: "15px", borderRadius: "8px", margin: "15px 0"}}>
            <h4>⚙️ Export Options</h4>
            <ul>
              <li><strong>Single Whale:</strong> Export current session data only</li>
              <li><strong>Multiple Whales:</strong> Select from all saved whales</li>
              <li><strong>All Data:</strong> Export everything for backup</li>
              <li><strong>Filtered Export:</strong> Choose specific measurement types</li>
            </ul>
          </div>
          
          <h4>🔄 Export Process</h4>
          <ol>
            <li>Click "Export 📤" button in sidebar</li>
            <li>If logged in: Choose whales from selection modal</li>
            <li>If anonymous: Exports current session data</li>
            <li>CSV file downloads automatically</li>
          </ol>
          
          <h4>📁 File Management</h4>
          <ul>
            <li><strong>Filename Format:</strong> whalescale_[whale]_[date].csv</li>
            <li><strong>UTF-8 Encoding:</strong> Compatible with Excel and analysis software</li>
            <li><strong>Comma Separated:</strong> Standard CSV format</li>
            <li><strong>Header Row:</strong> Descriptive column names</li>
          </ul>
          
          <h4>💡 Analysis Tips</h4>
          <ul>
            <li>Import into R, Python, MATLAB for statistical analysis</li>
            <li>Use Excel for basic data exploration</li>
            <li>Combine with environmental data for correlation studies</li>
            <li>Archive exports regularly for data backup</li>
          </ul>
        </div>
      )
    },
    'xcertainty': {
      title: '🔬 Xcertainty Analysis',
      content: (
        <div>
          <h3>Advanced Uncertainty Analysis</h3>
          
          <div style={{background: "#f0e6ff", padding: "15px", borderRadius: "8px", margin: "15px 0"}}>
            <h4>🎯 What Xcertainty Does</h4>
            <ul>
              <li><strong>Bayesian Analysis:</strong> Quantifies measurement uncertainty</li>
              <li><strong>Equipment Calibration:</strong> Accounts for systematic errors</li>
              <li><strong>Confidence Intervals:</strong> Provides uncertainty bounds</li>
              <li><strong>Model Validation:</strong> Assesses measurement reliability</li>
            </ul>
          </div>
          
          <div style={{background: "#e8f5e8", padding: "15px", borderRadius: "8px", margin: "15px 0"}}>
            <h4>📊 Analysis Types</h4>
            <ul>
              <li><strong>Independent Length (✅ Recommended):</strong> Basic uncertainty analysis for individual measurements</li>
              <li><strong>Non-decreasing Length (🟡 Ready):</strong> For growth studies ensuring measurements don't decrease over time</li>
              <li><strong>Growth Curve (🔴 Needs Data):</strong> Population-level growth modeling across life stages</li>
              <li><strong>Calibration (🟡 Ready):</strong> Equipment calibration using known reference objects</li>
            </ul>
          </div>
          
          <div style={{background: "#f0f8ff", padding: "15px", borderRadius: "8px", margin: "15px 0"}}>
            <h4>🔍 How to Use Xcertainty</h4>
            <ol>
              <li><strong>Switch to Xcertainty Tab:</strong> Click "Xcertainty" in top navigation</li>
              <li><strong>Select Measurements:</strong> Choose whale data to analyze</li>
              <li><strong>Choose Analysis Type:</strong> Start with "Independent Length"</li>
              <li><strong>Configure Parameters:</strong> Set MCMC sampling parameters</li>
              <li><strong>Run Analysis:</strong> Click "Analyze" and wait for results</li>
            </ol>
          </div>
          
          <div style={{background: "#fff3cd", padding: "15px", borderRadius: "8px", margin: "15px 0"}}>
            <h4>⚙️ MCMC Parameters</h4>
            <ul>
              <li><strong>Iterations:</strong> Number of MCMC samples (1000 default)</li>
              <li><strong>Thinning:</strong> Sample retention rate (1 = keep all)</li>
              <li><strong>Burn-in:</strong> Fraction to discard (0.5 = 50%)</li>
              <li><strong>Sample Arrays:</strong> Include raw samples (increases file size)</li>
            </ul>
          </div>
          
          <h4>📈 Results Include</h4>
          <ul>
            <li><strong>Length Estimates:</strong> Mean length with confidence intervals</li>
            <li><strong>Uncertainty Metrics:</strong> Standard deviations and error bounds</li>
            <li><strong>Equipment Diagnostics:</strong> Barometer and camera calibration</li>
            <li><strong>Model Diagnostics:</strong> Convergence and sample quality metrics</li>
          </ul>
          
          <h4>📊 Interactive Results</h4>
          <ul>
            <li><strong>Overview Tab:</strong> Key results and summary statistics</li>
            <li><strong>Whale Measurements:</strong> Detailed measurement uncertainty</li>
            <li><strong>Equipment Calibration:</strong> Camera and altitude analysis</li>
            <li><strong>Model Diagnostics:</strong> Statistical validation metrics</li>
          </ul>
          
          <h4>💡 Research Applications</h4>
          <ul>
            <li><strong>Measurement Validation:</strong> Assess data quality and reliability</li>
            <li><strong>Method Comparison:</strong> Compare different measurement approaches</li>
            <li><strong>Uncertainty Reporting:</strong> Include error bounds in publications</li>
            <li><strong>Equipment Assessment:</strong> Evaluate camera and altitude accuracy</li>
          </ul>
        </div>
      )
    },
    'troubleshooting': {
      title: '🔧 Troubleshooting',
      content: (
        <div>
          <h3>Common Issues and Solutions</h3>
          
          <div style={{background: "#ffe6e6", padding: "15px", borderRadius: "8px", margin: "15px 0"}}>
            <h4>🚫 Tools Not Working</h4>
            <p><strong>Problem:</strong> Measurement tools are disabled</p>
            <p><strong>Solution:</strong></p>
            <ul>
              <li>Upload an image first</li>
              <li>Fill in required parameters (altitude, focal length)</li>
              <li>Click "Submit" in sidebar to enable tools</li>
              <li>Check that "# Width Segments" is set</li>
            </ul>
          </div>
          
          <div style={{background: "#fff3cd", padding: "15px", borderRadius: "8px", margin: "15px 0"}}>
            <h4>📏 Inaccurate Measurements</h4>
            <p><strong>Problem:</strong> Measurements seem wrong</p>
            <p><strong>Solutions:</strong></p>
            <ul>
              <li><strong>Check Altitude:</strong> Verify drone height is correct</li>
              <li><strong>Use Altitude Offset:</strong> Correct for barometric pressure errors</li>
              <li><strong>Verify Focal Length:</strong> Check camera specifications</li>
              <li><strong>Check Image Quality:</strong> Ensure sharp, clear whale image</li>
            </ul>
          </div>
          
          <div style={{background: "#e8f5e8", padding: "15px", borderRadius: "8px", margin: "15px 0"}}>
            <h4>📷 Missing Metadata</h4>
            <p><strong>Problem:</strong> Auto-scrape fields are empty</p>
            <p><strong>Solutions:</strong></p>
            <ul>
              <li>Manually enter altitude from flight logs</li>
              <li>Look up camera focal length from specifications</li>
              <li>Use standard sensor widths (13.2mm for 1" sensor)</li>
              <li>Calculate field of view from focal length if needed</li>
            </ul>
          </div>
          
          <div style={{background: "#f0e6ff", padding: "15px", borderRadius: "8px", margin: "15px 0"}}>
            <h4>🔧 Performance Issues</h4>
            <p><strong>Problem:</strong> App is slow or unresponsive</p>
            <p><strong>Solutions:</strong></p>
            <ul>
              <li>Use modern browser (Chrome, Firefox, Safari)</li>
              <li>Resize large images before upload</li>
              <li>Clear browser cache and cookies</li>
              <li>Check internet connection stability</li>
            </ul>
          </div>
          
          <h4>💾 Data Issues</h4>
          <ul>
            <li><strong>Lost Data:</strong> Create account for permanent storage</li>
            <li><strong>Can't Export:</strong> Ensure measurements are finalized first</li>
            <li><strong>Wrong Whale ID:</strong> Update whale name to regenerate ID</li>
            <li><strong>Duplicate Data:</strong> Check whale naming consistency</li>
          </ul>
          
          <h4>🔬 Xcertainty Problems</h4>
          <ul>
            <li><strong>Analysis Fails:</strong> Check that measurements exist and are valid</li>
            <li><strong>No Results:</strong> Verify measurement data is properly formatted</li>
            <li><strong>Convergence Issues:</strong> Increase MCMC iterations</li>
            <li><strong>Large Files:</strong> Disable "Include sample arrays" option</li>
          </ul>
          
          <h4>🆘 Getting Help</h4>
          <ul>
            <li>Check this help documentation first</li>
            <li>Try the step-by-step tutorial</li>
            <li>Verify your image meets requirements</li>
            <li>Create an account for better data persistence</li>
          </ul>
        </div>
      )
    },
    'best-practices': {
      title: '🎯 Best Practices',
      content: (
        <div>
          <h3>Professional Measurement Guidelines</h3>
          
          <div style={{background: "#e8f5e8", padding: "15px", borderRadius: "8px", margin: "15px 0"}}>
            <h4>📷 Image Quality Standards</h4>
            <ul>
              <li><strong>Resolution:</strong> Minimum 8MP, higher is better</li>
              <li><strong>Whale Coverage:</strong> Whale should fill significant portion of frame</li>
              <li><strong>Viewing Angle:</strong> As close to perpendicular as possible</li>
              <li><strong>Focus:</strong> Sharp, clear whale outline essential</li>
              <li><strong>Contrast:</strong> Good contrast between whale and water</li>
            </ul>
          </div>
          
          <div style={{background: "#f0f8ff", padding: "15px", borderRadius: "8px", margin: "15px 0"}}>
            <h4>📐 Measurement Accuracy</h4>
            <ul>
              <li><strong>Anatomical Landmarks:</strong> Rostrum tip to fluke notch for total length</li>
              <li><strong>Width Placement:</strong> Crosshairs at widest body point for each segment</li>
              <li><strong>Curved Whales:</strong> Use 5-8 spine points for accurate curve representation</li>
              <li><strong>Consistent Method:</strong> Use same measurement approach across studies</li>
              <li><strong>Environmental Factors:</strong> Consider sea state, lighting, whale behavior</li>
            </ul>
          </div>
          
          <div style={{background: "#fff3cd", padding: "15px", borderRadius: "8px", margin: "15px 0"}}>
            <h4>🛩️ Flight Operations</h4>
            <ul>
              <li><strong>Altitude Consistency:</strong> Maintain steady altitude during imaging</li>
              <li><strong>Weather Monitoring:</strong> Account for barometric pressure changes</li>
              <li><strong>Flight Logs:</strong> Record actual altitude for verification</li>
              <li><strong>Camera Settings:</strong> Use consistent exposure and focus settings</li>
              <li><strong>Battery Management:</strong> Ensure stable power for GPS accuracy</li>
            </ul>
          </div>
          
          <div style={{background: "#f0e6ff", padding: "15px", borderRadius: "8px", margin: "15px 0"}}>
            <h4>📊 Data Quality Control</h4>
            <ul>
              <li><strong>Measurement Validation:</strong> Cross-check measurements with expected values</li>
              <li><strong>Metadata Review:</strong> Verify all auto-scraped values make sense</li>
              <li><strong>Duplicate Prevention:</strong> Use consistent whale naming</li>
              <li><strong>Regular Backups:</strong> Export data frequently</li>
              <li><strong>Documentation:</strong> Record measurement conditions and methods</li>
            </ul>
          </div>
          
          <h4>🔬 Research Standards</h4>
          <ul>
            <li><strong>Reproducibility:</strong> Document all measurement parameters</li>
            <li><strong>Uncertainty Analysis:</strong> Use Xcertainty for error quantification</li>
            <li><strong>Method Validation:</strong> Compare with known standards when possible</li>
            <li><strong>Peer Review:</strong> Have measurements verified by another researcher</li>
          </ul>
          
          <h4>📈 Workflow Optimization</h4>
          <ul>
            <li><strong>Batch Processing:</strong> Process multiple images of same whale together</li>
            <li><strong>Template Setup:</strong> Create measurement parameter templates</li>
            <li><strong>Quality Checkpoints:</strong> Review measurements before finalizing</li>
            <li><strong>Data Organization:</strong> Use systematic naming conventions</li>
          </ul>
          
          <h4>⚠️ Common Pitfalls to Avoid</h4>
          <ul>
            <li><strong>Rushing Measurements:</strong> Take time for accurate crosshair placement</li>
            <li><strong>Ignoring Weather:</strong> Always check barometric conditions</li>
            <li><strong>Inconsistent Methods:</strong> Use same anatomical landmarks</li>
            <li><strong>Poor Documentation:</strong> Record all measurement conditions</li>
            <li><strong>Skipping Validation:</strong> Always verify measurements make biological sense</li>
          </ul>
        </div>
      )
    }
  };

  return (
    <div 
      className="help-modal-overlay" 
      role="dialog" 
      aria-modal="true" 
      aria-labelledby="help-modal-title"
    >
      <div className="help-modal">
        {mode === "onboarding" ? (
          <>
            <h2 id="help-modal-title" style={modalTitleStyles}>{steps[step].title}</h2>
            <div className="help-step-text" aria-live="polite" style={contentTextStyles}>{steps[step].text}</div>
            <div className="help-controls" role="group" aria-label="Tutorial navigation">
              <button 
                disabled={step === 0} 
                onClick={() => setStep(s => s - 1)}
                aria-label="Previous step"
                style={step === 0 ? disabledButtonStyles : buttonStyles}
              >
                ← Back
              </button>
              <button 
                onClick={onClose}
                aria-label="Close tutorial"
                style={buttonStyles}
              >
                Close
              </button>
              <button 
                disabled={step === steps.length - 1} 
                onClick={() => setStep(s => s + 1)}
                aria-label="Next step"
                style={step === steps.length - 1 ? disabledButtonStyles : buttonStyles}
              >
                Next →
              </button>
            </div>
          </>
        ) : (
          <>
            <h2 id="help-modal-title" style={modalTitleStyles}>📘 WhaleScale Complete Guide</h2>
            
            {/* Section Navigation */}
            <div className="help-sections-nav" style={{ marginBottom: "20px", padding: "15px", backgroundColor: "#f8f9fa", borderRadius: "8px" }}>
              <h3 style={{ margin: "0 0 10px 0", fontSize: "16px" }}>📚 Documentation Sections</h3>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "5px" }}>
                {Object.entries(helpSections).map(([sectionId, section]) => (
                  <button
                    key={sectionId}
                    onClick={() => setActiveSection(sectionId)}
                    style={activeSection === sectionId ? activeSectionButtonStyles : sectionButtonStyles}
                  >
                    {section.title}
                  </button>
                ))}
              </div>
            </div>
            
            {/* Section Content */}
            <div className="help-section-content" style={contentTextStyles}>
              {helpSections[activeSection]?.content}
            </div>
            
            <div className="help-controls" style={{ marginTop: "30px", paddingTop: "20px", borderTop: "1px solid #ddd" }}>
              <button 
                onClick={() => {
                  setHelpMode("onboarding");
                  setShowHelp(true);
                  setStep(0);
                }}
                aria-label="Start interactive tutorial"
                style={buttonStyles}
              >
                🎯 Start Interactive Tutorial
              </button>

              <button 
                onClick={onClose}
                aria-label="Close help"
                style={buttonStyles}
              >
                Close
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
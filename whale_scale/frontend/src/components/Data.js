// File: data.js
// Authors: Alan Qiao, August Hao, Ciaran Burr
// Purpose: This React component displays all collected whale measurement data, including form inputs, curve lengths, area and angle metrics, and calculated body condition indices. 
// It also provides a CSV export feature that combines all available data into a downloadable report.
// The component makes the export function globally accessible via `window.exportDataToCSV` for triggering from other components like Sidebar.
// UPDATED: Enhanced export with horizontal format and whale selection functionality

import "./Data.css"
import React, { useCallback, useState } from "react"

export default function Data({ 
  formData, 
  rulerData, 
  manualCurveData, 
  areaData, 
  angleData, 
  bodyConditionData, 
  pixelDimension,
  currentWhaleId,
  user, 
  imageFile
}) {
  const [showExportModal, setShowExportModal] = useState(false);
  const [selectedWhales, setSelectedWhales] = useState(new Set());
  const [availableWhales, setAvailableWhales] = useState([]);
  const [isLoadingWhales, setIsLoadingWhales] = useState(false);

  // Function to fetch available whales for selection
  const fetchAvailableWhales = async () => {
    if (!user) {
      // Not logged in - check if we have ANY data to export
      const hasAnyData = formData || rulerData || manualCurveData || areaData || angleData || bodyConditionData;
      
      if (hasAnyData) {
        // Create whale entry with proper fallback naming
        const whaleName = formData?.whaleName || 
                        (imageFile?.name ? imageFile.name.replace(/\.[^/.]+$/, '') : null) ||
                        (currentWhaleId ? currentWhaleId.replace(/\d+$/, '') : null) ||
                        'Current Session';
        
        const whaleId = currentWhaleId || 
                      (imageFile?.name ? imageFile.name.replace(/\.[^/.]+$/, '') + '1' : null) ||
                      'current_session';
        
        const currentWhale = {
          id: 'current',
          whale_name: whaleName,
          whale_id: whaleId,
          measurement_count: (rulerData ? 1 : 0) + (manualCurveData ? 1 : 0) + 
                          (areaData ? 1 : 0) + (angleData ? 1 : 0) + (bodyConditionData ? 1 : 0),
          image_count: 1,
          source: 'current_session'
        };
        setAvailableWhales([currentWhale]);
        setSelectedWhales(new Set(['current']));
      } else {
        setAvailableWhales([]);
      }
      return;
    }

    // Logged in - fetch from database
    setIsLoadingWhales(true);
    try {
      const response = await fetch("/api/collatrix/get_user_images/", {
        method: "GET",
        credentials: 'include',
      });
      
      if (response.ok) {
        const data = await response.json();
        
        // Group by whale and get measurement counts
        const whaleGroups = {};
        for (const image of data.images) {
          const whaleName = image.whale_name || 'Unknown';
          const whaleId = image.whale_id || image.filename;
          
          if (!whaleGroups[whaleId]) {
            whaleGroups[whaleId] = {
              id: whaleId,
              whale_name: whaleName,
              whale_id: whaleId,
              measurement_count: 0,
              image_count: 0,
              source: 'database'
            };
          }
          
          whaleGroups[whaleId].measurement_count += image.measurement_count;
          whaleGroups[whaleId].image_count += 1;
        }

        // Add current session whale if it exists and is different
        if (currentWhaleId && !whaleGroups[currentWhaleId]) {
          const whaleName = formData?.whaleName || 
                          (imageFile?.name ? imageFile.name.replace(/\.[^/.]+$/, '') : null) ||
                          'Current Session';
          
          whaleGroups[currentWhaleId] = {
            id: currentWhaleId,
            whale_name: whaleName,
            whale_id: currentWhaleId,
            measurement_count: (rulerData ? 1 : 0) + (manualCurveData ? 1 : 0) + 
                            (areaData ? 1 : 0) + (angleData ? 1 : 0) + (bodyConditionData ? 1 : 0),
            image_count: 1,
            source: 'current_session'
          };
        }

        setAvailableWhales(Object.values(whaleGroups));
      }
    } catch (error) {
      console.error("Error fetching whales:", error);
    } finally {
      setIsLoadingWhales(false);
    }
  };

  // Function to fetch measurements for a specific whale
  const fetchWhaleMeasurements = async (whaleId) => {
    if (whaleId === 'current' || whaleId === currentWhaleId) {
      // Return current session data
      return {
        whale_id: currentWhaleId || 'current_session',
        whale_name: formData?.whaleName || 'Current Session',
        measurements: {
          ruler: rulerData,
          manual_curve: manualCurveData,
          area: areaData,
          angle: angleData,
          body_condition: bodyConditionData
        },
        form_data: formData,
        pixel_dimension: pixelDimension
      };
    }

    // Fetch from database for logged-in users
    try {
      const response = await fetch("/api/collatrix/get_user_images/", {
        credentials: 'include',
      });
      
      if (response.ok) {
        const data = await response.json();
        const whaleImages = data.images.filter(img => img.whale_id === whaleId);
        
        // Fetch measurements for each image
        const allMeasurements = [];
        for (const image of whaleImages) {
          const measurementResponse = await fetch(
            `/api/collatrix/get_image_measurements/?image_id=${image.id}`,
            { credentials: 'include' }
          );
          
          if (measurementResponse.ok) {
            const measurementData = await measurementResponse.json();
            allMeasurements.push(...measurementData.measurements);
          }
        }

        // CRITICAL FIX: Extract metadata with multiple fallback sources
        const extractedFormData = {};
        
        // 1. FIRST: Try to get from IMAGE-LEVEL data (most reliable)
        const firstImage = whaleImages[0] || {};
        extractedFormData.focalLength = firstImage.focal_length_mm;
        extractedFormData.altitude = firstImage.gps_altitude_m;
        extractedFormData.imageWidth = firstImage.image_width;
        extractedFormData.imageHeight = firstImage.image_height;
        extractedFormData.fov = firstImage.field_of_view_deg; // ✅ NOW EXTRACTED FROM IMAGE
        
        // 2. SECOND: Try to get from measurement metadata as backup
        let bestMetadata = null;
        let bestMetadataScore = 0;
        
        for (const measurement of allMeasurements) {
          let metadata = measurement.metadata || measurement.measurement_metadata || {};
          
          // Parse metadata if it's a string
          if (typeof metadata === 'string') {
            try {
              metadata = JSON.parse(metadata);
            } catch (e) {
              metadata = {};
            }
          }
          
          // Score metadata based on how many fields it has
          const metadataScore = Object.keys(metadata).length;
          if (metadataScore > bestMetadataScore) {
            bestMetadata = metadata;
            bestMetadataScore = metadataScore;
          }
        }
        
        // 3. THIRD: Use measurement metadata as fallback/override ONLY if image data is missing
        if (bestMetadata) {
          // Only use metadata if image data is missing
          extractedFormData.focalLength = extractedFormData.focalLength || bestMetadata.focal_length || bestMetadata.focalLength;
          extractedFormData.altitude = extractedFormData.altitude || bestMetadata.altitude || bestMetadata.gps_altitude_m;
          extractedFormData.altitudeOffset = bestMetadata.altitude_offset || bestMetadata.altitudeOffset;
          extractedFormData.imageWidth = extractedFormData.imageWidth || bestMetadata.image_width || bestMetadata.imageWidth;
          extractedFormData.imageHeight = extractedFormData.imageHeight || bestMetadata.image_height || bestMetadata.imageHeight;
          
          // CRITICAL: Only use metadata FOV if image-level FOV is missing
          extractedFormData.fov = extractedFormData.fov || bestMetadata.field_of_view || bestMetadata.field_of_view_deg || bestMetadata.fov;
          
          // These are usually only in metadata
          extractedFormData.sensorWidth = bestMetadata.sensor_width || bestMetadata.sensorWidth;
          extractedFormData.altitudeOffset = bestMetadata.altitude_offset || bestMetadata.altitudeOffset;
        }
        
        // 4. FOURTH: Calculate pixel_dimension if we have the required data
        let pixelDimension = null;
        
        // Try to get from metadata first
        if (bestMetadata?.pixel_dimension || bestMetadata?.pixelDimension) {
          pixelDimension = bestMetadata.pixel_dimension || bestMetadata.pixelDimension;
        } 
        // If not in metadata, calculate it if we have the required fields
        else if (extractedFormData.altitude && extractedFormData.focalLength && 
                extractedFormData.imageWidth && extractedFormData.sensorWidth) {
          // Calculate using Option B formula: (altitude / focal_length) * (sensor_width / image_width)
          pixelDimension = (extractedFormData.altitude / extractedFormData.focalLength) * 
                          (extractedFormData.sensorWidth / extractedFormData.imageWidth);
        }
        else if (extractedFormData.altitude && extractedFormData.fov && extractedFormData.imageWidth) {
          // Calculate using Option A formula: scene_width / image_width
          const fovRad = (extractedFormData.fov * Math.PI) / 180;
          const sceneWidth = 2 * extractedFormData.altitude * Math.tan(fovRad / 2);
          pixelDimension = sceneWidth / extractedFormData.imageWidth;
        }

        console.log('✅ FIXED: Extracted form data for whale', whaleId, ':', extractedFormData);
        console.log('✅ FIXED: Calculated pixel dimension:', pixelDimension);

        return {
          whale_id: whaleId,
          whale_name: whaleImages[0]?.whale_name || whaleId,
          measurements: allMeasurements,
          images: whaleImages,
          form_data: extractedFormData, // ✅ NOW INCLUDES FOV FROM IMAGE
          pixel_dimension: pixelDimension // ✅ NOW PROPERLY CALCULATED
        };
      }
    } catch (error) {
      console.error(`Error fetching measurements for whale ${whaleId}:`, error);
    }
    
    return null;
  };

  // Helper function to escape CSV fields
  const escapeCSVField = (field) => {
    if (field === null || field === undefined) return '';
    const str = String(field);
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  // Enhanced export function with horizontal format
  const exportSelectedWhales = useCallback(async () => {
    if (selectedWhales.size === 0) {
      alert("Please select at least one whale to export");
      return;
    }

    try {
      console.log("Starting whale export...");
      
      // Collect all whale data
      const whaleDataArray = [];
      for (const whaleId of selectedWhales) {
        const whaleData = await fetchWhaleMeasurements(whaleId);
        if (whaleData) {
          whaleDataArray.push(whaleData);
        }
      }

      if (whaleDataArray.length === 0) {
        alert("No data found for selected whales");
        return;
      }

      // Create horizontal CSV format
      const csvRows = [];
      
      // HEADER ROW - All possible measurement columns
      const headers = [
        'Whale_ID',
        'Whale_Name',
        'Image_Count',
        'Total_Measurements',
        // Form data headers
        'Focal_Length_mm',
        'Altitude_m',
        'Altitude_Offset_m',
        'Image_Width_px',
        'Image_Height_px',
        'Field_of_View_deg',
        'Sensor_Width_mm',
        'Width_Segments',
        'Pixel_Dimension_m_per_px',
        // Measurement headers
        'Ruler_Length_m',
        'Ruler_Segments_Count',
        'Manual_Curve_Length_m',
        'Manual_Curve_Points_Count',
        'Area_m2',
        'Area_Points_Count',
        'Angle_degrees',
        'Angle_Points_Count',
        'Body_Volume_m3',
        'Body_Area_Index',
        'Body_Surface_Area_m2'
      ];

      // Add width segment headers dynamically
      const maxWidthSegments = Math.max(...whaleDataArray.map(whale => {
        if (whale.measurements?.ruler?.widthSegments) {
          return whale.measurements.ruler.widthSegments.length;
        } else if (Array.isArray(whale.measurements)) {
          // Check database measurements for ruler_complete
          const rulerMeasurement = whale.measurements.find(m => 
            m.measurement_type === 'ruler_complete' && m.measurement_metadata?.width_segments
          );
          if (rulerMeasurement) {
            return rulerMeasurement.measurement_metadata.width_segments.length;
          }
        }
        return 0;
      }));

      for (let i = 1; i <= maxWidthSegments; i++) {
        headers.push(`Width_Segment_${i}_m`);
        headers.push(`Width_Segment_${i}_Percentage`);
      }

      csvRows.push(headers.join(','));

      // Sort whales alphabetically by name, then by ID
      whaleDataArray.sort((a, b) => {
        // First sort by whale name
        const nameA = (a.whale_name || '').toLowerCase();
        const nameB = (b.whale_name || '').toLowerCase();
        
        if (nameA !== nameB) {
          return nameA.localeCompare(nameB);
        }
        
        // If same name, sort by whale ID
        const idA = (a.whale_id || '').toLowerCase();
        const idB = (b.whale_id || '').toLowerCase();
        return idA.localeCompare(idB);
      });

      // DATA ROWS - One row per whale
      for (const whale of whaleDataArray) {
        const row = [];
        
        // Basic whale info
        row.push(escapeCSVField(whale.whale_id));
        row.push(escapeCSVField(whale.whale_name));
        row.push(whale.images?.length || 1);
        
        // Count total measurements
        let totalMeasurements = 0;
        if (whale.measurements) {
          if (Array.isArray(whale.measurements)) {
            // FIXED: Don't count individual TL_w segments as separate measurements
            const uniqueTypes = new Set();
            whale.measurements.forEach(m => {
              if (m.measurement_type === 'ruler_complete' || m.measurement_type === 'ruler' || m.measurement_type === 'TL') {
                uniqueTypes.add('ruler');
              } else if (m.measurement_type.startsWith('TL_w')) {
                // Skip individual width segments - they're part of ruler
              } else {
                uniqueTypes.add(m.measurement_type);
              }
            });
            totalMeasurements = uniqueTypes.size;
          } else {
            // Current session format
            totalMeasurements = Object.values(whale.measurements).filter(m => m !== null).length;
          }
        }
        row.push(totalMeasurements);

        const formData = whale.form_data || {};
        const firstImage = whale.images?.[0] || {};

        // Use extracted form data with proper fallbacks
        row.push(formData.focalLength || firstImage.focal_length_mm || '');
        row.push(formData.altitude || firstImage.gps_altitude_m || '');
        row.push(formData.altitudeOffset || ''); // This is usually only in metadata
        row.push(formData.imageWidth || firstImage.image_width || '');
        row.push(formData.imageHeight || firstImage.image_height || '');
        row.push(formData.fov || firstImage.field_of_view_deg || ''); // FIXED: Now uses extracted fov
        row.push(formData.sensorWidth || ''); // FIXED: Now uses extracted sensor width
        
        // TEMP: We'll calculate this after we extract ruler data below
        const widthSegmentsCountIndex = row.length; // Remember position to update later
        row.push(''); // Placeholder for width segments count
        row.push(whale.pixel_dimension || ''); // FIXED: Now uses extracted pixel dimension

        // Extract measurement data
        let rulerData = null;
        let curveData = null;
        let areaData = null;
        let angleData = null;
        let bodyConditionData = null;

        if (Array.isArray(whale.measurements)) {
          // Database format - find latest of each type
          const rulerMeasurement = whale.measurements.find(m => 
            m.measurement_type === 'ruler' || m.measurement_type === 'ruler_complete' || m.measurement_type === 'TL'
          );
          const curveMeasurement = whale.measurements.find(m => m.measurement_type === 'curve_length');
          const areaMeasurement = whale.measurements.find(m => m.measurement_type === 'area');
          const angleMeasurement = whale.measurements.find(m => m.measurement_type === 'angle');
          const bodyConditionMeasurement = whale.measurements.find(m => m.measurement_type === 'body_condition');

          if (rulerMeasurement) {
            rulerData = {
              curveLength: rulerMeasurement.scaled_dimension,
              widthSegments: []
            };
            
            // Extract width segments from metadata if available
            const metadata = rulerMeasurement.measurement_metadata || rulerMeasurement.metadata;
            if (metadata && metadata.width_segments) {
              rulerData.widthSegments = metadata.width_segments.map(seg => ({
                length: seg.scaled_dimension,
                index: seg.measurement_type?.replace('TL_w', '') || '0'
              }));
            }
          }

          if (curveMeasurement) {
            curveData = {
              curveLength: curveMeasurement.scaled_dimension,
              curvePoints: curveMeasurement.coordinate_data || []
            };
          }

          if (areaMeasurement) {
            areaData = {
              area: areaMeasurement.scaled_dimension,
              polygonPoints: areaMeasurement.coordinate_data || []
            };
          }

          if (angleMeasurement) {
            angleData = {
              angle: angleMeasurement.scaled_dimension,
              anglePoints: angleMeasurement.coordinate_data || []
            };
          }

          if (bodyConditionMeasurement) {
            let metadata = bodyConditionMeasurement.measurement_metadata || bodyConditionMeasurement.metadata || {};
            
            // Parse metadata if it's a string
            if (typeof metadata === 'string') {
              try {
                metadata = JSON.parse(metadata);
              } catch (e) {
                metadata = {};
              }
            }
            
            bodyConditionData = {
              volume: metadata.body_volume || bodyConditionMeasurement.scaled_dimension,
              areaIndex: metadata.body_area_index,
              surfaceArea: metadata.surface_area,
              fullResults: metadata.full_results || {},
              whaleId: metadata.whale_id || whale.whale_id
            };
            
            console.log(`✅ Found body condition measurement for ${whale.whale_id}:`, bodyConditionData);
          } else {
            console.log(`⚠️ No body condition measurement found for ${whale.whale_id}`);
          }
        } else {
          // Current session format
          rulerData = whale.measurements?.ruler;
          curveData = whale.measurements?.manual_curve;
          areaData = whale.measurements?.area;
          angleData = whale.measurements?.angle;
          bodyConditionData = whale.measurements?.body_condition;
        }

        // Ruler measurements
        row.push(rulerData?.curveLength?.toFixed(4) || '');
        row.push(rulerData?.widthSegments?.length || '');

        // Manual curve measurements
        row.push(curveData?.curveLength?.toFixed(4) || '');
        row.push(curveData?.curvePoints?.length || '');

        // Area measurements
        row.push(areaData?.area?.toFixed(4) || '');
        row.push(areaData?.polygonPoints?.length || '');

        // Angle measurements
        row.push(angleData?.angle?.toFixed(2) || '');
        row.push(angleData?.anglePoints?.length || '');

        // Body condition measurements
        row.push(bodyConditionData?.volume?.toFixed(4) || '');
        row.push(bodyConditionData?.areaIndex?.toFixed(4) || '');
        row.push(bodyConditionData?.surfaceArea?.toFixed(4) || '');

        // Width segments
        for (let i = 1; i <= maxWidthSegments; i++) {
          const segment = rulerData?.widthSegments?.[i-1];
          row.push(segment?.length || '');
          row.push(segment?.index || '');
        }

        // NOW update the Width_Segments column with actual count
        row[widthSegmentsCountIndex] = rulerData?.widthSegments?.length || '';

        csvRows.push(row.join(','));
      }

      // Create and download file
      const csvContent = csvRows.join('\n');
      const date = new Date().toISOString().slice(0, 10).replace(/-/g, "");
      const fileName = selectedWhales.size === 1 
        ? `whalescale_${Array.from(selectedWhales)[0]}_${date}.csv`
        : `whalescale_multiple_whales_${date}.csv`;

      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      
      const link = document.createElement('a');
      link.setAttribute('href', url);
      link.setAttribute('download', fileName);
      link.style.visibility = 'hidden';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      
      setTimeout(() => URL.revokeObjectURL(url), 100);
      
      setShowExportModal(false);
      console.log("Export completed successfully");

    } catch (err) {
      console.error("Error during export:", err);
      alert(`Export failed: ${err.message}`);
    }
  }, [selectedWhales, currentWhaleId, formData, rulerData, manualCurveData, areaData, angleData, bodyConditionData, pixelDimension]);

  // Original export function for backward compatibility and non-logged-in users
  const exportDataToCSV = useCallback(() => {
    if (!user) {
      // For non-logged-in users, just export current session
      if (!formData && !rulerData && !manualCurveData && !areaData && !angleData && !bodyConditionData) {
        alert("No data to export");
        return;
      }
      
      setSelectedWhales(new Set(['current']));
      const whaleName = formData?.whaleName || 
                 (imageFile?.name ? imageFile.name.replace(/\.[^/.]+$/, '') : null) ||
                 'Current Session';

      const whaleId = currentWhaleId || 
                    (imageFile?.name ? imageFile.name.replace(/\.[^/.]+$/, '') + '1' : null) ||
                    'current_session';
      setAvailableWhales([{
        id: 'current',
        whale_name: formData?.whaleName || 'Current Session',
        whale_id: currentWhaleId || 'current_session',
        measurement_count: (rulerData ? 1 : 0) + (manualCurveData ? 1 : 0) + 
                         (areaData ? 1 : 0) + (angleData ? 1 : 0) + (bodyConditionData ? 1 : 0),
        source: 'current_session'
      }]);
      
      // Directly export current session
      setTimeout(() => {
        exportSelectedWhales();
      }, 100);
    } else {
      // For logged-in users, show selection modal
      setShowExportModal(true);
      fetchAvailableWhales();
    }
  }, [user, exportSelectedWhales, formData, rulerData, manualCurveData, areaData, angleData, bodyConditionData, currentWhaleId]);

  // Expose export function globally
  React.useEffect(() => {
    window.exportDataToCSV = exportDataToCSV;
    console.log("Export function is now available at window.exportDataToCSV");
    
    return () => {
      delete window.exportDataToCSV;
      console.log("Export function removed from window");
    };
  }, [exportDataToCSV]);

  // Whale selection modal component
  const WhaleSelectionModal = () => (
    <div style={{
      position: 'fixed',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: 'rgba(0, 0, 0, 0.7)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 1000
    }}>
      <div style={{
        backgroundColor: 'white',
        padding: '30px',
        borderRadius: '8px',
        maxWidth: '600px',
        maxHeight: '80vh',
        overflow: 'auto',
        margin: '20px',
        boxShadow: '0 4px 20px rgba(0, 0, 0, 0.3)'
      }}>
        <h3 style={{ marginTop: 0, color: '#333' }}>📊 Select Whales to Export</h3>
        
        {isLoadingWhales ? (
          <p>Loading whales...</p>
        ) : (
          <>
            <div style={{ marginBottom: '20px' }}>
              <button
                onClick={() => setSelectedWhales(new Set(availableWhales.map(w => w.id)))}
                style={{ 
                  marginRight: '10px', 
                  padding: '8px 16px',
                  backgroundColor: '#4CAF50',
                  color: 'white',
                  border: 'none',
                  borderRadius: '4px',
                  cursor: 'pointer'
                }}
              >
                Select All ({availableWhales.length})
              </button>
              <button
                onClick={() => setSelectedWhales(new Set())}
                style={{ 
                  padding: '8px 16px',
                  backgroundColor: '#f5f5f5',
                  border: '1px solid #ddd',
                  borderRadius: '4px',
                  cursor: 'pointer'
                }}
              >
                Clear All
              </button>
            </div>

            <div style={{ 
              maxHeight: '400px', 
              overflow: 'auto', 
              border: '1px solid #ddd', 
              borderRadius: '4px',
              padding: '10px' 
            }}>
              {availableWhales.length === 0 ? (
                <p style={{ textAlign: 'center', color: '#666', fontStyle: 'italic' }}>
                  No whales available for export. Upload and analyze some images first!
                </p>
              ) : (
                availableWhales.map(whale => (
                  <div key={whale.id} style={{ 
                    display: 'flex', 
                    alignItems: 'center', 
                    marginBottom: '10px',
                    padding: '15px',
                    backgroundColor: whale.source === 'current_session' ? '#f0f8ff' : 'white',
                    border: whale.source === 'current_session' ? '2px solid #2196F3' : '1px solid #eee',
                    borderRadius: '6px'
                  }}>
                    <input
                      type="checkbox"
                      checked={selectedWhales.has(whale.id)}
                      onChange={(e) => {
                        const newSelected = new Set(selectedWhales);
                        if (e.target.checked) {
                          newSelected.add(whale.id);
                        } else {
                          newSelected.delete(whale.id);
                        }
                        setSelectedWhales(newSelected);
                      }}
                      style={{ 
                        marginRight: '15px',
                        transform: 'scale(1.2)'
                      }}
                    />
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 'bold', fontSize: '16px', marginBottom: '4px' }}>
                        🐋 {whale.whale_name} ({whale.whale_id})
                        {whale.source === 'current_session' && 
                          <span style={{ 
                            color: '#2196F3', 
                            fontSize: '12px', 
                            marginLeft: '8px',
                            backgroundColor: '#e3f2fd',
                            padding: '2px 6px',
                            borderRadius: '3px'
                          }}>
                            Current Session
                          </span>
                        }
                      </div>
                      <div style={{ fontSize: '13px', color: '#666' }}>
                        📏 {whale.measurement_count} measurements • 📷 {whale.image_count} images
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </>
        )}

        <div style={{ 
          display: 'flex', 
          gap: '10px', 
          justifyContent: 'flex-end', 
          marginTop: '25px',
          borderTop: '1px solid #eee',
          paddingTop: '20px'
        }}>
          <button
            onClick={() => setShowExportModal(false)}
            style={{
              padding: '10px 20px',
              backgroundColor: '#f5f5f5',
              border: '1px solid #ddd',
              borderRadius: '4px',
              cursor: 'pointer',
              color: '#333'
            }}
          >
            Cancel
          </button>
          <button
            onClick={exportSelectedWhales}
            disabled={selectedWhales.size === 0}
            style={{
              padding: '10px 20px',
              backgroundColor: selectedWhales.size > 0 ? '#4CAF50' : '#ccc',
              border: 'none',
              borderRadius: '4px',
              color: 'white',
              cursor: selectedWhales.size > 0 ? 'pointer' : 'not-allowed',
              fontWeight: 'bold'
            }}
          >
            📤 Export Selected ({selectedWhales.size})
          </button>
        </div>
      </div>
    </div>
  );

  if (!formData && !rulerData && !manualCurveData && !areaData && !angleData && !bodyConditionData) {
    return (
      <div className="data-section" role="region" aria-label="Measurement data">
        <h2 id="data-heading">Data</h2>
        <p>No data submitted yet.</p>
        {showExportModal && <WhaleSelectionModal />}
      </div>
    )
  }

  const format = (value) => (value !== undefined && value !== null && value !== "" ? value : "None")

  // Define styles with improved contrast
  const headingStyle = {
    color: "#222222"
  };
  
  const dataLabelStyle = {
    fontWeight: "bold",
    color: "#333333"
  };

  return (
    <div className="data-section" role="region" aria-label="Measurement data">
      <h2 id="data-heading" style={headingStyle}>Measurement Data</h2>
      <div className="data-content">
        {/* Whale Information Section */}
        {(currentWhaleId || formData?.whaleName) && (
          <div className="whale-data">
            <h3 style={headingStyle}><span aria-hidden="true">🐋</span> Whale Information</h3>
            {currentWhaleId && (
              <p><strong style={dataLabelStyle}>Current Whale ID:</strong> {currentWhaleId}</p>
            )}
            {formData?.whaleName && (
              <p><strong style={dataLabelStyle}>Whale Name:</strong> {formData.whaleName}</p>
            )}
            <p><strong style={dataLabelStyle}>Session:</strong> All measurements will be saved under this whale</p>
          </div>
        )}

        {formData && (
          <div className="form-data">
            <h3 style={headingStyle}>Form Data</h3>
            <p><strong style={dataLabelStyle}>Focal Length:</strong> {format(formData.focalLength)}</p>
            <p><strong style={dataLabelStyle}>Altitude:</strong> {format(formData.altitude)}</p>
            <p><strong style={dataLabelStyle}>Altitude Offset:</strong> {format(formData.altitudeOffset)}</p>
            <p><strong style={dataLabelStyle}>Image Width:</strong> {format(formData.imageWidth)}</p>
            <p><strong style={dataLabelStyle}>Image Height:</strong> {format(formData.imageHeight)}</p>
            <p><strong style={dataLabelStyle}>Field of View:</strong> {format(formData.fov)}</p>
            <p><strong style={dataLabelStyle}>Sensor Width:</strong> {format(formData.sensorWidth)}</p>
            <p><strong style={dataLabelStyle}>Width Segments:</strong> {format(formData.widthSegments)}</p>
            <p><strong style={dataLabelStyle}>Crosshair Size:</strong> {format(formData.crosshairSize)}</p>
            <p><strong style={dataLabelStyle}>Crosshair Opacity:</strong> {format(formData.crosshairOpacity)}</p>
            <p><strong style={dataLabelStyle}>Segment Color:</strong> {format(formData.segmentColor)}</p>
            <p><strong style={dataLabelStyle}>Pixel Dimension:</strong> {format(pixelDimension)}</p>
          </div>
        )}

        {rulerData && (
          <div className="measurement-data">
            <h3 style={headingStyle}><span aria-hidden="true">📏</span> Ruler Measurements</h3>
            <p>
              <strong style={dataLabelStyle}>Type:</strong> {rulerData.type}
            </p>
            <p>
              <strong style={dataLabelStyle}>Curve Length:</strong> {rulerData.curveLength.toFixed(2)} m
            </p>
            <p>
              <strong style={dataLabelStyle}>Segments:</strong> {rulerData.segments}
            </p>

            {rulerData.widthSegments && rulerData.widthSegments.length > 0 && (
              <>
                <h4 style={headingStyle}>Width Segment Lengths</h4>
                <ul>
                  {rulerData.widthSegments.map((seg, idx) => (
                    <li key={idx}>
                      <span style={dataLabelStyle}>Segment {seg.index}:</span> {seg.length} m
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        )}

        {manualCurveData && (
          <div className="measurement-data">
            <h3 style={headingStyle}><span aria-hidden="true">✏️</span> Manual Curve</h3>
            <p>
              <strong style={dataLabelStyle}>Curve Length:</strong> {manualCurveData.curveLength.toFixed(2)} m
            </p>
            <p>
              <strong style={dataLabelStyle}>Points:</strong> {manualCurveData.curvePoints.length}
            </p>
          </div>
        )}

        {areaData && (
          <div className="measurement-data">
            <h3 style={headingStyle}><span aria-hidden="true">🔲</span> Area Measurement</h3>
            <p>
              <strong style={dataLabelStyle}>Area:</strong> {areaData.area.toFixed(2)} m²
            </p>
            <p>
              <strong style={dataLabelStyle}>Points:</strong> {areaData.polygonPoints.length}
            </p>
          </div>
        )}
        
        {angleData && (
          <div className="measurement-data">
            <h3 style={headingStyle}><span aria-hidden="true">📐</span> Angle Measurement</h3>
            <p>
              <strong style={dataLabelStyle}>Angle:</strong> {angleData.angle.toFixed(2)}°
            </p>
            <p>
              <strong style={dataLabelStyle}>Points:</strong> {angleData.anglePoints.length}
            </p>
          </div>
        )}
        
        {bodyConditionData && (
          <div className="measurement-data">
            <h3 style={headingStyle}><span aria-hidden="true">🐋</span> Body Condition Results</h3>
            {(bodyConditionData.whaleId || currentWhaleId) && (
              <p>
                <strong style={dataLabelStyle}>Whale ID:</strong> {bodyConditionData.whaleId || currentWhaleId}
              </p>
            )}
            {bodyConditionData.volume && (
              <p>
                <strong style={dataLabelStyle}>Body Volume:</strong> {bodyConditionData.volume.toFixed(2)} m³
              </p>
            )}
            {bodyConditionData.areaIndex && (
              <p>
                <strong style={dataLabelStyle}>Body Area Index:</strong> {bodyConditionData.areaIndex.toFixed(2)}
              </p>
            )}
            {bodyConditionData.surfaceArea && (
              <p>
                <strong style={dataLabelStyle}>Surface Area:</strong> {bodyConditionData.surfaceArea.toFixed(2)} m²
              </p>
            )}
            {bodyConditionData.fullResults && Object.entries(bodyConditionData.fullResults)
              .filter(([key, value]) => 
                !['Image', 'Image_ID'].includes(key) && 
                value !== null && 
                !isNaN(value) &&
                !key.startsWith('Length_w') &&
                !key.startsWith('Width_')
              )
              .map(([key, value]) => (
                <p key={key}>
                  <strong style={dataLabelStyle}>{key}:</strong> {typeof value === 'number' ? value.toFixed(2) : value}
                </p>
              ))
            }
          </div>
        )}
      </div>
      
      {/* Export Modal */}
      {showExportModal && <WhaleSelectionModal />}
    </div>
  )
}
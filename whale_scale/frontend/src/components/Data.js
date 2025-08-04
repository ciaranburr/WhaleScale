// File: data.js
// Authors: Alan Qiao, August Hao, Ciaran Burr
// Purpose: This React component displays all collected whale measurement data, including form inputs, curve lengths, area and angle metrics, and calculated body condition indices.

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

  // fetch available whales for selection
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

    // if logged in, fetch from database
    setIsLoadingWhales(true);
    try {
      const response = await fetch("/api/collatrix/get_user_images/", {
        method: "GET",
        credentials: 'include',
      });
      
      if (response.ok) {
        const data = await response.json();
        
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

  // function to fetch measurements for a specific whale
  const fetchWhaleMeasurements = async (whaleId) => {
    if (whaleId === 'current' || whaleId === currentWhaleId) {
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
        pixel_dimension: pixelDimension,
        images: [{
          original_filename: imageFile?.name || 'Current Session',
          filename: imageFile?.name || 'Current Session',
          upload_date: new Date().toISOString(),
          id: 'current_session'
        }]
      };
    }

    // fetch from database for logged-in users
    try {
      const response = await fetch("/api/collatrix/get_user_images/", {
        credentials: 'include',
      });
      
      if (response.ok) {
        const data = await response.json();
        const whaleImages = data.images.filter(img => img.whale_id === whaleId);
        
        // fetch measurements for each image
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

        const extractedFormData = {};
        
        const firstImage = whaleImages[0] || {};
        extractedFormData.focalLength = firstImage.focal_length_mm;
        extractedFormData.altitude = firstImage.gps_altitude_m;
        extractedFormData.imageWidth = firstImage.image_width;
        extractedFormData.imageHeight = firstImage.image_height;
        extractedFormData.fov = firstImage.field_of_view_deg; 
        
        let bestMetadata = null;
        let bestMetadataScore = 0;
        
        for (const measurement of allMeasurements) {
          let metadata = measurement.metadata || measurement.measurement_metadata || {};
          
          if (typeof metadata === 'string') {
            try {
              metadata = JSON.parse(metadata);
            } catch (e) {
              metadata = {};
            }
          }
          
          const metadataScore = Object.keys(metadata).length;
          if (metadataScore > bestMetadataScore) {
            bestMetadata = metadata;
            bestMetadataScore = metadataScore;
          }
        }
        
        if (bestMetadata) {
          extractedFormData.focalLength = extractedFormData.focalLength || bestMetadata.focal_length || bestMetadata.focalLength;
          extractedFormData.altitude = extractedFormData.altitude || bestMetadata.altitude || bestMetadata.gps_altitude_m;
          extractedFormData.altitudeOffset = bestMetadata.altitude_offset || bestMetadata.altitudeOffset;
          extractedFormData.imageWidth = extractedFormData.imageWidth || bestMetadata.image_width || bestMetadata.imageWidth;
          extractedFormData.imageHeight = extractedFormData.imageHeight || bestMetadata.image_height || bestMetadata.imageHeight;
          
          extractedFormData.fov = extractedFormData.fov || bestMetadata.field_of_view || bestMetadata.field_of_view_deg || bestMetadata.fov;
          
          extractedFormData.sensorWidth = bestMetadata.sensor_width || bestMetadata.sensorWidth;
          extractedFormData.altitudeOffset = bestMetadata.altitude_offset || bestMetadata.altitudeOffset;
        }
        
        // Calculate pixel_dimension if we have the required data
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

        return {
          whale_id: whaleId,
          whale_name: whaleImages[0]?.whale_name || whaleId,
          measurements: allMeasurements,
          images: whaleImages,
          form_data: extractedFormData, 
          pixel_dimension: pixelDimension 
        };
      }
    } catch (error) {
      console.error(`Error fetching measurements for whale ${whaleId}:`, error);
    }
    
    return null;
  };

  // helper function to escape CSV fields
  const escapeCSVField = (field) => {
    if (field === null || field === undefined) return '';
    const str = String(field);
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  // enhanced export function with horizontal format
  const exportSelectedWhales = useCallback(async () => {
    if (selectedWhales.size === 0) {
      alert("Please select at least one whale to export");
      return;
    }

    try {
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

      const csvRows = [];
      
      // Enhanced headers with filename information
      const headers = [
        'Whale_ID',
        'Whale_Name',
        'Original_Filename',   
        'Image_Upload_Date',         
        'Image_Count',
        'Total_Measurements',
        'Focal_Length_mm',
        'Altitude_m',
        'Altitude_Offset_m',
        'Image_Width_px',
        'Image_Height_px',
        'Field_of_View_deg',
        'Sensor_Width_mm',
        'Width_Segments',
        'Pixel_Dimension_m_per_px',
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
        const nameA = (a.whale_name || '').toLowerCase();
        const nameB = (b.whale_name || '').toLowerCase();
        
        if (nameA !== nameB) {
          return nameA.localeCompare(nameB);
        }
        
        const idA = (a.whale_id || '').toLowerCase();
        const idB = (b.whale_id || '').toLowerCase();
        return idA.localeCompare(idB);
      });

      for (const whale of whaleDataArray) {
        const row = [];
        
        row.push(escapeCSVField(whale.whale_id));
        row.push(escapeCSVField(whale.whale_name));
        
        // try to get filename from multiple sources
        let originalFilename = 'Unknown';
        let uploadDate = '';
        
        if (whale.images && whale.images.length > 0) {
          const firstImage = whale.images[0];
          originalFilename = firstImage.original_filename || firstImage.filename || `Image_${firstImage.id}`;
          uploadDate = firstImage.upload_date || '';
        } else if (Array.isArray(whale.measurements) && whale.measurements.length > 0) {
          // try to get filename from measurement metadata
          for (const measurement of whale.measurements) {
            const metadata = measurement.metadata || measurement.measurement_metadata || {};
            const parsedMetadata = typeof metadata === 'string' ? JSON.parse(metadata) : metadata;
            
            if (parsedMetadata.original_filename) {
              originalFilename = parsedMetadata.original_filename;
              break;
            } else if (parsedMetadata.image_filename) {
              originalFilename = parsedMetadata.image_filename;
              break;
            } else if (parsedMetadata.uploaded_filename) {
              originalFilename = parsedMetadata.uploaded_filename;
              break;
            }
          }
        }
        
        row.push(escapeCSVField(originalFilename));
        row.push(escapeCSVField(uploadDate));
        row.push(whale.images?.length || 1);
        
        // Count total measurements
        let totalMeasurements = 0;
        if (whale.measurements) {
          if (Array.isArray(whale.measurements)) {
            totalMeasurements = whale.measurements.length;
          } else {
            let sessionCount = 0;
            if (whale.measurements.ruler) {
              sessionCount += 1;
              sessionCount += whale.measurements.ruler.widthSegments?.length || 0;
            }
            if (whale.measurements.manual_curve) sessionCount += 1;
            if (whale.measurements.area) sessionCount += 1;
            if (whale.measurements.angle) sessionCount += 1;
            if (whale.measurements.body_condition) sessionCount += 1;
            totalMeasurements = sessionCount;
          }
        }
        row.push(totalMeasurements);

        const formData = whale.form_data || {};
        const firstImage = whale.images?.[0] || {};

        row.push(formData.focalLength || firstImage.focal_length_mm || '');
        row.push(formData.altitude || firstImage.gps_altitude_m || '');
        row.push(formData.altitudeOffset || ''); 
        row.push(formData.imageWidth || firstImage.image_width || '');
        row.push(formData.imageHeight || firstImage.image_height || '');
        row.push(formData.fov || firstImage.field_of_view_deg || '');
        row.push(formData.sensorWidth || ''); 

        let rulerData = null;
        let curveData = null;
        let areaData = null;
        let angleData = null;
        let bodyConditionData = null;

        if (Array.isArray(whale.measurements)) {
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
          } 
        } else {
          rulerData = whale.measurements?.ruler;
          curveData = whale.measurements?.manual_curve;
          areaData = whale.measurements?.area;
          angleData = whale.measurements?.angle;
          bodyConditionData = whale.measurements?.body_condition;
        }

        row.push(rulerData?.widthSegments?.length || '');
        row.push(whale.pixel_dimension || '');
        row.push(rulerData?.curveLength?.toFixed(4) || '');
        row.push(rulerData?.widthSegments?.length || '');
        row.push(curveData?.curveLength?.toFixed(4) || '');
        row.push(curveData?.curvePoints?.length || '');
        row.push(areaData?.area?.toFixed(4) || '');
        row.push(areaData?.polygonPoints?.length || '');
        row.push(angleData?.angle?.toFixed(2) || '');
        row.push(angleData?.anglePoints?.length || '');
        row.push(bodyConditionData?.volume?.toFixed(4) || '');
        row.push(bodyConditionData?.areaIndex?.toFixed(4) || '');
        row.push(bodyConditionData?.surfaceArea?.toFixed(4) || '');

        for (let i = 1; i <= maxWidthSegments; i++) {
          const segment = rulerData?.widthSegments?.[i-1];
          row.push(segment?.length || '');
          row.push(segment?.index || '');
        }

        csvRows.push(row.join(','));
      }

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

    } catch (err) {
      console.error("Error during export:", err);
      alert(`Export failed: ${err.message}`);
    }
  }, [selectedWhales, currentWhaleId, formData, rulerData, manualCurveData, areaData, angleData, bodyConditionData, pixelDimension]);

  // original export function for backward compatibility and non-logged-in users
  const exportDataToCSV = useCallback(() => {
    if (!user) {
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
      
      setTimeout(() => {
        exportSelectedWhales();
      }, 100);
    } else {
      // for logged-in users, show selection modal
      setShowExportModal(true);
      fetchAvailableWhales();
    }
  }, [user, exportSelectedWhales, formData, rulerData, manualCurveData, areaData, angleData, bodyConditionData, currentWhaleId]);

  React.useEffect(() => {
    window.exportDataToCSV = exportDataToCSV;
    
    return () => {
      delete window.exportDataToCSV;
    };
  }, [exportDataToCSV]);

  // whale selection modal component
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
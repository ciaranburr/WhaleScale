// XcertaintyTab.js - FIXED: Backend parameter compatibility & using YOUR real measurements

import React, { useState, useEffect } from 'react';
import './XcertaintyTab.css';
import XcertaintyResultsDisplay from './XcertaintyResultsDisplay';

const XcertaintyTab = ({ currentWhaleId, formData, currentImageId }) => {
  const [analysisType, setAnalysisType] = useState('independent_length');
  const [parameters, setParameters] = useState({
    niter: 1000,
    thin: 1,
    summary_burn: 0.5
  });
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [existingAnalyses, setExistingAnalyses] = useState([]);
  const [showSamples, setShowSamples] = useState(false);
  
  // State for measurement selection
  const [savedImages, setSavedImages] = useState([]);
  const [whaleGroups, setWhaleGroups] = useState({});
  const [selectedWhaleId, setSelectedWhaleId] = useState(null);
  const [selectedMeasurements, setSelectedMeasurements] = useState([]);
  const [availableMeasurements, setAvailableMeasurements] = useState([]);
  const [showMeasurementSelector, setShowMeasurementSelector] = useState(false);
  const [loadingMeasurements, setLoadingMeasurements] = useState(false);
  const [allMeasurements, setAllMeasurements] = useState([]);
  const [selectionMode, setSelectionMode] = useState('single_whale');

  // Analysis type descriptions
  const analysisTypeInfo = {
    independent_length: {
      title: "Independent Length",
      description: "Treats each measurement as completely independent. Uses YOUR stored whale measurements.",
      dataNeeds: "• Your whale measurements\n• Camera parameters\n• No special requirements",
      status: "✅ WORKING",
      statusColor: "#4CAF50",
      example: "Analyzes your stored whale measurements with uncertainty quantification."
    },
    nondecreasing_length: {
      title: "Non-decreasing Length", 
      description: "Ensures measurements never decrease over time. Perfect for growth studies.",
      dataNeeds: "• Multiple measurements of SAME whale\n• Measurements from different dates/times",
      status: "🟡 READY TO IMPLEMENT",
      statusColor: "#FF9800",
      example: "Same whale measured over time - each measurement ≥ previous."
    },
    growth_curve: {
      title: "Growth Curve",
      description: "Fits biological growth models across population.",
      dataNeeds: "• Multiple whales at different life stages\n• Age information for each whale",
      status: "🔴 NEEDS MORE DATA",
      statusColor: "#F44336", 
      example: "Model how fast your whale population grows."
    },
    calibration: {
      title: "Calibration",
      description: "Uses known reference objects to improve measurement accuracy.",
      dataNeeds: "• Some measurements with known true lengths\n• Reference objects",
      status: "🟡 READY TO TEST",
      statusColor: "#FF9800",
      example: "Use known objects to calibrate whale measurements."
    }
  };

  useEffect(() => {
    fetchExistingAnalyses();
    fetchSavedImages();
  }, []);

  useEffect(() => {
    if (currentWhaleId && !selectedWhaleId) {
      setSelectedWhaleId(currentWhaleId);
      setTimeout(() => {
        loadMeasurementsForWhale(currentWhaleId);
      }, 100);
    }
  }, [currentWhaleId]);

  const fetchSavedImages = async () => {
    try {
      const response = await fetch("/api/collatrix/get_user_images/", {
        method: "GET",
        credentials: 'include',
      });
      
      if (response.ok) {
        const data = await response.json();
        setSavedImages(data.images || []);
        groupImagesByWhale(data.images || []);
        await loadAllMeasurements(data.images || []);
      }
    } catch (err) {
      console.error('Error fetching saved images:', err);
    }
  };

  const loadAllMeasurements = async (images) => {
    try {
      const allMeasurements = [];
      
      for (const image of images) {
        try {
          const measurementResponse = await fetch(`/api/collatrix/get_image_measurements/?image_id=${image.id}`, {
            method: "GET",
            credentials: 'include',
          });
          
          if (measurementResponse.ok) {
            const measurementData = await measurementResponse.json();
            const measurements = measurementData.measurements || [];
            
            const filteredMeasurements = measurements
              .filter(m => m.measurement_type !== 'width_segment' && !m.measurement_type.startsWith('TL_w'))
              .map(m => {
                const whaleInfo = extractWhaleInfo(image);
                const whaleId = `${whaleInfo.whaleName}${whaleInfo.whaleNumber}`;
                return {
                  ...m,
                  image_filename: image.filename,
                  image_id: image.id,
                  image_upload_date: image.upload_date,
                  whale_id: whaleId,
                  whale_name: whaleInfo.whaleName,
                  whale_number: whaleInfo.whaleNumber
                };
              });
            
            allMeasurements.push(...filteredMeasurements);
          }
        } catch (err) {
          console.error(`Error fetching measurements for image ${image.id}:`, err);
        }
      }
      
      allMeasurements.sort((a, b) => new Date(a.created_date) - new Date(b.created_date));
      setAllMeasurements(allMeasurements);
      
    } catch (err) {
      console.error('Error loading all measurements:', err);
    }
  };

  const extractWhaleInfo = (image) => {
    const isExactCurrentSessionImage = currentImageId && (image.id === currentImageId);

    if (isExactCurrentSessionImage && currentWhaleId && formData?.whaleName) {
      const baseWhaleName = formData.whaleName.trim();
      let whaleNumber = "1";
      if (currentWhaleId) {
        const match = currentWhaleId.match(new RegExp(`^${baseWhaleName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(\\d+)$`));
        if (match && match[1]) {
          whaleNumber = match[1];
        }
      }
      
      return {
        whaleName: baseWhaleName,
        whaleNumber: whaleNumber,
        source: 'current_session',
        isCurrent: true
      };
    }

    if (image.whale_name && image.whale_name.trim() !== "") {
      let whaleNumber = "1";
      if (image.whale_id) {
        const match = image.whale_id.match(new RegExp(`^${image.whale_name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(\\d+)$`));
        if (match && match[1]) {
          whaleNumber = match[1];
        }
      }
      
      return {
        whaleName: image.whale_name.trim(),
        whaleNumber: whaleNumber,
        source: 'database',
        isCurrent: false
      };
    }

    if (image.whale_id && image.whale_id.trim() !== "") {
      const match = image.whale_id.match(/^([A-Za-z_]+)(\d+)$/);
      if (match) {
        return {
          whaleName: match[1],
          whaleNumber: match[2],
          source: 'database',
          isCurrent: false
        };
      }
      
      return {
        whaleName: image.whale_id,
        whaleNumber: "1",
        source: 'database',
        isCurrent: false
      };
    }

    const filename = image.filename || image.original_filename;
    if (!filename) {
      return { whaleName: "Unknown", whaleNumber: "1", source: 'fallback', isCurrent: false };
    }

    const nameWithoutExt = filename.replace(/\.[^/.]+$/, "");
    
    const patterns = [
      /^([A-Za-z_]+)(\d+)$/,
      /^([A-Za-z_\s]+?)[\s_-]*(\d+)$/,
    ];

    for (const pattern of patterns) {
      const match = nameWithoutExt.match(pattern);
      if (match) {
        return {
          whaleName: match[1].trim().replace(/[_\s]+$/, ''),
          whaleNumber: match[2],
          source: 'filename',
          isCurrent: false
        };
      }
    }

    return {
      whaleName: nameWithoutExt,
      whaleNumber: "1",
      source: 'filename',
      isCurrent: false
    };
  };

  const groupImagesByWhale = (images) => {
    const groups = {};
    
    if (!Array.isArray(images)) return;
    
    images.forEach(image => {
      const whaleInfo = extractWhaleInfo(image);
      const whaleId = `${whaleInfo.whaleName}${whaleInfo.whaleNumber}`;
      
      if (!groups[whaleId]) {
        groups[whaleId] = {
          whale_name: whaleInfo.whaleName,
          whale_id: whaleId,
          display_name: whaleId,
          images: [],
          total_measurements: 0
        };
      }
      
      groups[whaleId].images.push(image);
      groups[whaleId].total_measurements += image.measurement_count || 0;
    });
    
    setWhaleGroups(groups);
  };

  const loadMeasurementsForWhale = async (whaleId) => {
    if (!whaleId) return;
    
    setLoadingMeasurements(true);
    setAvailableMeasurements([]);
    setError('');
    
    try {
      const response = await fetch("/api/collatrix/get_user_images/", {
        method: "GET",
        credentials: 'include',
      });
      
      if (!response.ok) {
        throw new Error(`Failed to fetch images: ${response.status}`);
      }
      
      const data = await response.json();
      const imagesToUse = data.images || [];
      
      const whaleImages = imagesToUse.filter(img => {
        const imgWhaleInfo = extractWhaleInfo(img);
        const imgWhaleId = `${imgWhaleInfo.whaleName}${imgWhaleInfo.whaleNumber}`;
        return imgWhaleId === whaleId;
      });
      
      if (whaleImages.length === 0) {
        console.log(`No images found for whale ${whaleId}`);
        setAvailableMeasurements([]);
        setSelectedMeasurements([]);
        return;
      }
      
      const allMeasurements = [];
      for (const image of whaleImages) {
        try {
          const measurementResponse = await fetch(`/api/collatrix/get_image_measurements/?image_id=${image.id}`, {
            method: "GET",
            credentials: 'include',
          });
          
          if (measurementResponse.ok) {
            const measurementData = await measurementResponse.json();
            const measurements = measurementData.measurements || [];
            
            const filteredMeasurements = measurements
              .filter(m => m.measurement_type !== 'width_segment' && !m.measurement_type.startsWith('TL_w'))
              .map(m => ({
                ...m,
                image_filename: image.filename,
                image_id: image.id,
                image_upload_date: image.upload_date
              }));
            
            allMeasurements.push(...filteredMeasurements);
          }
        } catch (err) {
          console.error(`Error fetching measurements for image ${image.id}:`, err);
        }
      }
      
      console.log(`Found ${allMeasurements.length} measurements for whale ${whaleId} (${whaleImages.length} images)`);
      
      allMeasurements.sort((a, b) => new Date(a.created_date) - new Date(b.created_date));
      
      setAvailableMeasurements(allMeasurements);
      setSelectedMeasurements(allMeasurements.map(m => m.id));
      
    } catch (err) {
      console.error('Error loading measurements for whale:', err);
      setError('Failed to load measurements for selected whale: ' + err.message);
    } finally {
      setLoadingMeasurements(false);
    }
  };

  const fetchExistingAnalyses = async () => {
    try {
      const response = await fetch('/api/xcertainty/list/', {
        credentials: 'include'
      });
      
      if (response.ok) {
        const data = await response.json();
        setExistingAnalyses(data.analyses);
      }
    } catch (err) {
      console.error('Error fetching analyses:', err);
    }
  };

  const prepareObservationData = () => {
    if (selectedMeasurements.length === 0) {
      throw new Error('No measurements selected');
    }

    let selectedMeasurementData;
    if (selectionMode === 'multi_whale') {
      selectedMeasurementData = allMeasurements.filter(m => 
        selectedMeasurements.includes(m.id)
      );
    } else {
      selectedMeasurementData = availableMeasurements.filter(m => 
        selectedMeasurements.includes(m.id)
      );
    }

    if (selectedMeasurementData.length === 0) {
      throw new Error('No valid measurements found');
    }

    console.log('🐋 PREPARING YOUR ACTUAL WHALE MEASUREMENTS:');
    console.log(`📊 Processing ${selectedMeasurementData.length} real measurements`);

    const observations = [];
    
    selectedMeasurementData.forEach((measurement, index) => {
      const timepoint = index + 1;
      
      let measurementValue = measurement.scaled_dimension;
      if (!measurementValue || measurementValue <= 0) {
        console.warn(`Invalid measurement value for measurement ${measurement.id}: ${measurementValue}`);
        return;
      }

      console.log(`🔍 Processing measurement ${measurement.id}:`, {
        scaled_dimension: measurementValue,
        type: measurement.measurement_type,
        whale: measurement.whale_id || selectedWhaleId
      });

      const metadata = measurement.metadata || measurement.measurement_metadata || {};
      const parsedMetadata = typeof metadata === 'string' ? JSON.parse(metadata) : metadata;
      
      const focalLength = Number(parsedMetadata.focal_length || 19.35);
      const imageWidth = Number(parsedMetadata.image_width || 8064);
      const altitude = Number(parsedMetadata.altitude || 41.1);
      const pixelDimension = Number(parsedMetadata.pixel_dimension || 0.0026211757797421596);
      
      // 🎯 CRITICAL: Convert meters back to pixel count for Xcertainty
      const pixelCount = measurementValue / pixelDimension;
      
      console.log(`✅ Converting ${measurementValue}m to ${pixelCount} pixels using dimension ${pixelDimension}`);

      let measurementType = 'TL';
      if (measurement.measurement_type === 'ruler_complete' || 
          measurement.measurement_type === 'ruler' || 
          measurement.measurement_type === 'TL') {
        measurementType = 'TL';
      } else if (measurement.measurement_type === 'curve_length') {
        measurementType = 'CurveLength';
      }
      
      const subjectId = measurement.whale_id || selectedWhaleId;
      
      const observation = {
        Subject: String(subjectId),
        Timepoint: Number(timepoint),
        Image: String(measurement.image_filename),
        [measurementType]: Number(pixelCount),
        FocalLength: Number(focalLength),
        ImageWidth: Number(imageWidth),
        SensorWidth: Number(13.2),
        UAS: String('DJI'),
        Barometer: Number(altitude),
        Laser: null
      };
      
      console.log(`📏 Created observation for ${subjectId}:`, observation);
      
      observations.push(observation);
    });

    if (observations.length === 0) {
      throw new Error('No valid observations could be created from selected measurements');
    }

    console.log(`🎉 SUCCESS: Created ${observations.length} observations from YOUR whale measurements!`);
    
    return observations;
  };

  const runAnalysis = async () => {
    if (selectedMeasurements.length === 0) {
      setError('Please select at least one measurement');
      return;
    }

    setLoading(true);
    setError('');

    try {
      console.log('🚀 STARTING XCERTAINTY ANALYSIS WITH YOUR REAL DATA...');
      
      const observations = prepareObservationData();
      
      // 🔧 CRITICAL FIX: Extract pixel dimension from the first measurement
      let firstMeasurement;
      if (selectionMode === 'multi_whale') {
        firstMeasurement = allMeasurements.find(m => selectedMeasurements.includes(m.id));
      } else {
        firstMeasurement = availableMeasurements.find(m => selectedMeasurements.includes(m.id));
      }
      
      const firstMetadata = firstMeasurement?.metadata || firstMeasurement?.measurement_metadata || {};
      const parsedFirstMetadata = typeof firstMetadata === 'string' ? JSON.parse(firstMetadata) : firstMetadata;
      const pixelDimension = parsedFirstMetadata.pixel_dimension || 0.0026211757797421596;
      
      console.log('📐 Using pixel dimension:', pixelDimension);

      // STEP 1: Parse observations
      const parsePayload = {
        observations: observations,
        subject_col: 'Subject',
        meas_col: ['TL'],
        image_col: 'Image',
        barometer_col: 'Barometer',
        laser_col: 'Laser',
        flen_col: 'FocalLength',
        iwidth_col: 'ImageWidth',
        swidth_col: 'SensorWidth',
        uas_col: 'UAS',
        timepoint_col: 'Timepoint'
      };

      console.log('📤 Sending parse request with YOUR data:', parsePayload);

      const parseResponse = await fetch('/api/xcertainty/parse_observations/', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRFToken': getCookie('csrftoken') || '',
        },
        credentials: 'include',
        body: JSON.stringify(parsePayload)
      });

      if (!parseResponse.ok) {
        const parseError = await parseResponse.json();
        throw new Error(`Parse error: ${parseError.error || 'Failed to parse observations'}`);
      }

      const responseText = await parseResponse.text();
      const cleanedResponseText = responseText.replace(/:\s*NaN/g, ': null');
      
      let parsedData;
      try {
        parsedData = JSON.parse(cleanedResponseText);
        console.log('✅ Parse successful:', parsedData);
      } catch (jsonError) {
        console.error('JSON parse error:', jsonError);
        throw new Error('Invalid JSON response from server');
      }

      // STEP 2: Set up priors
      const priors = {
        altimeter_bias: {
          'Barometer': { mean: 0.0, sd: 1.0 },
          'Laser': { mean: 0.0, sd: 1.0 }
        },
        altimeter_scaling: {
          'Barometer': { mean: 1.0, sd: 0.1 },
          'Laser': { mean: 1.0, sd: 0.1 }
        },
        altimeter_variance: {
          'Barometer': { shape: 2.0, rate: 1.0 },
          'Laser': { shape: 2.0, rate: 1.0 }
        },
        image_altitude: [10.0, 100.0],
        pixel_variance: [2.0, 1.0],
        object_lengths: observations.map(() => [1907, 9536])
      };

      // 🔧 CRITICAL FIX: Use 'data' parameter instead of 'parsed_data'
      const analysisPayload = {
        data: parsedData,  // ✅ FIXED: Backend expects 'data' not 'parsed_data'
        priors: priors,
        pixel_dimension: pixelDimension, 
        include_samples: showSamples,
        ...parameters
      };

      if (analysisType === 'growth_curve') {
        const uniqueSubjects = [...new Set(observations.map(obs => obs.Subject))];
        analysisPayload.subject_info = uniqueSubjects.map(subject => ({
          Subject: subject,
          Year: new Date().getFullYear(),
          Group: 'default',
          ObservedAge: 1,
          AgeType: 'estimated'
        }));
      }

      console.log('📤 Sending analysis request:', analysisPayload);

      const analysisResponse = await fetch(`/api/xcertainty/${analysisType}/`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRFToken': getCookie('csrftoken') || '',
        },
        credentials: 'include',
        body: JSON.stringify(analysisPayload)
      });

      if (analysisResponse.ok) {
        const analysisResponseText = await analysisResponse.text();
        const cleanedAnalysisText = analysisResponseText.replace(/:\s*NaN/g, ': null');
        
        let result;
        try {
          result = JSON.parse(cleanedAnalysisText);
          console.log('🎉 Analysis completed successfully with YOUR whale data:', result);
        } catch (jsonError) {
          console.error('Analysis JSON parse error:', jsonError);
          throw new Error('Invalid JSON response from analysis endpoint');
        }
        
        setResults(result);
        fetchExistingAnalyses();
        setError(''); 
      } else {
        const errorResponseText = await analysisResponse.text();
        console.error('Analysis failed:', analysisResponse.status, errorResponseText);
        
        let errorData;
        try {
          errorData = JSON.parse(errorResponseText);
        } catch (jsonError) {
          throw new Error(`Analysis failed with status ${analysisResponse.status}: ${errorResponseText}`);
        }
        
        throw new Error(errorData.error || `Analysis failed with status ${analysisResponse.status}`);
      }
    } catch (err) {
      console.error('❌ Analysis error:', err);
      setError('Failed to run analysis: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const getCookie = (name) => {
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
  };

  const getMeasurementTypeDisplay = (measurement) => {
    switch (measurement.measurement_type) {
      case 'ruler_complete':
        const metadata = typeof measurement.metadata === 'string' 
          ? JSON.parse(measurement.metadata) 
          : measurement.metadata || {};
        const segmentCount = metadata.segment_count || 0;
        return {
          icon: '📏',
          label: `Ruler (${segmentCount} segments)`,
          unit: 'meters'
        };
      case 'ruler':
        return { icon: '📏', label: 'Total Length', unit: 'meters' };
      case 'curve_length':
        return { icon: '✏️', label: 'Manual Curve', unit: 'meters' };
      case 'area':
        return { icon: '🔲', label: 'Area', unit: 'm²' };
      case 'angle':
        return { icon: '📐', label: 'Angle', unit: 'degrees' };
      default:
        return { icon: '📏', label: measurement.measurement_type, unit: 'meters' };
    }
  };

  const currentAnalysisInfo = analysisTypeInfo[analysisType];

  function downloadResults(results) {
    const dataStr = JSON.stringify(results, null, 2);
    const dataBlob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(dataBlob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `xcertainty_${selectedWhaleId}_${analysisType}_${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="xcertainty-tab">
      <h2>🔬 Xcertainty - Analyzing YOUR Real Whale Measurements</h2>
      
      <div className="xcertainty-content">
        {/* Current selection display */}
        <div className="measurement-selection-section">
          <h3>🐋 Your Whale Data Selection</h3>
          
          <div className="current-selection">
            <p><strong>Selection Mode:</strong> 
              <select 
                value={selectionMode} 
                onChange={(e) => {
                  setSelectionMode(e.target.value);
                  setSelectedMeasurements([]);
                  setSelectedWhaleId(null);
                }}
                style={{ marginLeft: '10px', padding: '4px 8px' }}
              >
                <option value="single_whale">Single Whale</option>
                <option value="multi_whale">Multiple Whales (Growth Curve)</option>
              </select>
            </p>
            
            {selectionMode === 'single_whale' ? (
              <>
                <p><strong>Selected Whale:</strong> {selectedWhaleId || 'None'}</p>
                <p><strong>Selected Measurements:</strong> {selectedMeasurements.length}</p>
              </>
            ) : (
              <>
                <p><strong>Selected Measurements:</strong> {selectedMeasurements.length} across multiple whales</p>
                {selectedMeasurements.length > 0 && (
                  <div style={{ fontSize: '12px', color: '#666', marginTop: '5px' }}>
                    Whales: {[...new Set(
                      allMeasurements
                        .filter(m => selectedMeasurements.includes(m.id))
                        .map(m => m.whale_id)
                    )].join(', ')}
                  </div>
                )}
              </>
            )}
            
            <button
              onClick={() => setShowMeasurementSelector(true)}
              className="select-measurements-btn"
            >
              📊 Select Your Whale Measurements to Analyze
            </button>
          </div>
        </div>

        {/* Analysis Configuration */}
        <div className="analysis-config">
          <h3>Analysis Configuration</h3>
          
          <div className="analysis-type-selection">
            <label>
              <strong>Analysis Type:</strong>
              <select 
                value={analysisType} 
                onChange={(e) => setAnalysisType(e.target.value)}
                disabled={loading}
              >
                <option value="independent_length">Independent Length (Recommended)</option>
                <option value="nondecreasing_length">Non-decreasing Length</option>
                <option value="growth_curve">Growth Curve</option>
                <option value="calibration">Calibration</option>
              </select>
            </label>
          </div>

          {/* Analysis Type Information Card */}
          <div className="analysis-info-card" style={{
            border: '2px solid #e0e0e0',
            borderRadius: '8px',
            padding: '16px',
            margin: '16px 0',
            backgroundColor: '#f9f9f9'
          }}>
            <div style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: '12px'
            }}>
              <h4 style={{ margin: 0, color: '#333' }}>
                {currentAnalysisInfo.title}
              </h4>
              <span style={{
                background: currentAnalysisInfo.statusColor,
                color: 'white',
                padding: '4px 8px',
                borderRadius: '4px',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {currentAnalysisInfo.status}
              </span>
            </div>
            
            <p style={{ margin: '8px 0', color: '#666', fontSize: '14px' }}>
              {currentAnalysisInfo.description}
            </p>
            
            <div style={{ marginBottom: '12px' }}>
              <strong style={{ color: '#333', fontSize: '13px' }}>Data Requirements:</strong>
              <pre style={{
                background: '#fff',
                padding: '8px',
                borderRadius: '4px',
                fontSize: '12px',
                margin: '4px 0',
                border: '1px solid #ddd',
                whiteSpace: 'pre-line'
              }}>
                {currentAnalysisInfo.dataNeeds}
              </pre>
            </div>
            
            <div>
              <strong style={{ color: '#333', fontSize: '13px' }}>Example Use Case:</strong>
              <p style={{ 
                fontSize: '12px', 
                color: '#666', 
                margin: '4px 0 0 0',
                fontStyle: 'italic'
              }}>
                {currentAnalysisInfo.example}
              </p>
            </div>
          </div>

          <div className="analysis-parameters">
            <h4>MCMC Parameters</h4>
            <div className="parameter-grid">
              <label>
                Iterations:
                <input 
                  type="number" 
                  value={parameters.niter} 
                  onChange={(e) => setParameters({...parameters, niter: parseInt(e.target.value)})}
                  disabled={loading}
                  min="100"
                  max="5000"
                />
              </label>
              
              <label>
                Thinning:
                <input 
                  type="number" 
                  value={parameters.thin} 
                  onChange={(e) => setParameters({...parameters, thin: parseInt(e.target.value)})}
                  disabled={loading}
                  min="1"
                  max="10"
                />
              </label>
              
              <label>
                Burn-in (fraction):
                <input 
                  type="number" 
                  step="0.1"
                  value={parameters.summary_burn}
                  onChange={(e) => setParameters({...parameters, summary_burn: parseFloat(e.target.value)})}
                  disabled={loading}
                  min="0.1"
                  max="0.9"
                />
              </label>
            </div>
          </div>

          <div className="sample-toggle">
            <label>
              <input 
                type="checkbox" 
                checked={showSamples}
                onChange={(e) => setShowSamples(e.target.checked)}
                disabled={loading}
              />
              Include raw sample arrays (warning: large output)
            </label>
          </div>

          <button 
            onClick={runAnalysis}
            disabled={loading || selectedMeasurements.length === 0}
            className="run-analysis-btn"
            style={{
              background: selectedMeasurements.length > 0 ? '#4CAF50' : '#cccccc',
              color: 'white',
              border: 'none',
              padding: '12px 24px',
              borderRadius: '6px',
              cursor: selectedMeasurements.length > 0 ? 'pointer' : 'not-allowed',
              fontSize: '16px',
              fontWeight: 'bold'
            }}
          >
            {loading ? '🔄 Running Analysis on Your Data...' : `▶️ Analyze ${selectedMeasurements.length} Measurements`}
          </button>

          {error && (
            <div className="error-message" role="alert" style={{
              background: '#ffebee',
              border: '1px solid #f44336',
              color: '#c62828',
              padding: '12px',
              borderRadius: '4px',
              marginTop: '10px'
            }}>
              ❌ {error}
            </div>
          )}
        </div>

        {/* Results display */}
        {results && (
          <XcertaintyResultsDisplay 
            results={results}
            analysisType={analysisType}
            selectedWhaleId={selectedWhaleId}
            selectedMeasurements={selectedMeasurements}
            onDownload={downloadResults}
          />
        )}

        {/* Measurement Selector Modal */}
        {showMeasurementSelector && (
          <div className="measurement-selector-modal" style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: 'rgba(0,0,0,0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000
          }}>
            <div className="measurement-selector-content" style={{
              background: 'white',
              borderRadius: '8px',
              padding: '20px',
              maxWidth: '80vw',
              maxHeight: '80vh',
              overflow: 'auto',
              position: 'relative'
            }}>
              <div className="measurement-selector-header">
                <h3>Select Your Whale Measurements for Analysis</h3>
                <button 
                  className="close-selector"
                  onClick={() => setShowMeasurementSelector(false)}
                  style={{
                    position: 'absolute',
                    top: '10px',
                    right: '15px',
                    background: '#f44336',
                    color: 'white',
                    border: 'none',
                    borderRadius: '50%',
                    width: '30px',
                    height: '30px',
                    cursor: 'pointer',
                    fontSize: '18px'
                  }}
                >
                  ×
                </button>
              </div>

              {selectionMode === 'single_whale' ? (
                // SINGLE WHALE MODE
                <>
                  <div className="whale-selection">
                    <h4>Select Whale:</h4>
                    <div className="whale-options" style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', marginBottom: '20px' }}>
                      {Object.keys(whaleGroups).map(whaleId => {
                        const whale = whaleGroups[whaleId];
                        return (
                          <button
                            key={whaleId}
                            className={`whale-option ${selectedWhaleId === whaleId ? 'selected' : ''}`}
                            onClick={() => {
                              setSelectedWhaleId(whaleId);
                              loadMeasurementsForWhale(whaleId);
                            }}
                            style={{
                              padding: '8px 12px',
                              border: selectedWhaleId === whaleId ? '2px solid #4CAF50' : '1px solid #ddd',
                              borderRadius: '4px',
                              background: selectedWhaleId === whaleId ? '#e8f5e8' : 'white',
                              color: selectedWhaleId === whaleId ? '#2e7d32' : '#333333',  // ← ADD THIS LINE
                              cursor: 'pointer'
                            }}
                          >
                            🐋 {whaleId} ({whale.total_measurements} measurements)
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {selectedWhaleId && (
                    <div className="measurement-selection">
                      <h4>Select Measurements for {selectedWhaleId}:</h4>
                      
                      {loadingMeasurements ? (
                        <p>Loading measurements...</p>
                      ) : (
                        <>
                          <div className="measurement-controls" style={{ marginBottom: '15px' }}>
                            <button
                              onClick={() => setSelectedMeasurements(availableMeasurements.map(m => m.id))}
                              style={{ marginRight: '10px', padding: '5px 10px', background: '#4CAF50', color: 'white', border: 'none', borderRadius: '3px' }}
                            >
                              Select All
                            </button>
                            <button
                              onClick={() => setSelectedMeasurements([])}
                              style={{ marginRight: '10px', padding: '5px 10px', background: '#f44336', color: 'white', border: 'none', borderRadius: '3px' }}
                            >
                              Deselect All
                            </button>
                            <span className="selection-count">
                              {selectedMeasurements.length} of {availableMeasurements.length} selected
                            </span>
                          </div>

                          <div className="measurements-list" style={{ maxHeight: '300px', overflowY: 'auto', border: '1px solid #ddd', borderRadius: '4px' }}>
                            {availableMeasurements.map(measurement => {
                              const typeDisplay = getMeasurementTypeDisplay(measurement);
                              const isSelected = selectedMeasurements.includes(measurement.id);
                              
                              return (
                                <div
                                  key={measurement.id}
                                  className={`measurement-item ${isSelected ? 'selected' : ''}`}
                                  onClick={() => {
                                    if (isSelected) {
                                      setSelectedMeasurements(prev => prev.filter(id => id !== measurement.id));
                                    } else {
                                      setSelectedMeasurements(prev => [...prev, measurement.id]);
                                    }
                                  }}
                                  style={{
                                    padding: '10px',
                                    borderBottom: '1px solid #eee',
                                    background: isSelected ? '#e3f2fd' : 'white',
                                    color: isSelected ? '#1565c0' : '#333333',  // ← ADD THIS LINE
                                    cursor: 'pointer',
                                    display: 'flex',
                                    alignItems: 'center'
                                  }}
                                >
                                  <input
                                    type="checkbox"
                                    checked={isSelected}
                                    onChange={() => {}}
                                    style={{ marginRight: '10px' }}
                                  />
                                  <div className="measurement-info" style={{ flex: 1 }}>
                                    <div style={{ fontWeight: 'bold', marginBottom: '4px' }}>
                                      {typeDisplay.icon} {typeDisplay.label}
                                    </div>
                                    <div style={{ fontSize: '14px', color: '#666' }}>
                                      <span style={{ marginRight: '15px' }}>
                                        📏 {measurement.scaled_dimension?.toFixed(3)} {typeDisplay.unit}
                                      </span>
                                      <span style={{ marginRight: '15px' }}>
                                        📷 {measurement.image_filename}
                                      </span>
                                      <span>
                                        📅 {new Date(measurement.created_date).toLocaleDateString()}
                                      </span>
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>

                          <div className="selector-actions" style={{ marginTop: '20px', textAlign: 'center' }}>
                            <button
                              onClick={() => setShowMeasurementSelector(false)}
                              disabled={selectedMeasurements.length === 0}
                              style={{
                                padding: '10px 20px',
                                background: selectedMeasurements.length > 0 ? '#4CAF50' : '#cccccc',
                                color: 'white',
                                border: 'none',
                                borderRadius: '5px',
                                cursor: selectedMeasurements.length > 0 ? 'pointer' : 'not-allowed',
                                fontSize: '16px'
                              }}
                            >
                              Use Selected Measurements ({selectedMeasurements.length})
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  )}
                </>
              ) : (
                // MULTI-WHALE MODE
                <div className="multi-whale-selection">
                  <h4>Select Measurements Across All Whales:</h4>
                  <p style={{ fontSize: '14px', color: '#666', marginBottom: '15px' }}>
                    📈 Perfect for growth curve analysis! Select measurements from multiple whales to see population trends.
                  </p>
                  
                  <div className="measurement-controls" style={{ marginBottom: '15px' }}>
                    <button
                      onClick={() => setSelectedMeasurements(allMeasurements.map(m => m.id))}
                      style={{ marginRight: '10px', padding: '5px 10px', background: '#4CAF50', color: 'white', border: 'none', borderRadius: '3px' }}
                    >
                      Select All ({allMeasurements.length})
                    </button>
                    <button
                      onClick={() => setSelectedMeasurements([])}
                      style={{ marginRight: '10px', padding: '5px 10px', background: '#f44336', color: 'white', border: 'none', borderRadius: '3px' }}
                    >
                      Deselect All
                    </button>
                    <span className="selection-count">
                      {selectedMeasurements.length} of {allMeasurements.length} selected
                    </span>
                  </div>

                  <div className="measurements-list" style={{ maxHeight: '400px', overflowY: 'auto', border: '1px solid #ddd', borderRadius: '4px' }}>
                    {Object.keys(whaleGroups).map(whaleId => {
                      const whaleMeasurements = allMeasurements.filter(m => m.whale_id === whaleId);
                      if (whaleMeasurements.length === 0) return null;
                      
                      return (
                        <div key={whaleId} style={{ marginBottom: '20px' }}>
                          <h5 style={{ 
                            background: '#f0f0f0', 
                            padding: '8px 12px', 
                            margin: '0 0 10px 0', 
                            borderRadius: '4px',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center'
                          }}>
                            🐋 {whaleId} 
                            <span style={{ fontSize: '12px', fontWeight: 'normal' }}>
                              {whaleMeasurements.filter(m => selectedMeasurements.includes(m.id)).length}/{whaleMeasurements.length} selected
                            </span>
                          </h5>
                          
                          {whaleMeasurements.map(measurement => {
                            const typeDisplay = getMeasurementTypeDisplay(measurement);
                            const isSelected = selectedMeasurements.includes(measurement.id);
                            
                            return (
                              <div
                                key={measurement.id}
                                className={`measurement-item ${isSelected ? 'selected' : ''}`}
                                onClick={() => {
                                  if (isSelected) {
                                    setSelectedMeasurements(prev => prev.filter(id => id !== measurement.id));
                                  } else {
                                    setSelectedMeasurements(prev => [...prev, measurement.id]);
                                  }
                                }}
                                style={{
                                  marginLeft: '20px',
                                  marginBottom: '5px',
                                  padding: '8px',
                                  border: '1px solid #eee',
                                  borderRadius: '3px',
                                  background: isSelected ? '#e3f2fd' : 'white',
                                  cursor: 'pointer',
                                  display: 'flex',
                                  alignItems: 'center'
                                }}
                              >
                                <input
                                  type="checkbox"
                                  checked={isSelected}
                                  onChange={() => {}}
                                  style={{ marginRight: '8px' }}
                                />
                                <div className="measurement-info" style={{ flex: 1, fontSize: '13px' }}>
                                  <span style={{ marginRight: '10px' }}>
                                    {typeDisplay.icon} {typeDisplay.label}
                                  </span>
                                  <span style={{ marginRight: '10px' }}>
                                    {measurement.scaled_dimension?.toFixed(3)} {typeDisplay.unit}
                                  </span>
                                  <span style={{ marginRight: '10px' }}>
                                    📷 {measurement.image_filename}
                                  </span>
                                  <span>
                                    📅 {new Date(measurement.created_date).toLocaleDateString()}
                                  </span>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      );
                    })}
                  </div>

                  <div className="selector-actions" style={{ marginTop: '20px', textAlign: 'center' }}>
                    <button
                      onClick={() => setShowMeasurementSelector(false)}
                      disabled={selectedMeasurements.length === 0}
                      style={{
                        padding: '10px 20px',
                        background: selectedMeasurements.length > 0 ? '#4CAF50' : '#cccccc',
                        color: 'white',
                        border: 'none',
                        borderRadius: '5px',
                        cursor: selectedMeasurements.length > 0 ? 'pointer' : 'not-allowed',
                        fontSize: '16px'
                      }}
                    >
                      Use Selected Measurements ({selectedMeasurements.length})
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default XcertaintyTab;
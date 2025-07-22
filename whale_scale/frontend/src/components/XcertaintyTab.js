// XcertaintyTab.js - ENHANCED with Analysis Type Descriptions and FIXED whale grouping + Multi-whale selection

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
  const [allMeasurements, setAllMeasurements] = useState([]); // NEW: Store all measurements from all whales
  const [selectionMode, setSelectionMode] = useState('single_whale'); // NEW: 'single_whale' or 'multi_whale'

  // Analysis type descriptions with data requirements
  const analysisTypeInfo = {
    independent_length: {
      title: "Independent Length",
      description: "Treats each measurement as completely independent. Best for single measurements or unrelated data.",
      dataNeeds: "• Any whale measurements\n• Camera parameters (focal length, altitude)\n• No special requirements",
      status: "✅ WORKING",
      statusColor: "#4CAF50",
      example: "Single measurement of different whales, or measurements where no relationship is expected."
    },
    nondecreasing_length: {
      title: "Non-decreasing Length", 
      description: "Ensures measurements never decrease over time. Perfect for growth studies.",
      dataNeeds: "• Multiple measurements of SAME whale\n• Measurements from different dates/times\n• Proper time ordering (oldest to newest)",
      status: "🟡 READY TO IMPLEMENT",
      statusColor: "#FF9800",
      example: "Moby measured at 6 months, 1 year, 2 years - each measurement ≥ previous."
    },
    growth_curve: {
      title: "Growth Curve",
      description: "Fits biological growth models across population. Predicts adult size from juvenile data.",
      dataNeeds: "• Multiple whales at different life stages\n• Age information for each whale\n• Birth year estimates\n• Population/group data",
      status: "🔴 NEEDS MORE DATA",
      statusColor: "#F44336", 
      example: "Model how fast your whale population grows, predict adult sizes."
    },
    calibration: {
      title: "Calibration",
      description: "Uses known reference objects to improve measurement accuracy.",
      dataNeeds: "• Some measurements with known true lengths\n• Reference objects (rulers, known whales)\n• Regular measurements to calibrate",
      status: "🟡 READY TO TEST",
      statusColor: "#FF9800",
      example: "Measure a 10m pole in your photos, then use that to calibrate whale measurements."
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
        await loadAllMeasurements(data.images || []); // NEW: Load all measurements
      }
    } catch (err) {
      console.error('Error fetching saved images:', err);
    }
  };

  // NEW: Load all measurements from all whales for multi-whale selection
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
            
            // Filter out individual width segments and add image + whale info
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
      
      // Sort by date for chronological analysis
      allMeasurements.sort((a, b) => new Date(a.created_date) - new Date(b.created_date));
      setAllMeasurements(allMeasurements);
      
    } catch (err) {
      console.error('Error loading all measurements:', err);
    }
  };

  // Extract whale info with database priority like SavedData
  const extractWhaleInfo = (image) => {
    console.log('XcertaintyTab - DEBUG: Extracting whale info for image:', {
      id: image.id,
      filename: image.filename,
      whale_name: image.whale_name,
      whale_id: image.whale_id
    });
    
    // FIXED: Check if this is THE EXACT current session image with proper ID matching
    const isExactCurrentSessionImage = currentImageId && (image.id === currentImageId);
    console.log('XcertaintyTab - Is exact current session image?', isExactCurrentSessionImage, 'currentImageId:', currentImageId, 'image.id:', image.id);

    if (isExactCurrentSessionImage && currentWhaleId && formData?.whaleName) {
      // FIXED: Use current session data ONLY for the exact current image - extract number properly
      const baseWhaleName = formData.whaleName.trim();
      
      // Extract number from currentWhaleId properly (e.g., "moby2" -> "2")
      let whaleNumber = "1";
      if (currentWhaleId) {
        const match = currentWhaleId.match(new RegExp(`^${baseWhaleName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(\\d+)$`));
        if (match && match[1]) {
          whaleNumber = match[1];
        }
      }
      
      console.log('XcertaintyTab - Using current session data:', { baseWhaleName, whaleNumber, currentWhaleId });
      
      return {
        whaleName: baseWhaleName,
        whaleNumber: whaleNumber,
        source: 'current_session',
        isCurrent: true
      };
    }

    // PRIORITY 1: Database whale fields FIRST (most authoritative)
    if (image.whale_name && image.whale_name.trim() !== "") {
      console.log('XcertaintyTab - Using database whale_name:', image.whale_name, 'whale_id:', image.whale_id);
      
      let whaleNumber = "1";
      if (image.whale_id) {
        // Extract number from whale_id (e.g., "moby1" -> "1", "moby2" -> "2")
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
      console.log('XcertaintyTab - Using database whale_id only:', image.whale_id);
      // Try to extract name and number from whale_id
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

    // PRIORITY 2: Fallback to filename (this was causing the issue)
    const filename = image.filename || image.original_filename;
    console.log('XcertaintyTab - Using filename fallback:', filename);
    if (!filename) {
      return { whaleName: "Unknown", whaleNumber: "1", source: 'fallback', isCurrent: false };
    }

    // Remove file extension
    const nameWithoutExt = filename.replace(/\.[^/.]+$/, "");
    
    // Try to match whale name and number patterns
    const patterns = [
      /^([A-Za-z_]+)(\d+)$/, // Simple pattern: letters + number
      /^([A-Za-z_\s]+?)[\s_-]*(\d+)$/, // Letters with separators + number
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

    // Fallback: treat entire name as whale name
    return {
      whaleName: nameWithoutExt,
      whaleNumber: "1",
      source: 'filename',
      isCurrent: false
    };
  };

  // Group by full whale ID to show separate entries for each whale
  const groupImagesByWhale = (images) => {
    const groups = {};
    
    if (!Array.isArray(images)) return;
    
    images.forEach(image => {
      // Extract whale info using the same logic as SavedData
      const whaleInfo = extractWhaleInfo(image);
      const whaleId = `${whaleInfo.whaleName}${whaleInfo.whaleNumber}`; // Full whale ID as key (moby1, moby2, etc.)
      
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
      
      // FIXED: Find images by EXACT whale ID match (not whale name)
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
            
            // Filter out individual width segments and add image info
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
      
      // Sort measurements by date for time-ordered analyses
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

    // Get selected measurements from either single whale or multi-whale selection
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

    // Transform measurements into wide-format observations for Xcertainty
    const observations = [];
    
    selectedMeasurementData.forEach((measurement, index) => {
      // Create a timepoint for each measurement
      const timepoint = index + 1;
      
      // Extract measurement value - handle different measurement types
      let measurementValue = measurement.scaled_dimension;
      if (!measurementValue || measurementValue <= 0) {
        console.warn(`Invalid measurement value for measurement ${measurement.id}: ${measurementValue}`);
        return; // Skip invalid measurements
      }

      // DEBUG: Log the raw measurement data
      console.log('Raw measurement data:', {
        id: measurement.id,
        scaled_dimension: measurement.scaled_dimension,
        type: typeof measurement.scaled_dimension,
        measurement_type: measurement.measurement_type
      });

      // CRITICAL FIX: Extract actual camera parameters from measurement metadata
      const metadata = measurement.metadata || measurement.measurement_metadata || {};
      const parsedMetadata = typeof metadata === 'string' ? JSON.parse(metadata) : metadata;
      
      // Get real camera parameters (these are the ones that were used for the original measurement)
      const focalLength = Number(parsedMetadata.focal_length || 19.35);
      const imageWidth = Number(parsedMetadata.image_width || 8064);
      const altitude = Number(parsedMetadata.altitude || 41.1);
      const pixelDimension = Number(parsedMetadata.pixel_dimension || 0.0026211757797421596);
      
      console.log('Extracted camera parameters:', {
        focalLength, imageWidth, altitude, pixelDimension
      });

      // CRITICAL FIX: Convert meters back to pixel count for Xcertainty
      // Xcertainty expects raw pixel counts, not pre-converted meters
      const pixelCount = measurementValue / pixelDimension;
      
      console.log(`Converting ${measurementValue} meters to ${pixelCount} pixels using dimension ${pixelDimension}`);

      // Handle different measurement types
      let measurementType = 'TL'; // Default to Total Length
      if (measurement.measurement_type === 'ruler_complete' || 
          measurement.measurement_type === 'ruler' || 
          measurement.measurement_type === 'TL') {
        measurementType = 'TL';
      } else if (measurement.measurement_type === 'curve_length') {
        measurementType = 'CurveLength';
      }
      
      // Use the whale ID from the measurement (for multi-whale analysis)
      const subjectId = measurement.whale_id || selectedWhaleId;
      
      // FIXED: Build observation with real parameters and converted pixel count
      const observation = {
        Subject: String(subjectId),
        Timepoint: Number(timepoint),
        Image: String(measurement.image_filename),
        [measurementType]: Number(pixelCount), // ✅ Send pixels, not meters!
        // Use real camera parameters from measurement metadata
        FocalLength: Number(focalLength),
        ImageWidth: Number(imageWidth),
        SensorWidth: Number(13.2), // Standard DJI sensor width - you might want to extract this too
        UAS: String('DJI'),
        Barometer: Number(altitude),
        Laser: null
      };
      
      // DEBUG: Log the final observation
      console.log('Final observation:', observation);
      console.log('Observation data types:', {
        Subject: typeof observation.Subject,
        Timepoint: typeof observation.Timepoint,
        Image: typeof observation.Image,
        [measurementType]: typeof observation[measurementType],
        FocalLength: typeof observation.FocalLength,
        ImageWidth: typeof observation.ImageWidth,
        SensorWidth: typeof observation.SensorWidth,
        UAS: typeof observation.UAS,
        Barometer: typeof observation.Barometer,
        Laser: typeof observation.Laser
      });
      
      observations.push(observation);
    });

    if (observations.length === 0) {
      throw new Error('No valid observations could be created from selected measurements');
    }

    console.log('ALL prepared observations:', observations);
    
    // Additional validation - check that all numeric columns are actually numbers
    observations.forEach((obs, i) => {
      Object.keys(obs).forEach(key => {
        if (['FocalLength', 'ImageWidth', 'SensorWidth', 'Barometer', 'Timepoint', 'TL', 'CurveLength'].includes(key)) {
          if (obs[key] !== null && (typeof obs[key] !== 'number' || isNaN(obs[key]))) {
            console.error(`Invalid numeric value in observation ${i}, key ${key}:`, obs[key], typeof obs[key]);
          }
        }
      });
    });
    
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
      const observations = prepareObservationData();
      
      // DEBUG: Extract pixel dimension from the first selected measurement
      let firstMeasurement;
      if (selectionMode === 'multi_whale') {
        firstMeasurement = allMeasurements.find(m => selectedMeasurements.includes(m.id));
      } else {
        firstMeasurement = availableMeasurements.find(m => selectedMeasurements.includes(m.id));
      }
      
      console.log('🔍 DEBUGGING PIXEL DIMENSION EXTRACTION:');
      console.log('firstMeasurement:', firstMeasurement);

      const firstMetadata = firstMeasurement?.metadata || firstMeasurement?.measurement_metadata || {};
      console.log('firstMetadata (raw):', firstMetadata);

      const parsedFirstMetadata = typeof firstMetadata === 'string' ? JSON.parse(firstMetadata) : firstMetadata;
      console.log('parsedFirstMetadata (parsed):', parsedFirstMetadata);
      console.log('parsedFirstMetadata.pixel_dimension:', parsedFirstMetadata.pixel_dimension);

      // Force use the stored pixel dimension to test
      const pixelDimension = 0.0026211757797421596; // TEMPORARILY HARDCODED
      console.log('🎯 FORCED pixel dimension:', pixelDimension);
      
      console.log('Prepared observations:', observations);
      console.log('Using pixel dimension:', pixelDimension);

      const parsePayload = {
        observations: observations,
        subject_col: 'Subject',
        meas_col: ['TL'],// Primary measurement column
        image_col: 'Image',
        barometer_col: 'Barometer',
        laser_col: 'Laser',
        flen_col: 'FocalLength',
        iwidth_col: 'ImageWidth',
        swidth_col: 'SensorWidth',
        uas_col: 'UAS',
        timepoint_col: 'Timepoint'
      };

      console.log('Sending parse request:', parsePayload);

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
      console.log('Raw response text:', responseText);
      
      const cleanedResponseText = responseText.replace(/:\s*NaN/g, ': null');
      console.log('Cleaned response text:', cleanedResponseText);
      
      let parsedData;
      try {
        parsedData = JSON.parse(cleanedResponseText);
      } catch (jsonError) {
        console.error('JSON parse error:', jsonError);
        console.error('Problematic response:', responseText.substring(0, 500));
        throw new Error('Invalid JSON response from server');
      }
      
      console.log('Parsed data:', parsedData);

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

      const analysisPayload = {
        parsed_data: parsedData,
        priors: priors,
        pixel_dimension: pixelDimension, 
        include_samples: showSamples,
        ...parameters
      };

      if (analysisType === 'growth_curve') {
        // For growth curve, create subject info for all unique subjects
        const uniqueSubjects = [...new Set(observations.map(obs => obs.Subject))];
        analysisPayload.subject_info = uniqueSubjects.map(subject => ({
          Subject: subject,
          Year: new Date().getFullYear(),
          Group: 'default',
          ObservedAge: 1,
          AgeType: 'estimated'
        }));
      }

      console.log('Sending analysis request:', analysisPayload);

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
        } catch (jsonError) {
          console.error('Analysis JSON parse error:', jsonError);
          throw new Error('Invalid JSON response from analysis endpoint');
        }
        
        console.log('Analysis result:', result);
        setResults(result);
        fetchExistingAnalyses();
        setError(''); 
      } else {
        const errorResponseText = await analysisResponse.text();
        const cleanedErrorText = errorResponseText.replace(/:\s*NaN/g, ': null');
        
        let errorData;
        try {
          errorData = JSON.parse(cleanedErrorText);
        } catch (jsonError) {
          throw new Error(`Analysis failed with status ${analysisResponse.status}`);
        }
        
        throw new Error(errorData.error || 'Analysis failed');
      }
    } catch (err) {
      console.error('Analysis error:', err);
      setError('Failed to run analysis: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const calculatePixelDimension = () => {
    if (!formData) return 0.005; 
    
    const altitude = parseFloat(formData.altitude) || 50;
    const focalLength = parseFloat(formData.focalLength) || 19.35;
    const imageWidth = parseFloat(formData.imageWidth) || 8064;
    const sensorWidth = parseFloat(formData.sensorWidth) || 13.2;
    
    return (altitude * sensorWidth) / (focalLength * imageWidth);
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
      <h2>🔬 Xcertainty - Bayesian Uncertainty Analysis</h2>
      
      <div className="xcertainty-content">
        {/* Current selection display */}
        <div className="measurement-selection-section">
          <h3>Data Selection</h3>
          
          <div className="current-selection">
          <p><strong>Selection Mode:</strong> 
                      <select 
                        value={selectionMode} 
                        onChange={(e) => {
                          setSelectionMode(e.target.value);
                          setSelectedMeasurements([]); // Clear selections when switching modes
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
                      📊 Select Measurements to Analyze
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
                        <option value="independent_length">Independent Length</option>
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
                  >
                    {loading ? '🔄 Running Analysis...' : '▶️ Run Analysis'}
                  </button>

                  {error && (
                    <div className="error-message" role="alert">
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
                  <div className="measurement-selector-modal">
                    <div className="measurement-selector-content">
                      <div className="measurement-selector-header">
                        <h3>Select Measurements for Analysis</h3>
                        <button 
                          className="close-selector"
                          onClick={() => setShowMeasurementSelector(false)}
                        >
                          ×
                        </button>
                      </div>

                      {selectionMode === 'single_whale' ? (
                        // SINGLE WHALE MODE - Original selector
                        <>
                          <div className="whale-selection">
                            <h4>Select Whale:</h4>
                            <div className="whale-options">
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
                                  <div className="measurement-controls">
                                    <button
                                      onClick={() => setSelectedMeasurements(availableMeasurements.map(m => m.id))}
                                      className="select-all-btn"
                                    >
                                      Select All
                                    </button>
                                    <button
                                      onClick={() => setSelectedMeasurements([])}
                                      className="deselect-all-btn"
                                    >
                                      Deselect All
                                    </button>
                                    <span className="selection-count">
                                      {selectedMeasurements.length} of {availableMeasurements.length} selected
                                    </span>
                                  </div>

                                  <div className="measurements-list">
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
                                        >
                                          <input
                                            type="checkbox"
                                            checked={isSelected}
                                            onChange={() => {}} // Handled by onClick above
                                          />
                                          <div className="measurement-info">
                                            <span className="measurement-type">
                                              {typeDisplay.icon} {typeDisplay.label}
                                            </span>
                                            <span className="measurement-value">
                                              {measurement.scaled_dimension?.toFixed(3)} {typeDisplay.unit}
                                            </span>
                                            <span className="measurement-image">
                                              📷 {measurement.image_filename}
                                            </span>
                                            <span className="measurement-date">
                                              {new Date(measurement.created_date).toLocaleDateString()}
                                            </span>
                                          </div>
                                        </div>
                                      );
                                    })}
                                  </div>

                                  <div className="selector-actions">
                                    <button
                                      onClick={() => setShowMeasurementSelector(false)}
                                      className="confirm-selection-btn"
                                      disabled={selectedMeasurements.length === 0}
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
                        // MULTI-WHALE MODE - New selector
                        <div className="multi-whale-selection">
                          <h4>Select Measurements Across All Whales:</h4>
                          <p style={{ fontSize: '14px', color: '#666', marginBottom: '15px' }}>
                            📈 Perfect for growth curve analysis! Select measurements from multiple whales to see population trends.
                          </p>
                          
                          <div className="measurement-controls">
                            <button
                              onClick={() => setSelectedMeasurements(allMeasurements.map(m => m.id))}
                              className="select-all-btn"
                            >
                              Select All ({allMeasurements.length})
                            </button>
                            <button
                              onClick={() => setSelectedMeasurements([])}
                              className="deselect-all-btn"
                            >
                              Deselect All
                            </button>
                            <span className="selection-count">
                              {selectedMeasurements.length} of {allMeasurements.length} selected
                            </span>
                          </div>

                          <div className="measurements-list" style={{ maxHeight: '400px', overflowY: 'auto' }}>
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
                                        style={{ marginLeft: '20px', marginBottom: '5px' }}
                                      >
                                        <input
                                          type="checkbox"
                                          checked={isSelected}
                                          onChange={() => {}} // Handled by onClick above
                                        />
                                        <div className="measurement-info">
                                          <span className="measurement-type">
                                            {typeDisplay.icon} {typeDisplay.label}
                                          </span>
                                          <span className="measurement-value">
                                            {measurement.scaled_dimension?.toFixed(3)} {typeDisplay.unit}
                                          </span>
                                          <span className="measurement-image">
                                            📷 {measurement.image_filename}
                                          </span>
                                          <span className="measurement-date">
                                            {new Date(measurement.created_date).toLocaleDateString()}
                                          </span>
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              );
                            })}
                          </div>

                          <div className="selector-actions">
                            <button
                              onClick={() => setShowMeasurementSelector(false)}
                              className="confirm-selection-btn"
                              disabled={selectedMeasurements.length === 0}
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
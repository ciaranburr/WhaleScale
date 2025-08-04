// File: app.js
// Authors: Alan Qiao, August Hao, Ciaran Burr
// Purpose: Serves as the main React component for the WhaleScale frontend.

"use client"
import React, { useState, useEffect, useRef } from "react"
import Sidebar from "./components/Sidebar"
import TopBar from "./components/TopBar"
import ImageViewer from "./components/ImageViewer"
import Data from "./components/Data"
import About from "./components/About"
import SavedData from "./components/SavedData"
import "./App.css"
import XcertaintyTab from "./components/XcertaintyTab"
import * as exifr from "exifr"

// gets cookie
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

export default function App() {
  const [activeTab, setActiveTab] = useState("measure")
  const [activeTool, setActiveTool] = useState(null)
  const [image, setImage] = useState(null)
  const [imageFile, setImageFile] = useState(null)
  const [metadata, setMetadata] = useState({ focalLength: "", altitude: "" })
  const [formData, setFormData] = useState({
    focalLength: "",
    altitude: "",
    altitudeOffset: "",
    imageWidth: "",
    imageHeight: "",
    fov: "",
    sensorWidth: "",
    widthSegments: "",
    crosshairSize: 50,
    crosshairOpacity: 100,
    segmentColor: "#FFFFC5",
    crosshairColor: "#FF0000",
    whaleName: ""
  })
  
  const [user, setUser] = useState(null)

  // auto-scrape settings
  const [autoScrapeSettings, setAutoScrapeSettings] = useState({
    altitude: true,
    focalLength: true,
    imageWidth: true,
    imageHeight: true,
    fov: true,
    sensorWidth: true,
    altitudeOffset: true
  });
  
  const [widthSegments, setWidthSegments] = useState(null)
  const [rulerData, setRulerData] = useState(null)
  const [manualCurveData, setManualCurveData] = useState(null)
  const [areaData, setAreaData] = useState(null)
  const [angleData, setAngleData] = useState(null)
  const [bodyConditionData, setBodyConditionData] = useState(null)
  const [backendResult, setBackendResult] = useState(null)
  const [backendMessage, setBackendMessage] = useState("")
  const [pixelDimension, setPixelDimension] = useState(null)
  const [sidebarSubmitted, setSidebarSubmitted] = useState(false)
  const [isExtractingMetadata, setIsExtractingMetadata] = useState(false)
  const [savedDataVisible, setSavedDataVisible] = useState(false)
  const [skipWhaleProcessing, setSkipWhaleProcessing] = useState(false)
  
  const [currentWhaleId, setCurrentWhaleId] = useState(null)
  const [imageId, setImageId] = useState(null)

  const saveTimeoutRef = useRef(null);
  const isSavingRef = useRef(false);
  const lastSavedWhaleNameRef = useRef("");
  const lastSavedImageIdRef = useRef(null);
  const lastGeneratedWhaleIdRef = useRef("");

  useEffect(() => {
    const handleAuthStateChange = (event) => {
      const { user: newUser, isAuthenticated } = event.detail;
      setUser(isAuthenticated ? newUser : null);
    };

    window.addEventListener('authStateChanged', handleAuthStateChange);
    return () => {
      window.removeEventListener('authStateChanged', handleAuthStateChange);
    };
  }, []);

  // clear measurement tools
  const clearAllMeasurementData = () => {
    setSkipWhaleProcessing(true);
    setRulerData(null);
    setManualCurveData(null);
    setAreaData(null);
    setAngleData(null);
    setBodyConditionData(null);
    setBackendResult(null);
    setBackendMessage("");
    setSidebarSubmitted(false);
    setActiveTool(null);
    setPixelDimension(null);
    setTimeout(() => setSkipWhaleProcessing(false), 100);
  };

  const saveWhaleNameToDatabase = async (whaleName, whaleId, imageId) => {
    try {      
      lastSavedWhaleNameRef.current = whaleName;
      lastSavedImageIdRef.current = imageId;
      lastGeneratedWhaleIdRef.current = whaleId;
      
      const response = await fetch("/api/collatrix/update_whale_info/", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-CSRFToken": getCookie('csrftoken') || '',
        },
        credentials: 'include',
        body: JSON.stringify({
          image_id: imageId,
          whale_name: whaleName,
          whale_id: whaleId
        }),
      });

      if (response.ok) {
        const result = await response.json();
        return true;
      } else {
        lastSavedWhaleNameRef.current = "";
        lastSavedImageIdRef.current = null;
        lastGeneratedWhaleIdRef.current = "";
        return false;
      }
    } catch (error) {
      lastSavedWhaleNameRef.current = "";
      lastSavedImageIdRef.current = null;
      lastGeneratedWhaleIdRef.current = "";
      return false;
    }
  };

  // whale ID generation
  const generateWhaleId = async (whaleName, imageFilename, forceRefresh = false) => {
    try {
      if (!whaleName || whaleName.trim() === "") {
        const baseFilename = imageFilename ? 
          imageFilename.replace(/\.[^/.]+$/, '') : "unnamed_whale";
        return `${baseFilename}1`;
      }
      
      const cleanName = whaleName.trim();
      
      if (!forceRefresh) {
        await new Promise(resolve => setTimeout(resolve, 500));
      }
      
      const response = await fetch("/api/collatrix/get_user_images/", {
        method: "GET",
        credentials: 'include',
        headers: {
          'Cache-Control': 'no-cache',
          'Pragma': 'no-cache',
        }
      });
      
      if (response.ok) {
        const data = await response.json();
        const images = data.images || [];
        
        const whaleIds = new Set();
        
        for (const image of images) {
          if (image.whale_name && image.whale_name.toLowerCase() === cleanName.toLowerCase()) {
            if (image.whale_id && image.whale_id.toLowerCase().startsWith(cleanName.toLowerCase())) {
              whaleIds.add(image.whale_id);
            }
          }
        }
        
        const allWhaleIds = Array.from(whaleIds);
        
        const existingNumbers = allWhaleIds
          .map(whaleId => {
            const match = whaleId.match(/(\d+)$/);
            return match ? parseInt(match[1]) : 0;
          })
          .filter(num => num > 0)
          .sort((a, b) => a - b);
                
        let nextNumber = 1;
        if (existingNumbers.length > 0) {
          nextNumber = Math.max(...existingNumbers) + 1;
        }
        
        const whaleId = `${cleanName}${nextNumber}`;
        return whaleId;
      }
    } catch (error) {
      // Handle error silently
    }
    
    const cleanName = whaleName?.trim() || "unnamed_whale";
    return `${cleanName}1`;
  };

  // handle sidebar input changes
  const handleInputChange = (name, value) => {
    setFormData(prev => ({
      ...prev,
      [name]: value
    }))
    if (name === "widthSegments") {
      setWidthSegments(value !== "" ? Number.parseInt(value) : null)
    }
    if (["focalLength", "altitude", "altitudeOffset", "imageWidth", "imageHeight", "fov", "sensorWidth"].includes(name)) {
      setMetadata(prev => ({
        ...prev,
        [name]: value
      }))
    }
  }

  const handleBatchInputChange = (updates) => {    
    setFormData(prev => ({
      ...prev,
      ...updates
    }));
    
    const metadataFields = ["focalLength", "altitude", "altitudeOffset", "imageWidth", "imageHeight", "fov", "sensorWidth"];
    const metadataUpdates = {};
    Object.entries(updates).forEach(([key, value]) => {
      if (metadataFields.includes(key)) {
        metadataUpdates[key] = value;
      }
    });
    
    if (Object.keys(metadataUpdates).length > 0) {
      setMetadata(prev => ({
        ...prev,
        ...metadataUpdates
      }));
    }
    
    if (updates.widthSegments !== undefined) {
      setWidthSegments(updates.widthSegments !== "" ? Number.parseInt(updates.widthSegments) : null);
    }
  };

  const handleImageUpload = async (file) => {
    if (file) {
      setSkipWhaleProcessing(false);
      clearAllMeasurementData();
      
      const imageUrl = URL.createObjectURL(file)
      setImage(imageUrl)
      setImageFile(file)

      setCurrentWhaleId(null);
      
      lastSavedWhaleNameRef.current = "";
      lastSavedImageIdRef.current = null;
      lastGeneratedWhaleIdRef.current = "";
      
      setIsExtractingMetadata(true)

      try {
        const formDataUpload = new FormData()
        formDataUpload.append("image", file)
        
        formDataUpload.append("original_filename", file.name)
        formDataUpload.append("filename", file.name)

        // Get CSRF token
        const csrftoken = getCookie('dev_csrftoken') || getCookie('prod_csrftoken') || getCookie('csrftoken');

        const response = await fetch("/api/collatrix/extract_metadata/", {
          method: "POST",
          headers: {
            'X-CSRFToken': csrftoken,
          },
          credentials: 'include',
          body: formDataUpload,
        })

        if (response.ok) {
          const backendMetadata = await response.json()

          setImageId(backendMetadata.image_id);

          const newMetadata = {
            focalLength: backendMetadata.focal_length_mm || "",
            altitude: backendMetadata.gps_altitude_m || "",
            imageWidth: backendMetadata.image_width || "",
            imageHeight: backendMetadata.image_height || "",
            fov: backendMetadata.field_of_view_deg || "",
            sensorWidth: backendMetadata.sensor_width || "",
            // store filename information
            originalFilename: file.name,
            uploadedFilename: backendMetadata.filename || file.name
          }

          setMetadata(newMetadata)
          setBackendMessage(`📷 New image loaded: ${file.name}. Processing whale assignment...`);
        } 
      } catch (error) {
        setBackendMessage(`❌ Error uploading ${file.name}`);
      } finally {
        setIsExtractingMetadata(false)
      }
    }
  }

  useEffect(() => {
    const handleWhaleNameSaving = async () => {
      if (skipWhaleProcessing) {
        return;
      }

      if (!imageId) {
        return;
      }

      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }

      if (isSavingRef.current) {
        return;
      }

      const currentWhaleName = formData.whaleName?.trim() || "";
      
      if (currentWhaleId && 
          currentWhaleName && 
          currentWhaleId.toLowerCase().startsWith(currentWhaleName.toLowerCase()) &&
          !currentWhaleId.startsWith('example_whale')) {
        return;
      }

      if (currentWhaleName === lastSavedWhaleNameRef.current && 
          imageId === lastSavedImageIdRef.current && 
          currentWhaleId === lastGeneratedWhaleIdRef.current &&
          currentWhaleId && 
          currentWhaleName &&
          lastSavedWhaleNameRef.current !== "" &&
          lastSavedImageIdRef.current !== null) {
        return;
      }

      if (currentWhaleId && 
          imageId === lastSavedImageIdRef.current && 
          currentWhaleName === lastSavedWhaleNameRef.current) {
        return;
      }

      const whaleNameChanged = currentWhaleName !== lastSavedWhaleNameRef.current;
      const imageChanged = imageId !== lastSavedImageIdRef.current;
      const needsWhaleId = !currentWhaleId;
      
      if (currentWhaleId && !whaleNameChanged && !imageChanged) {
        return;
      }

      saveTimeoutRef.current = setTimeout(async () => {
        try {
          isSavingRef.current = true;

          if (imageChanged && !whaleNameChanged && currentWhaleName !== "" && !needsWhaleId) {
            const whaleId = await generateWhaleId(currentWhaleName, imageFile?.name, true);
            setCurrentWhaleId(whaleId);
            
            lastSavedWhaleNameRef.current = currentWhaleName;
            lastSavedImageIdRef.current = imageId;
            lastGeneratedWhaleIdRef.current = whaleId;
            
            const saved = await saveWhaleNameToDatabase(currentWhaleName, whaleId, imageId);
            if (saved) {
              setBackendMessage(`🐋 Assigned as ${whaleId}`);
              setTimeout(() => setBackendMessage(""), 3000);
            }
          } else if (currentWhaleName !== "") {
            const forceRefresh = whaleNameChanged;
            const whaleId = await generateWhaleId(currentWhaleName, imageFile?.name, forceRefresh);
            
            if (whaleId !== currentWhaleId || !currentWhaleId) {
              setCurrentWhaleId(whaleId);
              
              lastSavedWhaleNameRef.current = currentWhaleName;
              lastSavedImageIdRef.current = imageId;
              lastGeneratedWhaleIdRef.current = whaleId;
              
              const saved = await saveWhaleNameToDatabase(currentWhaleName, whaleId, imageId);
              if (saved) {
                setBackendMessage(`🐋 Assigned as ${whaleId}`);
                setTimeout(() => setBackendMessage(""), 3000);
              }
            }
          } else if (!currentWhaleId) {
            const whaleId = await generateWhaleId("", imageFile?.name);
            setCurrentWhaleId(whaleId);
            
            lastSavedWhaleNameRef.current = "";
            lastSavedImageIdRef.current = imageId;
            lastGeneratedWhaleIdRef.current = whaleId;
            
            setBackendMessage(`📷 Image loaded as ${whaleId}. Enter whale name to assign proper ID.`);
            setTimeout(() => setBackendMessage(""), 4000);
          }
        } catch (error) {
          setBackendMessage(`❌ Error processing whale name`);
          setTimeout(() => setBackendMessage(""), 3000);
        } finally {
          isSavingRef.current = false;
        }
      }, 1200);
    };

    handleWhaleNameSaving();

    return () => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }
    };
  }, [formData.whaleName, imageId, imageFile?.name]);

  const [measurementData, setMeasurementData] = useState(null)

  const handleMeasurementUpdate = (data) => {
    setMeasurementData(data)
  }

  const handleSubmit = async (dataFromSidebar) => {
    setFormData(dataFromSidebar)
    setSidebarSubmitted(true)

    if (!currentWhaleId && imageFile) {
      const whaleId = await generateWhaleId(dataFromSidebar.whaleName, imageFile.name);
      setCurrentWhaleId(whaleId);
      
      if (imageId) {
        await saveWhaleNameToDatabase(dataFromSidebar.whaleName, whaleId, imageId);
      }
    }

    if (dataFromSidebar.pixelDimension) {
      setPixelDimension(dataFromSidebar.pixelDimension)
    }
    
    if (dataFromSidebar.widthSegments !== formData.widthSegments) {
      setWidthSegments(Number.parseInt(dataFromSidebar.widthSegments) || null)
    }

    setMetadata(prev => ({
      ...prev,
      ...dataFromSidebar
    }))

    if (!measurementData || measurementData.points.length < 2) {
      return
    }

    try {
      const response = await fetch("/api/morphometrix/calculate_length/", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-CSRFToken": getCookie('dev_csrftoken') || getCookie('prod_csrftoken') || getCookie('csrftoken'),
        },
        credentials: 'include',
        body: JSON.stringify({
          measurement: {
            measurement_type: "line",
            measurement_name: "User Line",
            objects_params: [
              {
                type: 1,
                parms: {
                  x1: measurementData.points[0].x,
                  y1: measurementData.points[0].y,
                  x2: measurementData.points[1].x,
                  y2: measurementData.points[1].y,
                  length: measurementData.length,
                },
              },
            ],
          },
        }),
      })

      if (response.ok) {
        const result = await response.json()
      }
    } catch (error) {
      // handle error silently
    }
  }

  const saveMeasurementToDatabase = async (measurement) => {
    try {
      let subjectName = currentWhaleId;
      if (!subjectName && imageFile) {
        subjectName = await generateWhaleId(formData.whaleName, imageFile.name);
        setCurrentWhaleId(subjectName);
      }
      if (!subjectName) {
        subjectName = imageFile?.name || "unnamed_whale";
      }

      const measurementPayload = {
        measurement_type: measurement.measurement_type,
        measurement_name: measurement.measurement_name || "User Measurement",
        scaled_dimension: measurement.scaled_dimension || 0,
        coordinate_data: measurement.coordinate_data || [],
        image_id: imageId,
        metadata: {
          ...measurement.metadata,
          whale_name: formData.whaleName || (imageFile?.name ? imageFile.name.replace(/\.[^/.]+$/, '') : null),
          whale_id: subjectName,
          subject_name: subjectName,
          user_image_path: measurement.user_image_path,
          image_timestamp: measurement.image_timestamp,
          measurement_timestamp: measurement.measurement_timestamp,
          original_filename: imageFile?.name || metadata.originalFilename,
          uploaded_filename: metadata.uploadedFilename || imageFile?.name,
          image_filename: imageFile?.name || metadata.originalFilename,
          pixel_dimension: pixelDimension,
          focal_length: formData.focalLength,
          altitude: formData.altitude,
          altitude_offset: formData.altitudeOffset,
          image_width: formData.imageWidth,
          image_height: formData.imageHeight,
          field_of_view: formData.fov,
          field_of_view_deg: formData.fov,
          sensor_width: formData.sensorWidth,
          width_segments_count: formData.widthSegments
        }
      };

      const response = await fetch("/api/collatrix/save_measurement/", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-CSRFToken": getCookie('csrftoken') || '',
        },
        credentials: 'include',
        body: JSON.stringify(measurementPayload),
      });

      if (response.ok) {
        const result = await response.json();
        return result;
      } else {
        const errorText = await response.text();
        throw new Error(`Failed to save measurement: ${response.status} ${errorText}`);
      }
    } catch (error) {
      console.error("Save measurement error:", error);
    }
  };

  const handleBackendResult = (result) => {
    setBackendResult(result);

    const subjectName = currentWhaleId || 
                       (formData.whaleName ? `${formData.whaleName}1` : null) ||
                       (imageFile?.name ? imageFile.name.replace(/\.[^/.]+$/, '') : "unnamed_whale");

    if (result.measurement_type === "curve_length") {
      const enhancedResult = {
        ...result,
        subject_name: subjectName,
        metadata: {
          ...result.metadata,
          whale_name: formData.whaleName || (imageFile?.name ? imageFile.name.replace(/\.[^/.]+$/, '') : null),
          whale_id: subjectName,
          subject_name: subjectName,
          user_image_path: result.user_image_path,
          image_timestamp: result.image_timestamp,
          measurement_timestamp: new Date().toISOString(),
          pixel_dimension: pixelDimension,
          focal_length: formData.focalLength,
          altitude: formData.altitude,
          altitude_offset: formData.altitudeOffset,
          image_width: formData.imageWidth,
          image_height: formData.imageHeight,
          field_of_view: formData.fov,
          field_of_view_deg: formData.fov,
          sensor_width: formData.sensorWidth,
          width_segments_count: formData.widthSegments
        }
      };
      saveMeasurementToDatabase(enhancedResult);
      
      setManualCurveData({
        type: "manual_curve",
        curveLength: result.scaled_dimension,
        curvePoints: result.coordinate_data,
      });
    } else if (result.measurement_type === "TL" || result.measurement_type.startsWith("TL_w")) {
      if (result.measurement_type === "TL") {
        const expectedSegments = Number.parseInt(formData.widthSegments) || 0;
        
        if (expectedSegments === 0) {
          const simpleRulerMeasurement = {
            ...result,
            measurement_type: "ruler",
            measurement_name: "Total Length Measurement",
            subject_name: subjectName
          };
          saveMeasurementToDatabase(simpleRulerMeasurement);
          
          setRulerData({
            type: "ruler",
            curveLength: result.scaled_dimension,
            widthSegments: [],
            segments: 0,
          });
        } else {
          setRulerData({
            type: "ruler",
            curveLength: result.scaled_dimension,
            widthSegments: [],
            segments: expectedSegments,
            totalLengthResult: {
              ...result,
              subject_name: subjectName
            },
          });
        }
      } else {
        setRulerData(prev => {
          if (!prev) return null;
          
          const percentage = result.measurement_type.replace("TL_w", "");
          
          const newSegment = {
            index: percentage,
            length: result.scaled_dimension.toFixed(4),
            coords: result.coordinate_data,
            result: {
              ...result,
              subject_name: subjectName
            }
          };
          
          const updatedWidthSegments = [...(prev.widthSegments || []), newSegment];
          const expectedSegments = prev.segments;
          
          if (updatedWidthSegments.length === expectedSegments && expectedSegments > 0 && prev.totalLengthResult) {
            const completeRulerMeasurement = {
              measurement_type: "ruler_complete",
              measurement_name: `${subjectName} - Ruler with ${expectedSegments} Width Segments`,
              scaled_dimension: prev.totalLengthResult.scaled_dimension,
              coordinate_data: prev.totalLengthResult.coordinate_data,
              metadata: {
                total_length: prev.totalLengthResult,
                width_segments: updatedWidthSegments.map(seg => seg.result),
                segment_count: expectedSegments,
                whale_name: formData.whaleName || (imageFile?.name ? imageFile.name.replace(/\.[^/.]+$/, '') : null),
                whale_id: subjectName,
                subject_name: subjectName,
                user_image_path: prev.totalLengthResult.user_image_path,
                image_timestamp: prev.totalLengthResult.image_timestamp,
                measurement_timestamp: new Date().toISOString(),
                pixel_dimension: pixelDimension,
                focal_length: formData.focalLength,
                altitude: formData.altitude,
                altitude_offset: formData.altitudeOffset,
                image_width: formData.imageWidth,
                image_height: formData.imageHeight,
                field_of_view: formData.fov,
                field_of_view_deg: formData.fov,
                sensor_width: formData.sensorWidth,
                width_segments_count: formData.widthSegments
              }
            };
            
            saveMeasurementToDatabase(completeRulerMeasurement);
          }
          
          return {
            ...prev,
            widthSegments: updatedWidthSegments
          };
        });
      }
    } else if (result.measurement_type === "area") {
      const enhancedResult = {
        ...result,
        subject_name: subjectName,
        metadata: {
          ...result.metadata,
          whale_name: formData.whaleName || (imageFile?.name ? imageFile.name.replace(/\.[^/.]+$/, '') : null),
          whale_id: subjectName,
          subject_name: subjectName,
          user_image_path: result.user_image_path,
          image_timestamp: result.image_timestamp,
          measurement_timestamp: new Date().toISOString(),
          pixel_dimension: pixelDimension,
          focal_length: formData.focalLength,
          altitude: formData.altitude,
          altitude_offset: formData.altitudeOffset,
          image_width: formData.imageWidth,
          image_height: formData.imageHeight,
          field_of_view: formData.fov,
          field_of_view_deg: formData.fov,
          sensor_width: formData.sensorWidth,
          width_segments_count: formData.widthSegments
        }
      };
      saveMeasurementToDatabase(enhancedResult);
      
      setAreaData({
        type: "area",
        area: result.scaled_dimension,
        polygonPoints: result.coordinate_data,
      });
    } else if (result.measurement_type === "angle") {
      const enhancedResult = {
        ...result,
        subject_name: subjectName,
        metadata: {
          ...result.metadata,
          whale_name: formData.whaleName || (imageFile?.name ? imageFile.name.replace(/\.[^/.]+$/, '') : null),
          whale_id: subjectName,
          subject_name: subjectName,
          user_image_path: result.user_image_path,
          image_timestamp: result.image_timestamp,
          measurement_timestamp: new Date().toISOString(),
          pixel_dimension: pixelDimension,
          focal_length: formData.focalLength,
          altitude: formData.altitude,
          altitude_offset: formData.altitudeOffset,
          image_width: formData.imageWidth,
          image_height: formData.imageHeight,
          field_of_view: formData.fov,
          field_of_view_deg: formData.fov,
          sensor_width: formData.sensorWidth,
          width_segments_count: formData.widthSegments
        }
      };
      saveMeasurementToDatabase(enhancedResult);
      
      setAngleData({
        type: "angle",
        angle: result.scaled_dimension,
        anglePoints: result.coordinate_data,
      });
    }
  };

  const handleLoadSavedMeasurement = (measurement) => {
    setSkipWhaleProcessing(true);
    clearAllMeasurementData();
    
    const getMetadata = (measurement) => {
      let metadata = measurement.metadata || measurement.measurement_metadata || {};
      
      if (typeof metadata === 'string') {
        try {
          metadata = JSON.parse(metadata);
        } catch (e) {
          metadata = {};
        }
      }
      
      return metadata;
    };
    
    const metadata = getMetadata(measurement);
    
    const setWhaleInfo = (metadata) => {
      if (metadata.whale_name) {
        setFormData(prev => ({
          ...prev,
          whaleName: metadata.whale_name
        }));
      }
      if (metadata.whale_id) {
        setCurrentWhaleId(metadata.whale_id);
      }
    };
    
    if (measurement.measurement_type === "ruler_complete") {
      const totalLength = metadata.total_length || {};
      const widthSegments = metadata.width_segments || [];
      
      setRulerData({
        type: "ruler",
        curveLength: totalLength.scaled_dimension || measurement.scaled_dimension,
        widthSegments: widthSegments.map(segment => {
          const percentage = segment.measurement_type?.replace("TL_w", "") || "0.00";
          return {
            index: percentage,
            length: segment.scaled_dimension?.toFixed(4) || "0.0000",
            coords: segment.coordinate_data || []
          };
        }),
        segments: widthSegments.length,
      });
      
      setWhaleInfo(metadata);
      setBackendMessage(`✅ Loaded ruler measurement: ${(totalLength.scaled_dimension || measurement.scaled_dimension)?.toFixed(2)}m with ${widthSegments.length} width segments`);
      
    } else if (measurement.measurement_type === "ruler" || measurement.measurement_type === "TL") {
      setRulerData({
        type: "ruler",
        curveLength: measurement.scaled_dimension,
        widthSegments: [],
        segments: 0,
      });
      
      setWhaleInfo(metadata);
      setBackendMessage(`✅ Loaded total length measurement: ${measurement.scaled_dimension.toFixed(2)}m`);
      
    } else if (measurement.measurement_type === "width_segment") {
      setBackendMessage(`ℹ️ Width segments are now part of ruler measurements. Please load the main ruler instead.`);
      return;
      
    } else if (measurement.measurement_type.startsWith("TL_w")) {
      setBackendMessage(`ℹ️ Legacy width segment detected. Please use the main ruler measurement instead.`);
      return;
      
    } else if (measurement.measurement_type === "curve_length") {
      setManualCurveData({
        type: "manual_curve",
        curveLength: measurement.scaled_dimension,
        curvePoints: measurement.coordinate_data,
      });
      
      setWhaleInfo(metadata);
      setBackendMessage(`✅ Loaded saved curve: ${measurement.scaled_dimension.toFixed(2)}m`);
      
    } else if (measurement.measurement_type === "area") {
      setAreaData({
        type: "area",
        area: measurement.scaled_dimension,
        polygonPoints: measurement.coordinate_data,
      });
      
      setWhaleInfo(metadata);
      setBackendMessage(`✅ Loaded saved area: ${measurement.scaled_dimension.toFixed(2)}m²`);
      
    } else if (measurement.measurement_type === "angle") {
      setAngleData({
        type: "angle",
        angle: measurement.scaled_dimension,
        anglePoints: measurement.coordinate_data,
      });
      
      setWhaleInfo(metadata);
      setBackendMessage(`✅ Loaded saved angle: ${measurement.scaled_dimension.toFixed(2)}°`);
      
    } else {
      setBackendMessage(`⚠️ Unknown measurement type: ${measurement.measurement_type}`);
      return;
    }
    
    setActiveTab("measure");
    setSavedDataVisible(false);
    
    setTimeout(() => {
      setSkipWhaleProcessing(false);
    }, 100);
    
    setTimeout(() => {
      setBackendMessage("");
    }, 3000);
  };

// body condition calculation
const handleVolumeCalculation = async () => {
  if (!rulerData || !metadata.focalLength || !metadata.altitude) {
    alert("Please complete a ruler measurement and provide focal length and altitude data first.")
    return
  }

  try {
    const widthSegments = rulerData.widthSegments || [];
    
    if (widthSegments.length < 3) {
      alert("Need at least 3 width segments for body condition calculation");
      return;
    }

    const sortedSegments = widthSegments.sort((a, b) => parseFloat(a.index) - parseFloat(b.index));
    
    const whaleId = currentWhaleId || 
                   (formData.whaleName ? `${formData.whaleName}1` : null) ||
                   (imageFile?.name ? imageFile.name.replace(/\.[^/.]+$/, '') : "unnamed_whale");
    
    const measurementObj = {
      Image_ID: whaleId,
      Image: whaleId,
      TL: rulerData.curveLength,
    };

    sortedSegments.forEach(segment => {
      const columnName = `TL_w${parseFloat(segment.index).toFixed(2)}`;
      measurementObj[columnName] = parseFloat(segment.length);
    });

    const positions = sortedSegments.map(s => parseFloat(s.index));
    const lower = Math.min(...positions);
    const upper = Math.max(...positions);
    const interval = positions.length > 1 ? (upper - lower) / (positions.length - 1) : 5;

    const measurementData = {
      measurements: [measurementObj],
      bv_method: "Circle",
      bai_method: "Parabola", 
      tl_name: "TL",
      interval: interval,
      lower: lower,
      upper: upper
    };

    const response = await fetch("/api/collatrix/calculate_body_condition/", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-CSRFToken": getCookie('dev_csrftoken') || getCookie('prod_csrftoken') || getCookie('csrftoken'),
      },
      credentials: 'include',
      body: JSON.stringify(measurementData),
    });

    if (response.ok) {
      const volumeResults = await response.json();
      
      if (volumeResults && volumeResults.length > 0) {
        const result = volumeResults[0];
        
        const bvKey = Object.keys(result).find(k => k.startsWith('BVcir_') && result[k] > 0);
        const baiKey = Object.keys(result).find(k => k.startsWith('BAIpar_') && result[k] > 0);
        const saKey = Object.keys(result).find(k => k.startsWith('SA_') && result[k] > 0);
        
        let resultMessage = `🐋 Body Condition Results for ${whaleId}:\n`;
        
        if (bvKey && result[bvKey] > 0) {
          resultMessage += `**Body Volume (${bvKey}):** ${result[bvKey].toFixed(4)}\n`;
        }
        
        if (baiKey && result[baiKey] > 0) {
          resultMessage += `**Body Area Index (${baiKey}):** ${result[baiKey].toFixed(4)}\n`;
        }
        
        if (saKey && result[saKey] > 0) {
          resultMessage += `**Surface Area (${saKey}):** ${result[saKey].toFixed(4)}\n`;
        }
        
        if (!bvKey && !baiKey && !saKey) {
          resultMessage += "⚠️ All calculated values are zero - check measurement data and units";
        }
        
        setBackendMessage(resultMessage);
        
        setBodyConditionData({
          type: "body_condition",
          volume: bvKey ? result[bvKey] : null,
          areaIndex: baiKey ? result[baiKey] : null,
          surfaceArea: saKey ? result[saKey] : null,
          fullResults: result,
          whaleId: whaleId
        });

        const bodyConditionMeasurement = {
          measurement_type: "body_condition",
          measurement_name: `${whaleId} - Body Condition Analysis`,
          scaled_dimension: bvKey ? result[bvKey] : 0,
          coordinate_data: [],
          metadata: {
            body_volume: bvKey ? result[bvKey] : null,
            body_area_index: baiKey ? result[baiKey] : null,
            surface_area: saKey ? result[saKey] : null,
            full_results: result,
            bv_key: bvKey,
            bai_key: baiKey,
            sa_key: saKey,
            whale_name: formData?.whaleName || (imageFile?.name ? imageFile.name.replace(/\.[^/.]+$/, '') : null),
            whale_id: whaleId,
            subject_name: whaleId,
            user_image_path: image,
            image_timestamp: new Date().toISOString(),
            measurement_timestamp: new Date().toISOString(),
            pixel_dimension: pixelDimension,
            focal_length: formData?.focalLength,
            altitude: formData?.altitude,
            altitude_offset: formData?.altitudeOffset,
            image_width: formData?.imageWidth,
            image_height: formData?.imageHeight,
            field_of_view: formData?.fov,
            field_of_view_deg: formData?.fov,
            sensor_width: formData?.sensorWidth,
            width_segments_count: formData?.widthSegments
          }
        };

        saveMeasurementToDatabase(bodyConditionMeasurement);
      } else {
        setBackendMessage("⚠️ Volume calculation completed but no results returned");
      }
    } else {
      const errorText = await response.text();
      setBackendMessage("❗ Error calculating volume");
    }
  } catch (error) {
    setBackendMessage("❗ Error connecting to backend for volume calculation");
  }
};

  return (
    <div className="app-container">
      <Sidebar 
        metadata={metadata} 
        formData={formData}
        autoScrapeSettings={autoScrapeSettings}
        setAutoScrapeSettings={setAutoScrapeSettings}
        onImageUpload={handleImageUpload} 
        onSubmit={handleSubmit}
        onInputChange={handleInputChange}
        onBatchInputChange={handleBatchInputChange}
        isExtractingMetadata={isExtractingMetadata}
        onShowSavedData={() => setSavedDataVisible(true)}
        currentWhaleId={currentWhaleId}
      />
      <div className="main-content">
        <TopBar
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          activeTool={activeTool}
          setActiveTool={setActiveTool}
          sidebarSubmitted={sidebarSubmitted}
        />
        
        {savedDataVisible && (
          <div className="saved-data-overlay">
            <div className="saved-data-modal">
              <button 
                className="close-saved-data"
                onClick={() => setSavedDataVisible(false)}
                style={{
                  position: "absolute",
                  top: "15px",
                  right: "15px",
                  background: "#f44336",
                  color: "white",
                  border: "none",
                  borderRadius: "50%",
                  width: "30px",
                  height: "30px",
                  cursor: "pointer",
                  fontSize: "16px"
                }}
              >
                ×
              </button>
              <SavedData 
                onLoadMeasurement={handleLoadSavedMeasurement}
                currentWhaleId={currentWhaleId}
                formData={formData}
                currentImageId={imageId} 
                imageFile={imageFile}
                key={`${currentWhaleId}-${formData.whaleName}-${imageId}`}
              />
            </div>
          </div>
        )}
        
        {activeTab === "measure" && (
          <>
            <ImageViewer
              image={image}
              widthSegments={widthSegments}
              activeTool={activeTool}
              setActiveTool={setActiveTool}
              onMeasurementUpdate={handleMeasurementUpdate}
              onImageUpload={handleImageUpload}
              onBackendResult={handleBackendResult}
              metadata={metadata}
              segmentColor={formData.segmentColor}
              crosshairColor={formData.crosshairColor}
              crosshairSize={parseInt(formData.crosshairSize) || 10}
              pixelDimension={pixelDimension}
              subjectName={currentWhaleId || 
                          (formData.whaleName ? `${formData.whaleName}1` : null) ||
                          (imageFile?.name ? imageFile.name.replace(/\.[^/.]+$/, '') : "unnamed_whale")}
              formData={formData}
            />
            {backendMessage && (
              <p style={{ textAlign: "center", color: "black", fontWeight: "bold", marginTop: "10px" }}>{backendMessage}</p>
            )}

            {rulerData && (
              <button
                onClick={handleVolumeCalculation}
                style={{
                  margin: "10px auto",
                  display: "block",
                  padding: "8px 16px",
                  background: "#4CAF50",
                  color: "white",
                  border: "none",
                  borderRadius: "4px",
                  cursor: "pointer",
                }}
              >
                Calculate Body Volume from Ruler Data
              </button>
            )}

            <Data 
              formData={formData} 
              rulerData={rulerData} 
              manualCurveData={manualCurveData} 
              areaData={areaData}
              angleData={angleData}
              bodyConditionData={bodyConditionData}
              pixelDimension={pixelDimension}
              currentWhaleId={currentWhaleId}
              user={user}
              imageFile={imageFile}
            />
          </>
        )}
        
        {activeTab === "xcertainty" && (
          <XcertaintyTab 
            currentWhaleId={currentWhaleId}
            formData={formData}
            currentImageId={imageId}
            measurements={{
              rulerData,
              manualCurveData,
              areaData,
              angleData,
              bodyConditionData
            }}
            pixelDimension={pixelDimension}
            user={user}
          />
        )}
        
        {activeTab === "about" && <About />}
      </div>
    </div>
  )
}
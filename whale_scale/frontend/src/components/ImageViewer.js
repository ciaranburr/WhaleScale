// File: imageviewer.js
// Authors: Alan Qiao, August Hao
// Purpose: Core interactive measurement canvas for WhaleScale. Enables users to upload whale images,
// place measurement points (ruler, area, curve, angle), and render interactive overlays.
// Handles drawing logic, mouse/keyboard events, backend submission for MorphoMetriX,
// and crosshair manipulation for body width segmentation.
// Also includes ARIA-compliant accessibility and responsive finalize buttons.
// Updated: Allow multiple finalize ruler submissions without clearing measurements 
// FIXED: Detect Shift release to finalize curved ruler and enable crosshair interaction

"use client"

import React, { useState, useEffect, useRef } from "react"
import "./ImageViewer.css"

export default function ImageViewer({
  image,
  widthSegments,
  activeTool,
  setActiveTool,
  onMeasurementUpdate,
  onImageUpload,
  onBackendResult,
  metadata,
  segmentColor = "#FFFFC5",
  crosshairSize = 10,
  pixelDimension,
  crosshairColor = "#FF0000",
  // ADD THESE NEW PROPS:
  subjectName,
  formData
}) {
  const canvasRef = useRef(null)
  const [points, setPoints] = useState([])
  const [mainLine, setMainLine] = useState(null)
  const [segmentLines, setSegmentLines] = useState([])
  const [imgObj, setImgObj] = useState(null)
  const [crosshairs, setCrosshairs] = useState([])
  const [draggingIndex, setDraggingIndex] = useState(null)
  const [backendMessage, setBackendMessage] = useState("")
  const [manualCurvePoints, setManualCurvePoints] = useState([])
  const [polygonPoints, setPolygonPoints] = useState([])
  const [anglePoints, setAnglePoints] = useState([])
  const [angleLines, setAngleLines] = useState([])
  // ADD THIS LINE:
  const [imageScale, setImageScale] = useState(1);
  const [spinePoints, setSpinePoints] = useState([])
  const [isMultiPointMode, setIsMultiPointMode] = useState(false)
  
  // FIXED: Add state to track if we're waiting for crosshair interaction
  const [waitingForCrosshairs, setWaitingForCrosshairs] = useState(false)

  useEffect(() => {
    if (!image) return

    const img = new Image()
    img.crossOrigin = "anonymous"
    img.onload = () => {
      const canvas = canvasRef.current
      if (!canvas) return
      const ctx = canvas.getContext("2d")

      canvas.width = img.width
      canvas.height = img.height

      ctx.drawImage(img, 0, 0)
      setImgObj(img)
    }
    img.src = image
  }, [image])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !imgObj) return
    const ctx = canvas.getContext("2d")

    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(imgObj, 0, 0)
    drawOverlay(ctx)
  }, [points, mainLine, segmentLines, crosshairs, imgObj, manualCurvePoints, polygonPoints, anglePoints, angleLines])

  useEffect(() => {
    if (points.length === 2) {
      const line = {
        x1: points[0].x,
        y1: points[0].y,
        x2: points[1].x,
        y2: points[1].y,
      }

      setMainLine(line)
      calculateSegmentLines(line, widthSegments)

      const length = Math.hypot(line.x2 - line.x1, line.y2 - line.y1)
      if (onMeasurementUpdate) {
        onMeasurementUpdate({
          type: "length",
          points,
          length,
          segments: widthSegments,
        })
      }

      setWaitingForCrosshairs(true)
    }
  }, [points])

  useEffect(() => {
    const handleMouseMove = (e) => {
      if (!draggingIndex) return
      const canvas = canvasRef.current
      const rect = canvas.getBoundingClientRect()
      const scaleX = canvas.width / rect.width
      const scaleY = canvas.height / rect.height
      const mouseX = (e.clientX - rect.left) * scaleX
      const mouseY = (e.clientY - rect.top) * scaleY

      setCrosshairs((prev) => {
        const updated = [...prev]
        const { segIndex, side } = draggingIndex
        const { origin } = prev[segIndex]
        const { x1, y1, dx, dy } = origin

        const t = ((mouseX - x1) * dx + (mouseY - y1) * dy) / (dx * dx + dy * dy)
        updated[segIndex][side] = {
          x: x1 + t * dx,
          y: y1 + t * dy,
        }
        return updated
      })
    }

    const handleMouseUp = () => {
      setDraggingIndex(null)
    }

    window.addEventListener("mousemove", handleMouseMove)
    window.addEventListener("mouseup", handleMouseUp)

    return () => {
      window.removeEventListener("mousemove", handleMouseMove)
      window.removeEventListener("mouseup", handleMouseUp)
    }
  }, [draggingIndex])

  useEffect(() => {
    if (imgObj && canvasRef.current) {
      const canvas = canvasRef.current;
      const scale = imgObj.naturalWidth / canvas.width;
      setImageScale(scale);
    }
  }, [imgObj]);

  useEffect(() => {
    if (spinePoints.length >= 2 && isMultiPointMode) {
      calculateCurvedSegments(spinePoints, widthSegments)
      
      const length = calculateSpineLength(spinePoints)
      if (onMeasurementUpdate) {
        onMeasurementUpdate({
          type: "curved_ruler",
          points: spinePoints,
          length,
          segments: widthSegments,
        })
      }
    }
  }, [spinePoints, widthSegments, isMultiPointMode])

  // FIXED: Add keyup event listener to detect when Shift is released
  useEffect(() => {
    const handleKeyUp = (e) => {
      if (e.key === "Shift" && isMultiPointMode && spinePoints.length >= 2) {
        console.log("Shift released - finalizing curved ruler and enabling crosshair interaction")
        setIsMultiPointMode(false)
        setWaitingForCrosshairs(true)
        // Don't clear activeTool here - let user interact with crosshairs
      }
    }

    const handleKeyDown = (e) => {
      // Reset waiting state if user presses Shift again
      if (e.key === "Shift" && waitingForCrosshairs) {
        setWaitingForCrosshairs(false)
        setIsMultiPointMode(true)
      }
    }

    window.addEventListener("keyup", handleKeyUp)
    window.addEventListener("keydown", handleKeyDown)

    return () => {
      window.removeEventListener("keyup", handleKeyUp)
      window.removeEventListener("keydown", handleKeyDown)
    }
  }, [isMultiPointMode, spinePoints.length, waitingForCrosshairs])

  const handleMouseDown = (e) => {
    const canvas = canvasRef.current
    const rect = canvas.getBoundingClientRect()
    const scaleX = canvas.width / rect.width
    const scaleY = canvas.height / rect.height
    const x = (e.clientX - rect.left) * scaleX
    const y = (e.clientY - rect.top) * scaleY

    if (activeTool === "pencil") {
      setManualCurvePoints((prev) => [...prev, { x, y }])
      return
    }

    if (activeTool === "area") {
      setPolygonPoints((prev) => [...prev, { x, y }])
      return
    }
    
    if (activeTool === "angle") {
      setAnglePoints((prev) => [...prev, { x, y }])
      return
    }

    // FIXED: Allow crosshair dragging when waiting for crosshairs or when crosshairs exist
    if (waitingForCrosshairs || crosshairs.length > 0) {
      for (let i = 0; i < crosshairs.length; i++) {
        for (const side of ["left", "right"]) {
          const { x: cx, y: cy } = crosshairs[i][side]
          const dx = x - cx
          const dy = y - cy
          const distance = Math.sqrt(dx * dx + dy * dy)
          if (distance < crosshairSize) {
            setDraggingIndex({ segIndex: i, side })
            return
          }
        }
      }
    }
  }

  const handleCanvasClick = (e) => {
    // FIXED: Don't handle ruler clicks if we're waiting for crosshair interaction
    if (activeTool !== "ruler") return;
    // If we have crosshairs and are waiting, don't place new points
    if (waitingForCrosshairs && crosshairs.length > 0) return;
    const canvas = canvasRef.current
    const rect = canvas.getBoundingClientRect()
    const scaleX = canvas.width / rect.width
    const scaleY = canvas.height / rect.height
    const x = (e.clientX - rect.left) * scaleX
    const y = (e.clientY - rect.top) * scaleY

    // Check if shift is held for multi-point mode
    if (e.shiftKey) {
      // Multi-point curved ruler mode
      setIsMultiPointMode(true)
      setWaitingForCrosshairs(false)
      setSpinePoints(prev => [...prev, { x, y }])
      
      // Clear straight ruler if switching modes
      if (points.length > 0) {
        setPoints([])
        setMainLine(null)
        setSegmentLines([])
        setCrosshairs([])
      }
    } else {
      // Regular straight ruler mode
      if (isMultiPointMode) {
        // Reset if switching from multi-point to straight
        setSpinePoints([])
        setIsMultiPointMode(false)
        setWaitingForCrosshairs(false)
      }
      
      if (points.length === 2) {
        setPoints([{ x, y }])
        setMainLine(null)
        setSegmentLines([])
        setCrosshairs([])
        setWaitingForCrosshairs(false)
      } else {
        setPoints((prev) => [...prev, { x, y }])
      }
    }
  }

  // Support keyboard handling for canvas
  const handleKeyDown = (e) => {
    // If user presses enter or space with an active tool, simulate a click in the center
    if ((e.key === "Enter" || e.key === " ") && activeTool && canvasRef.current) {
      e.preventDefault();
      const canvas = canvasRef.current;
      const centerX = canvas.width / 2;
      const centerY = canvas.height / 2;
      
      if (activeTool === "ruler" && !waitingForCrosshairs) {
        if (points.length === 2) {
          setPoints([{ x: centerX, y: centerY }]);
          setMainLine(null);
          setSegmentLines([]);
          setCrosshairs([]);
        } else {
          setPoints((prev) => [...prev, { x: centerX, y: centerY }]);
        }
      } else if (activeTool === "pencil") {
        setManualCurvePoints((prev) => [...prev, { x: centerX, y: centerY }]);
      } else if (activeTool === "area") {
        setPolygonPoints((prev) => [...prev, { x: centerX, y: centerY }]);
      } else if (activeTool === "angle") {
        setAnglePoints((prev) => [...prev, { x: centerX, y: centerY }]);
      }
    }
  };

  const calculateSegmentLines = (line, numSegments) => {
    if (!line || numSegments < 2) return

    const { x1, y1, x2, y2 } = line
    const segments = []
    const lineLength = Math.hypot(x2 - x1, y2 - y1)
    const angle = Math.atan2(y2 - y1, x2 - x1)
    const perpAngle = angle + Math.PI / 2
    const perpLength = lineLength / 4

    for (let i = 1; i <= numSegments; i++) {
      const ratio = i / (numSegments + 1)
      const segX = x1 + (x2 - x1) * ratio
      const segY = y1 + (y2 - y1) * ratio

      const perpX1 = segX + perpLength * Math.cos(perpAngle)
      const perpY1 = segY + perpLength * Math.sin(perpAngle)
      const perpX2 = segX - perpLength * Math.cos(perpAngle)
      const perpY2 = segY - perpLength * Math.sin(perpAngle)

      segments.push({ x1: perpX1, y1: perpY1, x2: perpX2, y2: perpY2 })
    }

    setSegmentLines(segments)

    const initialCrosshairs = segments.map((seg) => {
      const dx = seg.x2 - seg.x1
      const dy = seg.y2 - seg.y1
      const length = Math.hypot(dx, dy)
      return {
        left: { x: seg.x1, y: seg.y1 },
        right: { x: seg.x2, y: seg.y2 },
        origin: { x1: seg.x1, y1: seg.y1, dx, dy },
        length: (length * (pixelDimension || 1)).toFixed(4),
      }
    })
    setCrosshairs(initialCrosshairs)
  }

  const calculateSpineLength = (spinePoints) => {
    if (spinePoints.length < 2) return 0
    let totalLength = 0
    for (let i = 1; i < spinePoints.length; i++) {
      const dx = spinePoints[i].x - spinePoints[i - 1].x
      const dy = spinePoints[i].y - spinePoints[i - 1].y
      totalLength += Math.hypot(dx, dy)
    }
    return totalLength
  }

  const calculateCurvedSegments = (spinePoints, numSegments) => {
    if (!spinePoints || spinePoints.length < 2 || numSegments < 2) return

    const segments = []
    const totalLength = calculateSpineLength(spinePoints)

    // Calculate cumulative distances
    const distances = [0]
    for (let i = 1; i < spinePoints.length; i++) {
      const dx = spinePoints[i].x - spinePoints[i - 1].x
      const dy = spinePoints[i].y - spinePoints[i - 1].y
      distances.push(distances[distances.length - 1] + Math.hypot(dx, dy))
    }

    // Create segments at equal intervals
    for (let i = 1; i <= numSegments; i++) {
      const targetDistance = (i / (numSegments + 1)) * totalLength
      
      // Find segment containing this distance
      let segmentIndex = 0
      for (let j = 1; j < distances.length; j++) {
        if (distances[j] >= targetDistance) {
          segmentIndex = j - 1
          break
        }
      }

      // Interpolate position
      const segStart = distances[segmentIndex]
      const segEnd = distances[segmentIndex + 1] || segStart
      const ratio = segEnd > segStart ? (targetDistance - segStart) / (segEnd - segStart) : 0

      const p1 = spinePoints[segmentIndex]
      const p2 = spinePoints[segmentIndex + 1] || p1

      const segX = p1.x + (p2.x - p1.x) * ratio
      const segY = p1.y + (p2.y - p1.y) * ratio

      // Calculate perpendicular
      const angle = p2.x !== p1.x || p2.y !== p1.y ? Math.atan2(p2.y - p1.y, p2.x - p1.x) : 0
      const perpAngle = angle + Math.PI / 2
      const perpLength = totalLength / 6

      const perpX1 = segX + perpLength * Math.cos(perpAngle)
      const perpY1 = segY + perpLength * Math.sin(perpAngle)
      const perpX2 = segX - perpLength * Math.cos(perpAngle)
      const perpY2 = segY - perpLength * Math.sin(perpAngle)

      segments.push({ x1: perpX1, y1: perpY1, x2: perpX2, y2: perpY2 })
    }

    setSegmentLines(segments)

    const initialCrosshairs = segments.map((seg) => {
      const dx = seg.x2 - seg.x1
      const dy = seg.y2 - seg.y1
      const length = Math.hypot(dx, dy)
      return {
        left: { x: seg.x1, y: seg.y1 },
        right: { x: seg.x2, y: seg.y2 },
        origin: { x1: seg.x1, y1: seg.y1, dx, dy },
        length: (length * (pixelDimension || 1)).toFixed(4),
      }
    })
    setCrosshairs(initialCrosshairs)
  }

  const handleFinalizeRuler = async () => {
    try {
      let curveLength, lengthPixels, coordinateData

      if (spinePoints.length >= 2) {
        // Curved ruler mode
        curveLength = calculateSpineLength(spinePoints) * imageScale * (pixelDimension || 1)
        lengthPixels = calculateSpineLength(spinePoints) * imageScale
        coordinateData = crosshairs
      } else if (mainLine) {
        // Straight ruler mode (original code)
        const payload = {
          measurement_stack: [{
            measurement_type: "curve",
            name: "curve_from_crosshairs",
            objects_params: crosshairs.map(pair => ({
              parms: {
                x: (pair.left.x + pair.right.x) / 2,
                y: (pair.left.y + pair.right.y) / 2
              }
            }))
          }],
          ...(pixelDimension && { pixel_dimension: pixelDimension })
        }

        const curveRes = await fetch("/api/morphometrix/calculate_curve/", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        })

        const curveResult = await curveRes.json()
        if (!curveRes.ok) {
          setBackendMessage(`❗ Ruler Curve error: ${curveResult.error}`)
          return
        }

        curveLength = curveResult.length * imageScale 
        lengthPixels = Math.hypot(mainLine.x2 - mainLine.x1, mainLine.y2 - mainLine.y1) * imageScale 
        coordinateData = crosshairs
      } else {
        setBackendMessage("❗ No ruler measurement to finalize")
        return
      }

      // Send total TL measurement
      onBackendResult({
        subject_name: subjectName,
        measurement_type: "TL",
        user_image_path: image,
        image_timestamp: metadata?.image_timestamp ?? new Date().toISOString(),
        measurement_timestamp: new Date().toISOString(),
        coordinate_data: coordinateData,
        pixel_dimension: pixelDimension,
        pixel_count: lengthPixels,
        scaled_dimension: curveLength,
        focal_length: metadata?.focalLength,
        sensor_width: metadata?.sensorWidth,
        image_width: metadata?.imageWidth,
        image_height: metadata?.imageHeight,
        field_of_view: metadata?.fieldOfView,
        altitude: metadata?.altitude,
        altitude_offset: formData?.altitudeOffset,
        gps_latitude: metadata?.gps_latitude,
        gps_longitude: metadata?.gps_longitude,
        camera_make: metadata?.camera_make,
        camera_model: metadata?.camera_model,
      })

      // Add per-segment results (TL_w{percent})
      const interval = Math.round(100 / (crosshairs.length + 1))
      crosshairs.forEach((pair, i) => {
        const dx = pair.right.x - pair.left.x
        const dy = pair.right.y - pair.left.y
        const pixelLength = Math.hypot(dx, dy) * imageScale 
        const realLength = parseFloat((pixelLength * (pixelDimension || 1)).toFixed(4)) 
        const percent = interval * (i + 1)

        onBackendResult({
          subject_name: subjectName,
          measurement_type: `TL_w${percent.toFixed(2)}`,
          user_image_path: image,
          image_timestamp: metadata?.image_timestamp ?? new Date().toISOString(),
          measurement_timestamp: new Date().toISOString(),
          coordinate_data: pair,
          pixel_dimension: pixelDimension,
          pixel_count: pixelLength,
          scaled_dimension: realLength,
          focal_length: metadata?.focalLength,
          sensor_width: metadata?.sensorWidth,
          image_width: metadata?.imageWidth,
          image_height: metadata?.imageHeight,
          field_of_view: metadata?.fieldOfView,
          altitude: metadata?.altitude,
          altitude_offset: formData?.altitudeOffset,
          gps_latitude: metadata?.gps_latitude,
          gps_longitude: metadata?.gps_longitude,
          camera_make: metadata?.camera_make,
          camera_model: metadata?.camera_model,
        })
      })

      setBackendMessage(`✅ Entry Added to Data Tab With Name "${subjectName}"`)
      
      // Clear the message after a few seconds so user knows they can finalize again
      setTimeout(() => {
        setBackendMessage("")
      }, 3000)
      
    } catch (err) {
      console.error("Ruler error:", err)
      setBackendMessage("❗ Error connecting to backend for ruler")
    }
  }

  const handleFinalizeManualCurve = async () => {
    if (manualCurvePoints.length < 2) return

    const payload = {
      measurement_stack: [{
        measurement_type: "curve",
        name: "manual_curve",
        objects_params: manualCurvePoints.map(point => ({
          parms: {
            x: point.x,
            y: point.y
          }
        }))
      }],
      ...(pixelDimension && { pixel_dimension: pixelDimension })
    };

    try {
      const response = await fetch("/api/morphometrix/calculate_curve/", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error("Server response:", errorText);
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const result = await response.json();

      const lengthPixels = manualCurvePoints.reduce((sum, p, i, arr) => {
        if (i === 0) return 0
        const dx = p.x - arr[i - 1].x
        const dy = p.y - arr[i - 1].y
        return sum + Math.hypot(dx, dy)
      }, 0) * imageScale
      const curveLength = result.length * imageScale

      setBackendMessage(`✅ Entry Added to Data Tab With Name "${subjectName}"`);

      onBackendResult({
        subject_name: subjectName,
        measurement_type: "curve_length",
        user_image_path: image,
        image_timestamp: metadata?.image_timestamp ?? new Date().toISOString(),
        measurement_timestamp: new Date().toISOString(),
        coordinate_data: manualCurvePoints,
        pixel_dimension: pixelDimension,
        pixel_count: lengthPixels,
        scaled_dimension: curveLength,
        focal_length: metadata?.focalLength,
        sensor_width: metadata?.sensorWidth,
        image_width: metadata?.imageWidth,
        image_height: metadata?.imageHeight,
        field_of_view: metadata?.fieldOfView,
        altitude: metadata?.altitude,
        altitude_offset: formData?.altitudeOffset,
        gps_latitude: metadata?.gps_latitude,
        gps_longitude: metadata?.gps_longitude,
        camera_make: metadata?.camera_make,
        camera_model: metadata?.camera_model,
      })
      
      setManualCurvePoints([]);
      setActiveTool(null);
    } catch (err) {
      console.error("Full error:", err);
      setBackendMessage("❗ Error connecting to backend for manual curve");
    }
  };

  const handleFinalizeArea = async () => {
    if (polygonPoints.length < 3) {
      setBackendMessage("❗ Need at least 3 points for area calculation")
      return
    }

    try {
      const payload = {
        measurement: {
          measurement_type: 2,
          name: "Polygon Area",
          objects_params: [
            {
              type: 5,
              parms: polygonPoints
            }
          ]
        },
        ...(pixelDimension && { pixel_dimension: pixelDimension })
      }

      const response = await fetch("/api/morphometrix/calculate_area/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      })

      const result = await response.json()
      if (!response.ok) {
        setBackendMessage(`❗ Area calculation error: ${result.error}`)
        return
      }

      setBackendMessage(`✅ Entry Added to Data Tab With Name "${subjectName}"`)

      onBackendResult({
        subject_name: subjectName,
        measurement_type: "area",
        user_image_path: image,
        image_timestamp: metadata?.image_timestamp ?? new Date().toISOString(),
        measurement_timestamp: new Date().toISOString(),
        coordinate_data: polygonPoints,
        pixel_dimension: pixelDimension,
        pixel_count: null,
        scaled_dimension: result.area * imageScale,
        focal_length: metadata?.focalLength,
        sensor_width: metadata?.sensorWidth,
        image_width: metadata?.imageWidth,
        image_height: metadata?.imageHeight,
        field_of_view: metadata?.fieldOfView,
        altitude: metadata?.altitude,
        altitude_offset: formData?.altitudeOffset,
        gps_latitude: metadata?.gps_latitude,
        gps_longitude: metadata?.gps_longitude,
        camera_make: metadata?.camera_make,
        camera_model: metadata?.camera_model,
      })

      setPolygonPoints([])
      setActiveTool(null)
    } catch (err) {
      console.error(err)
      setBackendMessage("❗ Error connecting to backend for area calculation")
    }
  }

  useEffect(() => {
    if (anglePoints.length === 3) {
      // Create two lines from the three points
      const lines = [
        {
          x1: anglePoints[1].x,
          y1: anglePoints[1].y,
          x2: anglePoints[0].x,
          y2: anglePoints[0].y,
        },
        {
          x1: anglePoints[1].x,
          y1: anglePoints[1].y,
          x2: anglePoints[2].x,
          y2: anglePoints[2].y,
        }
      ]
      setAngleLines(lines)
    }
  }, [anglePoints])

  const handleFinalizeAngle = async () => {
    if (anglePoints.length < 3) {
      setBackendMessage("❗ Need 3 points to measure an angle")
      return
    }

    try {
      const payload = {
        measurement: {
          measurement_type: 3,
          name: "Angle Measurement",
          objects_params: [
            {
              type: 1,
              parms: {
                x1: anglePoints[1].x,
                y1: anglePoints[1].y,
                x2: anglePoints[0].x,
                y2: anglePoints[0].y
              }
            },
            {
              type: 1,
              parms: {
                x1: anglePoints[1].x,
                y1: anglePoints[1].y,
                x2: anglePoints[2].x,
                y2: anglePoints[2].y
              }
            }
          ]
        }
      }

      const response = await fetch("/api/morphometrix/calculate_angle/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      })

      const result = await response.json()
      if (!response.ok) {
        setBackendMessage(`❗ Angle calculation error: ${result.error}`)
        return
      }

      setBackendMessage(`✅ Entry Added to Data Tab With Name "${subjectName}"`)

      onBackendResult({
        subject_name: subjectName,
        measurement_type: "angle",
        user_image_path: image,
        image_timestamp: metadata?.image_timestamp ?? new Date().toISOString(),
        measurement_timestamp: new Date().toISOString(),
        coordinate_data: anglePoints,
        pixel_dimension: pixelDimension,
        pixel_count: null,
        scaled_dimension: result.angle,
        focal_length: metadata?.focalLength,
        sensor_width: metadata?.sensorWidth,
        image_width: metadata?.imageWidth,
        image_height: metadata?.imageHeight,
        field_of_view: metadata?.fieldOfView,
        altitude: metadata?.altitude,
        altitude_offset: formData?.altitudeOffset,
        gps_latitude: metadata?.gps_latitude,
        gps_longitude: metadata?.gps_longitude,
        camera_make: metadata?.camera_make,
        camera_model: metadata?.camera_model,
      })

      setAnglePoints([])
      setAngleLines([])
      setActiveTool(null)
    } catch (err) {
      console.error(err)
      setBackendMessage("❗ Error connecting to backend for angle calculation")
    }
  }

  const drawOverlay = (ctx) => {
    points.forEach((point) => {
      ctx.beginPath()
      ctx.arc(point.x, point.y, 36, 0, 2 * Math.PI)
      ctx.fillStyle = "red"
      ctx.strokeStyle = "white"
      ctx.lineWidth = 30
      ctx.fill()
      ctx.stroke()
    })

    spinePoints.forEach((point, index) => {
      ctx.beginPath()
      ctx.arc(point.x, point.y, 36, 0, 2 * Math.PI)
      ctx.fillStyle = index === 0 || index === spinePoints.length - 1 ? "red" : "blue"
      ctx.strokeStyle = "white"
      ctx.lineWidth = 30
      ctx.fill()
      ctx.stroke()
    })

    // Draw spine line for curved ruler
    if (spinePoints.length > 1) {
      ctx.beginPath()
      ctx.moveTo(spinePoints[0].x, spinePoints[0].y)
      for (let i = 1; i < spinePoints.length; i++) {
        ctx.lineTo(spinePoints[i].x, spinePoints[i].y)
      }
      ctx.strokeStyle = segmentColor
      ctx.lineWidth = 40
      ctx.stroke()
    }

    if (mainLine) {
      ctx.beginPath()
      ctx.moveTo(mainLine.x1, mainLine.y1)
      ctx.lineTo(mainLine.x2, mainLine.y2)
      ctx.strokeStyle = segmentColor
      ctx.lineWidth = 40
      ctx.stroke()
    }

    crosshairs.forEach((pair) => {
      ctx.beginPath()
      ctx.moveTo(pair.left.x, pair.left.y)
      ctx.lineTo(pair.right.x, pair.right.y)
      ctx.strokeStyle = segmentColor
      ctx.lineWidth = 30
      ctx.stroke()
    })

    crosshairs.forEach((pair) => {
      ["left", "right"].forEach((side) => {
        const point = pair[side];
        const size = crosshairSize * 2;
    
        const outerRadius = size*1.3;
        const armLength = size * 2;
        const gap = size * 0.4;
    
        ctx.strokeStyle = crosshairColor;
        ctx.fillStyle = crosshairColor;
        ctx.lineWidth = size*0.2; // Increase this for thicker lines (try 5 or 6 if needed)
    
        // Outer ring only
        ctx.beginPath();
        ctx.arc(point.x, point.y, outerRadius, 0, 2 * Math.PI);
        ctx.stroke();
    
        // Center dot
        ctx.beginPath();
        ctx.arc(point.x, point.y, size*0.2, 0, 2 * Math.PI);
        ctx.fill();
    
        // Crosshair arms (lines)
        // Top
        ctx.beginPath();
        ctx.moveTo(point.x, point.y - outerRadius - gap);
        ctx.lineTo(point.x, point.y - outerRadius);
        ctx.stroke();
    
        // Bottom
        ctx.beginPath();
        ctx.moveTo(point.x, point.y + outerRadius + gap);
        ctx.lineTo(point.x, point.y + outerRadius);
        ctx.stroke();
    
        // Left
        ctx.beginPath();
        ctx.moveTo(point.x - outerRadius - gap, point.y);
        ctx.lineTo(point.x - outerRadius, point.y);
        ctx.stroke();
    
        // Right
        ctx.beginPath();
        ctx.moveTo(point.x + outerRadius + gap, point.y);
        ctx.lineTo(point.x + outerRadius, point.y);
        ctx.stroke();
      });
    });
    

    if (manualCurvePoints.length > 0) {
      ctx.beginPath()
      ctx.moveTo(manualCurvePoints[0].x, manualCurvePoints[0].y)
      for (let i = 1; i < manualCurvePoints.length; i++) {
        ctx.lineTo(manualCurvePoints[i].x, manualCurvePoints[i].y)
      }
      ctx.strokeStyle = "orange"
      ctx.lineWidth = 20
      ctx.stroke()

      manualCurvePoints.forEach((p) => {
        ctx.beginPath()
        ctx.arc(p.x, p.y, 24, 0, 2 * Math.PI)
        ctx.fillStyle = "orange"
        ctx.fill()
      })
    }

    // Draw polygon for area calculation
    if (polygonPoints.length > 0) {
      ctx.beginPath()
      ctx.moveTo(polygonPoints[0].x, polygonPoints[0].y)

      for (let i = 1; i < polygonPoints.length; i++) {
        ctx.lineTo(polygonPoints[i].x, polygonPoints[i].y)
      }

      // Close the polygon if there are at least 3 points
      if (polygonPoints.length >= 3) {
        ctx.lineTo(polygonPoints[0].x, polygonPoints[0].y)
      }

      ctx.strokeStyle = "magenta"
      ctx.lineWidth = 20
      ctx.stroke()

      // Fill with semi-transparent color
      ctx.fillStyle = "rgba(128, 0, 128, 0.2)"
      ctx.fill()

      // Draw points
      polygonPoints.forEach((p) => {
        ctx.beginPath()
        ctx.arc(p.x, p.y, 24, 0, 2 * Math.PI)
        ctx.fillStyle = "magenta"
        ctx.fill()
      })
    }

    // Draw angle lines and points
    if (anglePoints.length > 0) {
      // Draw the points
      anglePoints.forEach((point, index) => {
        ctx.beginPath()
        ctx.arc(point.x, point.y, 36, 0, 2 * Math.PI)
        ctx.fillStyle = index === 1 ? "yellow" : "red" // Middle point (vertex) is yellow
        ctx.strokeStyle = "white"
        ctx.lineWidth = 30
        ctx.fill()
        ctx.stroke()
      })

      // Draw first line
      if (anglePoints.length >= 2) {
        ctx.beginPath()
        ctx.moveTo(anglePoints[1].x, anglePoints[1].y) // Start from the middle point
        ctx.lineTo(anglePoints[0].x, anglePoints[0].y)
        ctx.strokeStyle = "red"
        ctx.lineWidth = 30
        ctx.stroke()
      }

      // Draw second line
      if (anglePoints.length >= 3) {
        ctx.beginPath()
        ctx.moveTo(anglePoints[1].x, anglePoints[1].y) // Start from the middle point
        ctx.lineTo(anglePoints[2].x, anglePoints[2].y)
        ctx.strokeStyle = "red"
        ctx.lineWidth = 30
        ctx.stroke()
      }
    }
  }

  const handleClearMeasurement = () => {
    setPoints([])
    setMainLine(null)
    setSegmentLines([])
    setCrosshairs([])
    setManualCurvePoints([])
    setPolygonPoints([])
    setAnglePoints([])
    setAngleLines([])
    setSpinePoints([])
    setIsMultiPointMode(false)
    setWaitingForCrosshairs(false)
    setBackendMessage("")
  }
  

  return (
    <div className="image-container">
      {image ? (
        <>
          <canvas
            ref={canvasRef}
            onClick={handleCanvasClick}
            onMouseDown={handleMouseDown}
            onKeyDown={handleKeyDown}
            className={`image-canvas ${activeTool && !waitingForCrosshairs ? `${activeTool}-active` : ""}`}
            style={{ cursor: waitingForCrosshairs ? 'default' : '' }}
            tabIndex="0"
            role="img"
            aria-label={`Image with ${
              activeTool ? activeTool + " tool active" : "no active tool"
            }${points.length > 0 ? `, ${points.length} points placed` : ""}`}
          />

          {manualCurvePoints.length > 0 && activeTool === "pencil" && (
            <button
              className="finalize-button"
              onClick={handleFinalizeManualCurve}
              style={{
                position: "absolute",
                bottom: 20,
                left: "50%",
                transform: "translateX(-50%)",
                zIndex: 20,
                padding: "10px 20px",
                background: "#c25500",
                color: "white",
                border: "none",
                borderRadius: "6px",
                cursor: "pointer",
              }}
              aria-label="Finalize curve measurement"
            >
              <span aria-hidden="true">✏️</span> Finalize Curve
            </button>
          )}

          {polygonPoints.length > 2 && activeTool === "area" && (
            <button
              className="finalize-button"
              onClick={handleFinalizeArea}
              style={{
                position: "absolute",
                bottom: 20,
                left: "50%",
                transform: "translateX(-50%)",
                zIndex: 20,
                padding: "10px 20px",
                background: "#8b008b",
                color: "white",
                border: "none",
                borderRadius: "6px",
                cursor: "pointer",
              }}
              aria-label="Calculate area from selected points"
            >
              <span aria-hidden="true">🔲</span> Calculate Area
            </button>
          )}

          {/* UPDATED: Show finalize button whenever crosshairs exist, regardless of activeTool */}
          {crosshairs.length > 0 && (
            <>
              <button
                className="finalize-button"
                onClick={handleFinalizeRuler}
                style={{
                  position: "absolute",
                  bottom: 70,
                  left: "50%",
                  transform: "translateX(-50%)",
                  zIndex: 20,
                  padding: "10px 20px",
                  background: "#0056b3",
                  color: "white",
                  border: "none",
                  borderRadius: "6px",
                  cursor: "pointer",
                }}
                aria-label="Finalize ruler measurement"
              >
                <span aria-hidden="true">✅</span> Finalize Ruler
              </button>
            </>
          )}

          {anglePoints.length === 3 && activeTool === "angle" && (
            <button
              className="finalize-button"
              onClick={handleFinalizeAngle}
              style={{
                position: "absolute",
                bottom: 20,
                left: "50%",
                transform: "translateX(-50%)",
                zIndex: 20,
                padding: "10px 20px",
                background: "#FF0000",
                color: "white",
                border: "none",
                borderRadius: "6px",
                cursor: "pointer",
              }}
              aria-label="Calculate angle from selected points"
            >
              <span aria-hidden="true">📐</span> Calculate Angle
            </button>
          )}

          {(points.length > 0 || segmentLines.length > 0 || crosshairs.length > 0 ||
            manualCurvePoints.length > 0 || polygonPoints.length > 0 || anglePoints.length > 0) && (
            <button
              className="clear-button"
              onClick={handleClearMeasurement}
              style={{
                position: "absolute",
                bottom: 20,
                right: 20,
                zIndex: 20,
                padding: "10px 20px",
                background: "#b71c1c",
                color: "white",
                border: "none",
                borderRadius: "6px",
                cursor: "pointer",
              }}
              aria-label="Clear all measurements"
            >
              <span aria-hidden="true">🗑️</span> Clear
            </button>
          )}

          {backendMessage && (
            <p
              style={{
                position: "absolute",
                bottom: 120,
                left: "50%",
                transform: "translateX(-50%)",
                zIndex: 20,
                background: "rgba(0,0,0,0.75)",
                color: "white",
                padding: "8px 16px",
                borderRadius: "4px",
                fontWeight: "bold",
              }}
              role="status"
              aria-live="polite"
            >
              {backendMessage}
            </p>
          )}
        </>
      ) : (
        <label htmlFor="image-upload" className="upload-label">
          <input
            type="file"
            id="image-upload"
            accept="image/*"
            onChange={(e) => {
              const file = e.target.files[0]
              if (file) onImageUpload(file)
            }}
            hidden
          />
          <div
            className="upload-area"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault()
              const file = e.dataTransfer.files[0]
              if (file) onImageUpload(file)
            }}
            role="button"
            tabIndex="0"
            aria-label="Upload an image. Click or drag and drop a file here."
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                document.getElementById("image-upload").click();
              }
            }}
          >
            <img
              src="https://png.pngtree.com/png-clipart/20221117/ourmid/pngtree-cute-cartoon-whale-png-image_6461281.png"
              alt="Cute cartoon whale"
              className="upload-placeholder"
            />
            <img
              src="https://static-00.iconduck.com/assets.00/upload-icon-2048x2048-eu9n5hco.png"
              alt="Upload icon"
              className="second-image"
            />
            <p className="upload-text">Upload image here or drag file here</p>
          </div>
        </label>
      )}

      {/* UPDATED: Show different instructions based on mode */}
      {activeTool === "ruler" && (
        <div className="drawing-instructions" role="status" aria-live="polite">
          {waitingForCrosshairs ? 
            "Curved ruler complete! Now drag the crosshairs to adjust width measurements." :
            !isMultiPointMode && points.length === 0 ? 
              "Click for straight ruler, or hold Shift + click for curved spine ruler" : 
              isMultiPointMode ? 
                `Curved spine: ${spinePoints.length} points. Hold Shift + click to add more points. Release Shift to finish.` :
                points.length === 1 ? 
                  "Click to place the second point for straight ruler" : 
                  "Straight ruler set. Drag crosshairs to adjust measurements."
          }
        </div>
      )}

      {activeTool === "area" && (
        <div className="drawing-instructions" role="status" aria-live="polite">Click to place points for area calculation. Need at least 3 points.</div>
      )}

      {activeTool === "pencil" && (
        <div className="drawing-instructions" role="status" aria-live="polite">Click to place points for curved length calculation.</div>
      )}

      {activeTool === "angle" && (
        <div className="drawing-instructions" role="status" aria-live="polite">
          {anglePoints.length === 0
            ? "Click to place the first point"
            : anglePoints.length === 1
            ? "Click to place the vertex point (middle point)"
            : anglePoints.length === 2
            ? "Click to place the third point"
            : "Click 'Calculate Angle' to measure"}
        </div>
      )}
    </div>
  )
}
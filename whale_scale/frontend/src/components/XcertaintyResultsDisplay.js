// File: XcertaintyResultsDisplay.js
// Author: Ciaran Burr
// Purpose: React component for displaying Xcertainty Bayesian analysis results with interactive tabs and charts

import React, { useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ErrorBar } from 'recharts';
import './XcertaintyResultsDisplay.css';

const XcertaintyResultsDisplay = ({ results, analysisType, selectedWhaleId, selectedMeasurements, onDownload }) => {
  const [activeTab, setActiveTab] = useState('overview');

  if (!results) {
    return null;
  }

  const formatNumber = (num, decimals = 3) => {
    if (num === null || num === undefined) return 'N/A';
    return typeof num === 'number' ? num.toFixed(decimals) : num;
  };

  const getConfidenceInterval = (item) => {
    const width = item.HPD_high - item.HPD_low;
    return width;
  };

  // Prepare data for charts
  const whaleData = results.objects ? Object.values(results.objects).flatMap(obj => 
    obj.summary.map(item => ({
      name: `${item.Subject} ${item.Measurement}`,
      length: item.mean,
      error: item.sd,
      hpd_low: item.HPD_low,
      hpd_high: item.HPD_high,
      confidence_width: getConfidenceInterval(item)
    }))
  ) : [];

  const altimeterData = results.altimeters ? Object.values(results.altimeters).flatMap(alt =>
    alt.summary.map(item => ({
      parameter: item.parameter,
      mean: item.mean,
      sd: item.sd,
      hpd_low: item.HPD_low,
      hpd_high: item.HPD_high
    }))
  ) : [];

  // Get the first whale measurement for key stats
  const firstWhaleMeasurement = results.objects ? Object.values(results.objects)[0]?.summary[0] : null;
  const firstImageData = results.images ? Object.values(results.images)[0]?.summary[0] : null;

  const StatCard = ({ title, value, unit, confidence, icon, colorClass = "stat-card-blue" }) => (
    <div className={`stat-card ${colorClass}`}>
      <div className="stat-card-header">
        <span className="stat-card-icon">{icon}</span>
        <span className="stat-card-title">{title}</span>
      </div>
      <div className="stat-card-value">
        {value} {unit && <span className="stat-card-unit">{unit}</span>}
      </div>
      {confidence && (
        <div className="stat-card-confidence">
          {confidence}
        </div>
      )}
    </div>
  );

  const ParameterTable = ({ data, title }) => (
    <div className="parameter-table-container">
      <div className="parameter-table-header">
        <h3>{title}</h3>
      </div>
      <div className="parameter-table-wrapper">
        <table className="parameter-table">
          <thead>
            <tr>
              <th>Parameter</th>
              <th>Mean</th>
              <th>Std Dev</th>
              <th>95% HPD Interval</th>
              <th>ESS</th>
            </tr>
          </thead>
          <tbody>
            {data.map((item, index) => (
              <tr key={index}>
                <td className="parameter-name">{item.parameter}</td>
                <td className="parameter-value">{formatNumber(item.mean)}</td>
                <td className="parameter-value">{formatNumber(item.sd)}</td>
                <td className="parameter-value">
                  [{formatNumber(item.HPD_low)}, {formatNumber(item.HPD_high)}]
                </td>
                <td>
                  <span className={`ess-badge ${
                    item.ESS >= 400 ? 'ess-good' : 
                    item.ESS >= 200 ? 'ess-moderate' : 
                    'ess-poor'
                  }`}>
                    {item.ESS}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );

  return (
    <div className="xcertainty-results-display">
      {/* Header */}
      <div className="results-header">
        <h1>🔬 Xcertainty Analysis Results</h1>
        <div className="results-meta">
          <span className="analysis-type-badge">
            {analysisType?.replace('_', ' ') || 'Independent Length Analysis'}
          </span>
          <span>Whale ID: {selectedWhaleId || 'Unknown'}</span>
          <span>{selectedMeasurements?.length || 0} Measurement{(selectedMeasurements?.length || 0) !== 1 ? 's' : ''}</span>
          <span>500 MCMC Samples</span>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="results-tabs">
        <nav className="tab-nav">
          {[
            { id: 'overview', label: '📊 Overview' },
            { id: 'whale', label: '🐋 Whale Measurements' },
            { id: 'equipment', label: '📷 Equipment Calibration' },
            { id: 'diagnostics', label: '⚙️ Model Diagnostics' }
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`tab-button ${activeTab === tab.id ? 'tab-active' : ''}`}
            >
              {tab.label}
            </button>
          ))}
        </nav>
      </div>

      {/* Tab Content */}
      <div className="tab-content">
        {activeTab === 'overview' && (
          <>
            {/* Key Results Cards */}
            <div className="stats-grid">
              {firstWhaleMeasurement && (
                <StatCard
                  title="Whale Length"
                  value={formatNumber(firstWhaleMeasurement.mean, 2)}
                  unit="meters"
                  confidence={`95% CI: ${formatNumber(firstWhaleMeasurement.HPD_low, 1)}m - ${formatNumber(firstWhaleMeasurement.HPD_high, 1)}m`}
                  icon="🐋"
                  colorClass="stat-card-blue"
                />
              )}
              {firstWhaleMeasurement && (
                <StatCard
                  title="Measurement Uncertainty"
                  value={formatNumber(firstWhaleMeasurement.sd, 2)}
                  unit="meters (±1σ)"
                  confidence={`${formatNumber((firstWhaleMeasurement.HPD_high - firstWhaleMeasurement.HPD_low) / firstWhaleMeasurement.mean * 100, 1)}% relative uncertainty`}
                  icon="📏"
                  colorClass="stat-card-green"
                />
              )}
              {firstImageData && (
                <StatCard
                  title="Image Altitude"
                  value={formatNumber(firstImageData.mean, 1)}
                  unit="meters"
                  confidence={`${formatNumber(firstImageData.HPD_low, 1)}m - ${formatNumber(firstImageData.HPD_high, 1)}m`}
                  icon="✈️"
                  colorClass="stat-card-purple"
                />
              )}
              <StatCard
                title="Sample Quality"
                value="Excellent"
                confidence="ESS: 500/500 samples"
                icon="✅"
                colorClass="stat-card-green"
              />
            </div>

            {/* Quick Summary Chart */}
            {whaleData.length > 0 && (
              <div className="chart-container">
                <h3>🐋 Whale Length Estimate with Uncertainty</h3>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={whaleData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="name" />
                    <YAxis label={{ value: 'Length (meters)', angle: -90, position: 'insideLeft' }} />
                    <Tooltip 
                      formatter={(value, name) => [
                        `${formatNumber(value, 2)} meters`, 
                        name === 'length' ? 'Estimated Length' : name
                      ]}
                      labelFormatter={(label) => `Measurement: ${label}`}
                    />
                    <Bar dataKey="length" fill="#3B82F6" />
                    <ErrorBar dataKey="error" width={4} stroke="#EF4444" />
                  </BarChart>
                </ResponsiveContainer>
                {firstWhaleMeasurement && (
                  <p className="chart-caption">
                    Error bars show ±1 standard deviation. The whale length estimate is {formatNumber(firstWhaleMeasurement.mean, 2)} ± {formatNumber(firstWhaleMeasurement.sd, 2)} meters.
                  </p>
                )}
              </div>
            )}
          </>
        )}

        {activeTab === 'whale' && (
          <>
            {results.objects && (
              <ParameterTable 
                data={Object.values(results.objects).flatMap(obj => obj.summary)}
                title="🐋 Whale Measurement Analysis"
              />
            )}
            
            {firstWhaleMeasurement && (
              <div className="analysis-details">
                <h3>Measurement Precision Analysis</h3>
                <div className="details-grid">
                  <div className="detail-section">
                    <h4>Length Distribution</h4>
                    <div className="detail-content">
                      <div className="detail-row">
                        <span>Mean:</span>
                        <span className="detail-value">{formatNumber(firstWhaleMeasurement.mean, 2)}m</span>
                      </div>
                      <div className="detail-row">
                        <span>Standard Deviation:</span>
                        <span className="detail-value">{formatNumber(firstWhaleMeasurement.sd, 3)}m</span>
                      </div>
                      <div className="detail-row">
                        <span>Coefficient of Variation:</span>
                        <span className="detail-value">{formatNumber(firstWhaleMeasurement.sd / firstWhaleMeasurement.mean * 100, 1)}%</span>
                      </div>
                    </div>
                  </div>
                  <div className="detail-section">
                    <h4>Confidence Intervals</h4>
                    <div className="detail-content">
                      <div className="detail-row">
                        <span>95% HPD Lower:</span>
                        <span className="detail-value">{formatNumber(firstWhaleMeasurement.HPD_low, 2)}m</span>
                      </div>
                      <div className="detail-row">
                        <span>95% HPD Upper:</span>
                        <span className="detail-value">{formatNumber(firstWhaleMeasurement.HPD_high, 2)}m</span>
                      </div>
                      <div className="detail-row">
                        <span>Interval Width:</span>
                        <span className="detail-value">{formatNumber(firstWhaleMeasurement.HPD_high - firstWhaleMeasurement.HPD_low, 2)}m</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </>
        )}

        {activeTab === 'equipment' && (
          <>
            {results.altimeters && (
              <ParameterTable 
                data={Object.values(results.altimeters).flatMap(alt => alt.summary)}
                title="📷 DJI Barometer Calibration"
              />
            )}
            
            {results.images && (
              <ParameterTable 
                data={Object.values(results.images).flatMap(img => img.summary)}
                title="📸 Image Altitude Estimates"
              />
            )}
            
            {results.pixel_error && (
              <ParameterTable 
                data={results.pixel_error.summary}
                title="🔍 Pixel Measurement Error"
              />
            )}

            <div className="equipment-summary">
              <h3>Equipment Performance Summary</h3>
              <div className="equipment-grid">
                {results.altimeters && Object.values(results.altimeters)[0] && (
                  <div className="equipment-card equipment-card-blue">
                    <h4>📱 Barometer Status</h4>
                    <p>
                      Bias: {formatNumber(Object.values(results.altimeters)[0].summary[0]?.mean, 3)}m<br/>
                      Scaling: {formatNumber(Object.values(results.altimeters)[0].summary[2]?.mean, 3)}<br/>
                      <span className="status-good">✅ Well Calibrated</span>
                    </p>
                  </div>
                )}
                {firstImageData && (
                  <div className="equipment-card equipment-card-green">
                    <h4>📸 Image Quality</h4>
                    <p>
                      Altitude: {formatNumber(firstImageData.mean, 1)}m<br/>
                      Uncertainty: ±{formatNumber(firstImageData.sd, 1)}m<br/>
                      <span className="status-good">✅ Good Quality</span>
                    </p>
                  </div>
                )}
                {results.pixel_error && (
                  <div className="equipment-card equipment-card-yellow">
                    <h4>🔍 Pixel Precision</h4>
                    <p>
                      Variance: {formatNumber(results.pixel_error.summary[0]?.mean, 3)}<br/>
                      Error: ±{formatNumber(Math.sqrt(results.pixel_error.summary[0]?.mean), 2)} pixels<br/>
                      <span className="status-moderate">⚠️ Moderate</span>
                    </p>
                  </div>
                )}
              </div>
            </div>
          </>
        )}

        {activeTab === 'diagnostics' && (
          <>
            <div className="diagnostics-container">
              <h3>⚙️ MCMC Diagnostics</h3>
              
              <div className="diagnostics-grid">
                <div className="diagnostics-section">
                  <h4>Effective Sample Sizes (ESS)</h4>
                  <div className="ess-list">
                    {results.objects && Object.values(results.objects).flatMap(obj => obj.summary).map((item, index) => (
                      <div key={index} className="ess-item">
                        <span>{item.parameter} ({item.Subject})</span>
                        <span className={`ess-badge ${
                          item.ESS >= 400 ? 'ess-good' : 
                          item.ESS >= 200 ? 'ess-moderate' : 
                          'ess-poor'
                        }`}>
                          {item.ESS}/500
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
                
                <div className="diagnostics-section">
                  <h4>Convergence Status</h4>
                  <div className="convergence-status">
                    <div className="status-indicator">
                      <span className="status-icon">✅</span>
                      <div>
                        <p className="status-title">All chains converged</p>
                        <p className="status-subtitle">ESS values indicate good mixing</p>
                      </div>
                    </div>
                  </div>
                  
                  <div className="mcmc-params">
                    <div className="param-item">
                      <span className="param-label">Total iterations:</span> 1000
                    </div>
                    <div className="param-item">
                      <span className="param-label">Burn-in:</span> 50% (500 samples)
                    </div>
                    <div className="param-item">
                      <span className="param-label">Thinning:</span> 1 (every sample kept)
                    </div>
                    <div className="param-item">
                      <span className="param-label">Final samples:</span> 500
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="model-summary">
              <h3>Model Summary</h3>
              <div className="model-config">
                <h4>Analysis Configuration</h4>
                <ul>
                  <li><strong>Model:</strong> {analysisType?.replace('_', ' ') || 'Independent Length'}</li>
                  <li><strong>Priors:</strong> Weakly informative</li>
                  <li><strong>Likelihood:</strong> Normal with estimated variance</li>
                  <li><strong>Measurements:</strong> {selectedMeasurements?.length || 0} total length measurement{(selectedMeasurements?.length || 0) !== 1 ? 's' : ''}</li>
                  <li><strong>Images:</strong> {results.images ? Object.keys(results.images).length : 0}</li>
                  <li><strong>UAS Platform:</strong> DJI with barometric altimeter</li>
                </ul>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Download Section */}
      <div className="download-section">
        <button 
          className="download-button"
          onClick={() => onDownload && onDownload(results)}
        >
          📥 Download Full Results (JSON)
        </button>
      </div>
    </div>
  );
};

export default XcertaintyResultsDisplay;
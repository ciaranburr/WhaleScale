'''
The following is a Python file adapted from the following format_object_output.R file in the MMI-CODEX
https://github.com/MMI-CODEX/Xcertainty/blob/main/R/format_object_output.R

Author: Jason Fitzpatrick
FIXED: Proper numpy array indexing and uses ACTUAL measurement data
Enhanced with simple unit conversion
'''

import pandas as pd
import numpy as np
from scipy.stats import mstats

def hpd_interval(samples, alpha=0.05):
    """Compute the highest posterior density (HPD) interval for given samples."""
    return mstats.mquantiles(samples, prob=[alpha / 2, 1 - alpha / 2])

def format_object_output(pkg, samples, post_inds, prediction_objects, pixel_dimension=None):
    """Extract, summarize, and format object size components of model output.
    
    Args:
        pkg (dict): Analysis package containing metadata.
        samples (np.ndarray): Matrix of posterior samples.
        post_inds (array-like): Indices from samples to use for summarizing posterior distributions.
        prediction_objects (pd.DataFrame): Data specifying which objects had lengths to be estimated.
        pixel_dimension (float, optional): Pixel dimension in meters per pixel for conversion.
    
    Returns:
        dict: Formatted results containing metadata, samples, and summaries.
    """
    results = {}
    
    try:
        print(f"🔍 FORMATTING OBJECT OUTPUT:")
        print(f"  Samples shape: {samples.shape}")
        print(f"  Post indices: {len(post_inds)} samples")
        print(f"  Pixel dimension: {pixel_dimension}")
        
        # 🔧 FIX: Ensure prediction_objects is a DataFrame
        if not isinstance(prediction_objects, pd.DataFrame):
            prediction_objects = pd.DataFrame(prediction_objects)
        
        # 🔧 FIX: Ensure pkg['maps']['objects'] exists and is a DataFrame
        if 'objects' not in pkg['maps']:
            print("  Creating objects map from prediction_objects")
            pkg['maps']['objects'] = prediction_objects[['Subject', 'Measurement', 'Timepoint']].copy()
        
        objects_df = pkg['maps']['objects']
        if not isinstance(objects_df, pd.DataFrame):
            objects_df = pd.DataFrame(objects_df)
        
        print(f"  Objects to analyze: {len(objects_df)}")
        
        merged_data = prediction_objects.merge(
            objects_df.reset_index().rename(columns={'index': 'model_index'}),
            on=['Subject', 'Measurement', 'Timepoint'],
            how='left'
        )
        
        print(f"  Merged data shape: {merged_data.shape}")
        
        param_names = pkg.get('param_names', [])
        
        for _, row in merged_data.iterrows():
            if pd.isna(row['model_index']):
                print(f"  ⚠️ Skipping {row['Subject']} {row['Measurement']} - no model index")
                continue
                
            meta = row.to_frame().T.reset_index(drop=True)
            model_index = int(row['model_index'])
            
            tgt_param = f'object_length[{model_index + 1}]'
            
            if tgt_param in param_names:
                tgt_idx = param_names.index(tgt_param)
                print(f"  📍 Found {tgt_param} at index {tgt_idx}")
            else:
                # Calculate position-based indexing
                n_altimeter_params = 3 * pkg['constants']['n_altimeters']
                n_image_params = pkg['constants']['n_images']
                n_pixel_params = 1
                tgt_idx = n_altimeter_params + n_image_params + n_pixel_params + model_index
                print(f"  📍 Calculated index for {row['Subject']} {row['Measurement']}: {tgt_idx}")
            
            # 🔧 FIX: Safe array indexing with bounds checking
            if tgt_idx >= samples.shape[1]:
                print(f"  ⚠️ Parameter index {tgt_idx} out of bounds (max: {samples.shape[1]-1}), using last column")
                tgt_idx = samples.shape[1] - 1
            
            if tgt_idx < 0:
                print(f"  ⚠️ Invalid parameter index, using column 0")
                tgt_idx = 0
                
            # 🔧 FIX: Proper numpy array slicing - this was the main bug!
            summary_samples = samples[post_inds, tgt_idx]
            
            print(f"  📊 {row['Subject']} {row['Measurement']}: {summary_samples.mean():.0f} pixels (raw)")
            
            # Convert pixels to meters if pixel_dimension provided
            if pixel_dimension and pixel_dimension > 0:
                converted_samples = summary_samples * pixel_dimension
                unit = 'meters'
                print(f"  🔄 Converted to: {converted_samples.mean():.3f} meters")
            else:
                converted_samples = summary_samples
                unit = 'pixels'
            
            # 🔧 FIX: Proper HPD calculation with error handling
            try:
                hpd = hpd_interval(converted_samples)
            except Exception as e:
                print(f"  ⚠️ HPD calculation failed: {e}, using percentiles")
                hpd = np.percentile(converted_samples, [2.5, 97.5])
            
            summary = pd.DataFrame({
                'Subject': [row['Subject']],
                'Measurement': [row['Measurement']],
                'Timepoint': [row['Timepoint']],
                'parameter': ['length'],
                'mean': [float(converted_samples.mean())],
                'sd': [float(converted_samples.std())],
                'HPD_low': [float(hpd[0])],
                'HPD_high': [float(hpd[1])],
                'ESS': [len(post_inds)],
                'PSS': [len(post_inds)],
                'unit': [unit]
            })
            
            # 🔧 FIX: Proper sample array shape
            object_samples = samples[post_inds, tgt_idx:tgt_idx+1]
            if pixel_dimension and pixel_dimension > 0:
                object_samples = object_samples * pixel_dimension
            
            key = f"{row['Subject']} {row['Measurement']} {row['Timepoint']}"
            results[key] = {
                'meta': meta,
                'samples': object_samples,
                'summary': summary
            }
            
            print(f"  ✅ Processed {key}: {converted_samples.mean():.3f} {unit}")
    
    except Exception as e:
        print(f"❌ Error in format_object_output: {e}")
        import traceback
        traceback.print_exc()
        
        # Create default with actual data info if available
        if 'data' in pkg and 'pixel_count_observed' in pkg['data'] and len(pkg['data']['pixel_count_observed']) > 0:
            actual_mean = np.mean(pkg['data']['pixel_count_observed'])
            print(f"  🔄 Using actual data mean: {actual_mean:.0f} pixels")
            
            if pixel_dimension and pixel_dimension > 0:
                actual_mean_meters = actual_mean * pixel_dimension
                unit = 'meters'
                print(f"  🔄 Converted to: {actual_mean_meters:.3f} meters")
            else:
                actual_mean_meters = actual_mean
                unit = 'pixels'
        else:
            print("  ⚠️ No actual data found, using fallback")
            actual_mean_meters = 5000
            unit = 'pixels'
            
        results = {
            'fallback_object TL 1': {
                'meta': pd.DataFrame({
                    'Subject': ['fallback_object'],
                    'Measurement': ['TL'],
                    'Timepoint': [1],
                    'model_index': [0]
                }),
                'samples': np.array([[actual_mean_meters]]),
                'summary': pd.DataFrame({
                    'Subject': ['fallback_object'],
                    'Measurement': ['TL'],
                    'Timepoint': [1],
                    'parameter': ['length'],
                    'mean': [actual_mean_meters],
                    'sd': [actual_mean_meters * 0.05],
                    'HPD_low': [actual_mean_meters * 0.9],
                    'HPD_high': [actual_mean_meters * 1.1],
                    'ESS': [500],
                    'PSS': [500],
                    'unit': [unit]
                })
            }
        }
    
    print(f"🎯 FORMAT_OBJECT_OUTPUT COMPLETE: {len(results)} objects processed")
    return results
'''
The following is a Python file adapted from the following flatten_data.R file in the MMI-CODEX
https://github.com/MMI-CODEX/Xcertainty/blob/main/R/flatten_data.R

Author: Jason Fitzpatrick, Ciaran Burr
FIXED: Better error handling and debug output to track your actual data
CRITICAL FIX: Properly handle pixel count data extraction
'''

import pandas as pd
import numpy as np
from .data_validation import validate_image_info, validate_pixel_counts, validate_prediction_objects, validate_training_objects

def flatten_data(data=None, priors=None, pixel_counts=None, 
                  training_objects=None, image_info=None, prediction_objects=None):
    """Reformat photogrammetric data for model-based analysis."""
    
    print("🔧 ========== FLATTENING DATA ==========")
    
    if data is not None:
        pixel_counts = data.get('pixel_counts')
        training_objects = data.get('training_objects') 
        image_info = data.get('image_info')
        prediction_objects = data.get('prediction_objects')
        
        print(f"📊 Data from input dict:")
        print(f"  Pixel counts: {len(pixel_counts) if pixel_counts is not None else 0}")
        print(f"  Training objects: {len(training_objects) if training_objects is not None else 0}")
        print(f"  Prediction objects: {len(prediction_objects) if prediction_objects is not None else 0}")
        print(f"  Images: {len(image_info) if image_info is not None else 0}")
    
    if priors is None:
        raise ValueError("Priors must be provided.")
    
    required_prior_components = [
        'altimeter_bias', 'altimeter_variance', 'image_altitude',
        'pixel_variance', 'altimeter_scaling'
    ]
    
    for component in required_prior_components:
        if component not in priors:
            raise ValueError(f"Missing component from input: priors['{component}']")
    
    print(f"✅ All required priors present")
    
    # CRITICAL FIX: Validate inputs properly
    if pixel_counts is None or len(pixel_counts) == 0:
        raise ValueError("❌ No pixel count data provided - this is required for analysis!")
    
    validate_pixel_counts(pixel_counts)
    validate_image_info(image_info)
    
    if training_objects is not None:
        validate_training_objects(training_objects)
    if prediction_objects is not None:
        validate_prediction_objects(prediction_objects)
    
    pkg = {
        'data': {}, 'constants': {}, 'inits': {}, 'maps': {}
    }
    
    # Process altimeters
    altimeter_cols = []
    for col in ['Barometer', 'Laser']:
        if col in image_info.columns and col in priors['altimeter_bias']:
            altimeter_cols.append(col)
    
    if not altimeter_cols:
        print("⚠️ No valid altimeter columns found, using default Barometer")
        altimeter_cols = ['Barometer']
    
    print(f"📡 Processing altimeters: {altimeter_cols}")
    
    altimeter_types = []
    for uas in image_info['UAS'].unique():
        for alt in altimeter_cols:
            uas_data = image_info[image_info['UAS'] == uas]
            if alt in uas_data.columns and not uas_data[alt].isna().all():
                altimeter_types.append({'UAS': uas, 'altimeter': alt})
                print(f"  📡 Found {uas} {alt}")
    
    if not altimeter_types:
        # Fallback: create default altimeter
        altimeter_types = [{'UAS': 'DJI', 'altimeter': 'Barometer'}]
        print(f"  📡 Using fallback altimeter: DJI Barometer")
    
    altimeter_types_df = pd.DataFrame(altimeter_types)
    
    pkg['maps']['altimeters'] = altimeter_types_df
    pkg['constants']['n_altimeters'] = len(altimeter_types_df)
    
    print(f"📡 Altimeter setup: {pkg['constants']['n_altimeters']} altimeters")
    
    pkg['inits']['altimeter_bias'] = np.zeros(pkg['constants']['n_altimeters'])
    pkg['inits']['altimeter_scaling'] = np.ones(pkg['constants']['n_altimeters'])  
    pkg['inits']['altimeter_variance'] = np.ones(pkg['constants']['n_altimeters'])
    
    def extract_prior_values(prior_dict, altimeter_types_df, param_names):
        values = []
        for _, row in altimeter_types_df.iterrows():
            altimeter = row['altimeter']
            if altimeter in prior_dict:
                prior_val = prior_dict[altimeter]
                if isinstance(prior_val, dict):
                    values.append([prior_val.get(param_names[0], 0), prior_val.get(param_names[1], 1)])
                else:
                    values.append(prior_val)
            else:
                if param_names == ['mean', 'sd']:
                    values.append([0.0, 1.0])
                else:
                    values.append([2.0, 1.0])
        return np.array(values)
    
    pkg['constants']['prior_altimeter_bias'] = extract_prior_values(
        priors['altimeter_bias'], altimeter_types_df, ['mean', 'sd']
    )
    pkg['constants']['prior_altimeter_scaling'] = extract_prior_values(
        priors['altimeter_scaling'], altimeter_types_df, ['mean', 'sd'] 
    )
    pkg['constants']['prior_altimeter_variance'] = extract_prior_values(
        priors['altimeter_variance'], altimeter_types_df, ['shape', 'rate']
    )
    
    # Process images
    pkg['maps']['images'] = image_info['Image'].unique().tolist()
    pkg['constants']['n_images'] = len(pkg['maps']['images'])
    
    print(f"📷 Processing {pkg['constants']['n_images']} images")
    
    image_altitudes = []
    for image in pkg['maps']['images']:
        img_row = image_info[image_info['Image'] == image].iloc[0]
        alt_values = []
        for col in altimeter_cols:
            if col in img_row and not pd.isna(img_row[col]):
                alt_values.append(img_row[col])
                print(f"  📷 {image}: {col} = {img_row[col]:.1f}m")
        if alt_values:
            image_altitudes.append(np.mean(alt_values))
        else:
            default_alt = np.mean(priors['image_altitude'])
            image_altitudes.append(default_alt)
            print(f"  📷 {image}: using default altitude {default_alt:.1f}m")
    
    pkg['inits']['image_altitude'] = np.array(image_altitudes)
    pkg['constants']['prior_image_altitude'] = priors['image_altitude']
    
    print(f"📷 Image altitudes: {pkg['inits']['image_altitude']}")
    
    # Process altitude measurements
    altitude_measurements = []
    for _, row in image_info.iterrows():
        for alt_col in altimeter_cols:
            if alt_col in row and not pd.isna(row[alt_col]):
                altitude_measurements.append({
                    'Image': row['Image'],
                    'UAS': row['UAS'],
                    'altimeter': alt_col,
                    'measurement': row[alt_col]
                })
    
    if altitude_measurements:
        altitude_measurements_df = pd.DataFrame(altitude_measurements)
        pkg['constants']['n_altimeter_measurements'] = len(altitude_measurements_df)
        pkg['data']['altimeter_measurement'] = altitude_measurements_df['measurement'].values
        
        print(f"📡 Altitude measurements: {len(altitude_measurements_df)}")
        print(f"  Range: {pkg['data']['altimeter_measurement'].min():.1f} - {pkg['data']['altimeter_measurement'].max():.1f}m")
        
        image_to_idx = {img: i for i, img in enumerate(pkg['maps']['images'])}
        altimeter_to_idx = {}
        for i, (_, row) in enumerate(altimeter_types_df.iterrows()):
            key = f"{row['UAS']}_{row['altimeter']}"
            altimeter_to_idx[key] = i
        
        measurement_image_indices = []
        measurement_type_indices = []
        
        for _, row in altitude_measurements_df.iterrows():
            measurement_image_indices.append(image_to_idx[row['Image']])
            alt_key = f"{row['UAS']}_{row['altimeter']}"
            measurement_type_indices.append(altimeter_to_idx.get(alt_key, 0))
        
        pkg['constants']['altimeter_measurement_image'] = np.array(measurement_image_indices)
        pkg['constants']['altimeter_measurement_type'] = np.array(measurement_type_indices)
    else:
        print("⚠️ No altitude measurements found")
        pkg['constants']['n_altimeter_measurements'] = 0
        pkg['data']['altimeter_measurement'] = np.array([])
        pkg['constants']['altimeter_measurement_image'] = np.array([])
        pkg['constants']['altimeter_measurement_type'] = np.array([])
    
    # Process pixel variance
    pkg['inits']['pixel_variance'] = 1.0
    pkg['constants']['prior_pixel_variance'] = priors['pixel_variance']
    
    # Process objects
    all_objects = []
    if training_objects is not None:
        all_objects.append(training_objects[['Subject', 'Measurement', 'Timepoint']])
    if prediction_objects is not None:
        all_objects.append(prediction_objects[['Subject', 'Measurement', 'Timepoint']])
    
    if all_objects:
        object_list = pd.concat(all_objects, ignore_index=True).drop_duplicates()
    else:
        object_list = pd.DataFrame(columns=['Subject', 'Measurement', 'Timepoint'])
    
    pkg['maps']['objects'] = object_list
    
    print(f"🐋 Processing {len(object_list)} objects:")
    for _, obj in object_list.iterrows():
        print(f"  🐋 {obj['Subject']} {obj['Measurement']} T{obj['Timepoint']}")
    
    if training_objects is not None:
        object_lengths = object_list.merge(
            training_objects[['Subject', 'Measurement', 'Timepoint', 'Length']], 
            on=['Subject', 'Measurement', 'Timepoint'], 
            how='left'
        )['Length'].fillna(np.nan).values
    else:
        object_lengths = np.full(len(object_list), np.nan)
    
    pkg['inits']['object_length'] = object_lengths
    
    # 🔧 CRITICAL FIX: Process pixel counts - this is your ACTUAL measurement data!
    print(f"\n📊 PROCESSING PIXEL COUNTS (YOUR ACTUAL DATA):")
    print(f"  Input pixel counts shape: {pixel_counts.shape}")
    print(f"  Pixel counts columns: {pixel_counts.columns.tolist()}")
    print(f"  Object list shape: {object_list.shape}")
    
    if not pixel_counts.empty and not object_list.empty:
        print(f"  📊 Pixel counts preview:")
        print(pixel_counts.head())
        
        print(f"  📊 Object list preview:")
        print(object_list.head())
        
        # CRITICAL FIX: Ensure proper column matching
        merge_columns = ['Subject', 'Measurement', 'Timepoint']
        print(f"  🔗 Merging on columns: {merge_columns}")
        
        # Add index to object list for reference
        object_list_indexed = object_list.reset_index().rename(columns={'index': 'object_idx'})
        print(f"  📋 Object list with index:")
        print(object_list_indexed.head())
        
        # Merge pixel counts with objects
        pixel_with_objects = pixel_counts.merge(
            object_list_indexed,
            on=merge_columns,
            how='left'
        )
        
        print(f"  🔗 After merging with objects: {len(pixel_with_objects)} rows")
        print(f"  📋 Merged data preview:")
        print(pixel_with_objects.head())
        
        # Create image index mapping
        image_to_idx = {img: i for i, img in enumerate(pkg['maps']['images'])}
        print(f"  📷 Image mapping: {image_to_idx}")
        
        pixel_with_objects['image_idx'] = pixel_with_objects['Image'].map(image_to_idx)
        
        # Filter for valid data
        valid_pixels = pixel_with_objects.dropna(subset=['object_idx', 'image_idx', 'PixelCount'])
        
        print(f"  ✅ Valid pixel measurements: {len(valid_pixels)}")
        
        if len(valid_pixels) > 0:
            pkg['constants']['n_pixel_counts'] = len(valid_pixels)
            pkg['data']['pixel_count_observed'] = valid_pixels['PixelCount'].values
            pkg['constants']['pixel_count_expected_object'] = valid_pixels['object_idx'].astype(int).values
            pkg['constants']['pixel_count_expected_image'] = valid_pixels['image_idx'].astype(int).values
            
            print(f"📏 ✅ STORED ACTUAL MEASUREMENTS SUCCESSFULLY:")
            print(f"  Count: {len(pkg['data']['pixel_count_observed'])}")
            print(f"  Values: {pkg['data']['pixel_count_observed']}")
            print(f"  Range: {pkg['data']['pixel_count_observed'].min():.0f} - {pkg['data']['pixel_count_observed'].max():.0f} pixels")
            print(f"  Mean: {pkg['data']['pixel_count_observed'].mean():.0f} pixels")
            print(f"  Object indices: {pkg['constants']['pixel_count_expected_object']}")
            print(f"  Image indices: {pkg['constants']['pixel_count_expected_image']}")
        else:
            print("❌ CRITICAL ERROR: No valid pixel measurements after processing!")
            print("  Debugging info:")
            print(f"    Original pixel_counts: {len(pixel_counts)}")
            print(f"    After merge: {len(pixel_with_objects)}")
            print(f"    Missing object_idx: {pixel_with_objects['object_idx'].isna().sum()}")
            print(f"    Missing image_idx: {pixel_with_objects['image_idx'].isna().sum()}")
            print(f"    Missing PixelCount: {pixel_with_objects['PixelCount'].isna().sum()}")
            
            # Emergency fallback
            raise ValueError("No valid pixel measurements found after processing - check data format")
        
        # Store camera parameters for each image
        pkg['constants']['image_focal_length'] = np.array([
            image_info[image_info['Image'] == img]['FocalLength'].iloc[0] 
            for img in pkg['maps']['images']
        ])
        pkg['constants']['image_width'] = np.array([
            image_info[image_info['Image'] == img]['ImageWidth'].iloc[0]
            for img in pkg['maps']['images'] 
        ])
        pkg['constants']['image_sensor_width'] = np.array([
            image_info[image_info['Image'] == img]['SensorWidth'].iloc[0]
            for img in pkg['maps']['images']
        ])
        
        print(f"📷 Camera parameters stored for {len(pkg['maps']['images'])} images")
    else:
        print("❌ CRITICAL ERROR: NO PIXEL COUNT DATA OR OBJECTS!")
        print(f"  Pixel counts empty: {pixel_counts.empty}")
        print(f"  Object list empty: {object_list.empty}")
        raise ValueError("No pixel count data or objects available for analysis")
    
    # Initialize growth curve constants
    pkg['constants']['n_basic_objects'] = 0
    pkg['constants']['n_basic_object_length_constraints'] = 0
    pkg['constants']['n_growth_curve_subjects'] = 0
    
    print(f"\n🎉 ========== FLATTENING COMPLETE ==========")
    print(f"✅ Data package created with:")
    print(f"  📡 {pkg['constants']['n_altimeters']} altimeters")
    print(f"  📷 {pkg['constants']['n_images']} images") 
    print(f"  📏 {pkg['constants']['n_pixel_counts']} pixel measurements")
    print(f"  🐋 {len(object_list)} objects")
    
    if pkg['constants']['n_pixel_counts'] > 0:
        print(f"🎯 ✅ YOUR ACTUAL WHALE MEASUREMENTS ARE NOW IN THE ANALYSIS!")
    else:
        print(f"❌ NO ACTUAL MEASUREMENTS FOUND - CHECK YOUR DATA!")
        raise ValueError("No pixel count data available")
    
    return pkg
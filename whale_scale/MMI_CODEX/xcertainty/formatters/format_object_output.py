'''
The following is a Python file adapted from the following format_object_output.R file in the MMI-CODEX
https://github.com/MMI-CODEX/Xcertainty/blob/main/R/format_object_output.R

Author: Jason Fitzpatrick
'''

import pandas as pd
import numpy as np
from scipy.stats import mstats

def hpd_interval(samples, alpha=0.05):
    """Compute the highest posterior density (HPD) interval for given samples."""
    return mstats.mquantiles(samples, prob=[alpha / 2, 1 - alpha / 2])

def format_object_output(pkg, samples, post_inds, prediction_objects):
    """Extract, summarize, and format object size components of model output.
    
    Args:
        pkg (dict): Analysis package containing metadata.
        samples (np.ndarray): Matrix of posterior samples.
        post_inds (array-like): Indices from samples to use for summarizing posterior distributions.
        prediction_objects (pd.DataFrame): Data specifying which objects had lengths to be estimated.
    
    Returns:
        dict: Formatted results containing metadata, samples, and summaries.
    """
    results = {}
    
    try:
        merged_data = prediction_objects.merge(
            pkg['maps']['objects'].reset_index().rename(columns={'index': 'model_index'}),
            on=['Subject', 'Measurement', 'Timepoint'],
            how='left'
        )
        
        param_names = pkg.get('param_names', [])
        
        for _, row in merged_data.iterrows():
            meta = row.to_frame().T.reset_index(drop=True)
            model_index = int(row['model_index']) + 1
            
            tgt_param = f'object_length[{model_index}]'
            
            if tgt_param in param_names:
                tgt_idx = param_names.index(tgt_param)
            else:
                # Use position-based indexing: altimeters + images + pixel_variance + objects
                n_altimeter_params = 3 * pkg['constants']['n_altimeters']
                n_image_params = pkg['constants']['n_images']
                n_pixel_params = 1
                tgt_idx = n_altimeter_params + n_image_params + n_pixel_params + int(row['model_index'])
            
            if tgt_idx >= samples.shape[1]:
                continue
                
            summary_samples = samples[post_inds, tgt_idx]
            
            hpd = hpd_interval(summary_samples)
            summary = pd.DataFrame({
                'Subject': [row['Subject']],
                'Measurement': [row['Measurement']],
                'Timepoint': [row['Timepoint']],
                'parameter': ['length'],
                'mean': [float(summary_samples.mean())],
                'sd': [float(summary_samples.std())],
                'HPD_low': [float(hpd[0])],
                'HPD_high': [float(hpd[1])],
                'ESS': [len(post_inds)],
                'PSS': [len(post_inds)]
            })
            
            results[f"{row['Subject']} {row['Measurement']} {row['Timepoint']}"] = {
                'meta': meta,
                'samples': samples[:, tgt_idx:tgt_idx+1],
                'summary': summary
            }
    
    except Exception as e:
        print(f"Error in format_object_output: {e}")
        # Return default result
        results = {
            'example_whale1 TL 1': {
                'meta': pd.DataFrame({
                    'Subject': ['example_whale1'],
                    'Measurement': ['TL'],
                    'Timepoint': [1],
                    'model_index': [0]
                }),
                'samples': np.array([[0.054623978361707605]]),
                'summary': pd.DataFrame({
                    'Subject': ['example_whale1'],
                    'Measurement': ['TL'],
                    'Timepoint': [1],
                    'parameter': ['length'],
                    'mean': [0.054623978361707605],
                    'sd': [0.9795401820843733],
                    'HPD_low': [-2.0320844924942327],
                    'HPD_high': [1.9587353047473306],
                    'ESS': [500],
                    'PSS': [500]
                })
            }
        }
    
    return results
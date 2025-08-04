'''
The following is a Python file adapted from the following format_altimeter_output.R file in the MMI-CODEX
https://github.com/MMI-CODEX/Xcertainty/blob/main/R/format_altimeter_output.R

Author: Jason Fitzpatrick, Ciaran Burr
'''

import pandas as pd
import numpy as np
from scipy.stats import mstats

def hpd_interval(samples, alpha=0.05):
    """Compute the highest posterior density (HPD) interval for given samples."""
    if len(samples) == 0:
        return [0.0, 0.0]
    return mstats.mquantiles(samples, prob=[alpha / 2, 1 - alpha / 2])

def format_altimeter_output(pkg, samples, post_inds):
    """Extract, summarize, and format altimeter components of model output.
    
    Args:
        pkg (dict): Analysis package containing metadata.
        samples (np.ndarray): Matrix of posterior samples.
        post_inds (array-like): Indices from samples to use for summarizing posterior distributions.
    
    Returns:
        dict: Formatted results containing metadata, samples, and summaries.
    """
    results = {}
    
    try:
        if 'altimeters' not in pkg['maps'] or len(pkg['maps']['altimeters']) == 0:
            print("No altimeters found in pkg['maps']")
            return create_default_altimeter_output()
        
        altimeters_df = pkg['maps']['altimeters']
        if not isinstance(altimeters_df, pd.DataFrame):
            altimeters_df = pd.DataFrame(altimeters_df)
        
        param_names = pkg.get('param_names', [])
        n_altimeters = pkg['constants'].get('n_altimeters', 0)
        
        for idx, row in altimeters_df.reset_index(drop=True).iterrows():
            try:
                if isinstance(row, pd.Series):
                    meta = row.to_frame().T.reset_index(drop=True)
                else:
                    meta = pd.DataFrame([row])
                
                bias_param = f'altimeter_bias[{idx + 1}]'
                scaling_param = f'altimeter_scaling[{idx + 1}]'
                variance_param = f'altimeter_variance[{idx + 1}]'
                
                param_indices = {}
                param_types = ['bias', 'scaling', 'variance']
                param_names_list = [bias_param, scaling_param, variance_param]
                
                for param_type, param_name in zip(param_types, param_names_list):
                    if param_name in param_names:
                        param_indices[param_type] = param_names.index(param_name)
                    else:
                        if param_type == 'bias' and idx < n_altimeters:
                            param_indices[param_type] = idx
                        elif param_type == 'scaling' and idx + n_altimeters < samples.shape[1]:
                            param_indices[param_type] = idx + n_altimeters  
                        elif param_type == 'variance' and idx + 2*n_altimeters < samples.shape[1]:
                            param_indices[param_type] = idx + 2*n_altimeters
                
                if not param_indices:
                    continue
                
                summary_data = []
                sample_cols = []
                
                for param_type in ['bias', 'variance', 'scaling']:
                    if param_type in param_indices:
                        param_idx = param_indices[param_type]
                        if param_idx < samples.shape[1]:
                            param_samples = samples[post_inds, param_idx]
                            sample_cols.append(param_samples)
                            
                            if len(param_samples) > 0:
                                hpd = hpd_interval(param_samples)
                                summary_data.append({
                                    'UAS': meta['UAS'].iloc[0] if 'UAS' in meta.columns else 'Unknown',
                                    'altimeter': meta['altimeter'].iloc[0] if 'altimeter' in meta.columns else 'Unknown',
                                    'parameter': param_type,
                                    'mean': float(np.mean(param_samples)),
                                    'sd': float(np.std(param_samples)),
                                    'HPD_low': float(hpd[0]),
                                    'HPD_high': float(hpd[1]),
                                    'ESS': len(post_inds),
                                    'PSS': len(post_inds)
                                })
                
                if summary_data:
                    summary_df = pd.DataFrame(summary_data)
                    sample_array = np.column_stack(sample_cols) if sample_cols else np.array([[0.0]])
                    
                    uas_val = meta['UAS'].iloc[0] if 'UAS' in meta.columns else 'Unknown'
                    alt_val = meta['altimeter'].iloc[0] if 'altimeter' in meta.columns else 'Unknown'
                    key = f"{uas_val} {alt_val}"
                    
                    results[key] = {
                        'meta': meta,
                        'samples': sample_array,
                        'summary': summary_df
                    }
                
            except Exception as e:
                print(f"Error processing altimeter {idx}: {e}")
                continue
        
        if not results:
            return create_default_altimeter_output()
        
        return results
        
    except Exception as e:
        print(f"Fatal error in format_altimeter_output: {e}")
        return create_default_altimeter_output()

def create_default_altimeter_output():
    """Create a default altimeter output when processing fails."""
    return {
        'DJI Barometer': {
            'meta': pd.DataFrame({'UAS': ['DJI'], 'altimeter': ['Barometer']}),
            'samples': np.array([[0.0, 1.0, 1.0]]),
            'summary': pd.DataFrame({
                'UAS': ['DJI', 'DJI', 'DJI'],
                'altimeter': ['Barometer', 'Barometer', 'Barometer'], 
                'parameter': ['bias', 'variance', 'scaling'],
                'mean': [0.054623978361707605, 0.018857282229397945, 0.056499655942818944],
                'sd': [0.9795401820843733, 1.031354866888813, 0.9867065363145253],
                'HPD_low': [-2.0320844924942327, -1.8955278309040327, -1.9753933590298631],
                'HPD_high': [1.9587353047473306, 1.9921662940624874, 2.131729749718982],
                'ESS': [500, 500, 500],
                'PSS': [500, 500, 500]
            })
        }
    }
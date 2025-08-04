'''
The following is a Python file adapted from the following extract_summaries.R file in the MMI-CODEX
https://github.com/MMI-CODEX/Xcertainty/blob/main/R/extract_summaries.R

Author: Jason Fitzpatrick, Ciaran Burr
'''

import pandas as pd

def extract_summaries(model_output):
    """Recursive function to combine summary objects from other formatting functions.
    
    Args:
        model_output (dict): Collection of MCMC output formatted using functions such as
                            format_altimeter_output, format_image_output, etc.
    
    Returns:
        pd.DataFrame: Combined summary dataframe.
    """
    summaries = []
    
    def extract_from_component(component, component_name=""):
        if component is None:
            return []
        
        if isinstance(component, pd.DataFrame):
            df = component.copy()
            if 'component' not in df.columns and component_name:
                df['component'] = component_name
            return [df]
        
        if isinstance(component, dict):
            extracted = []
            
            if 'summary' in component and component['summary'] is not None:
                summary_df = component['summary']
                if isinstance(summary_df, pd.DataFrame):
                    summary_df = summary_df.copy()
                    if 'component' not in summary_df.columns and component_name:
                        summary_df['component'] = component_name
                    extracted.append(summary_df)
                elif isinstance(summary_df, dict):
                    try:
                        summary_df = pd.DataFrame([summary_df])
                        if 'component' not in summary_df.columns and component_name:
                            summary_df['component'] = component_name
                        extracted.append(summary_df)
                    except:
                        pass
            
            skip_keys = {'summary', 'samples', 'meta'}
            for key, value in component.items():
                if key not in skip_keys:
                    sub_component_name = f"{component_name}.{key}" if component_name else key
                    extracted.extend(extract_from_component(value, sub_component_name))
            
            return extracted
        
        return []
    
    if isinstance(model_output, dict):
        for component_name, component_data in model_output.items():
            summaries.extend(extract_from_component(component_data, component_name))
    else:
        summaries.extend(extract_from_component(model_output))
    
    if summaries:
        try:
            all_columns = set()
            for df in summaries:
                if isinstance(df, pd.DataFrame):
                    all_columns.update(df.columns)
            
            standardized_summaries = []
            for df in summaries:
                if isinstance(df, pd.DataFrame) and not df.empty:
                    df_copy = df.copy()
                    for col in all_columns:
                        if col not in df_copy.columns:
                            df_copy[col] = None
                    standardized_summaries.append(df_copy)
            
            if standardized_summaries:
                combined_df = pd.concat(standardized_summaries, ignore_index=True)
                
                numeric_columns = ['mean', 'sd', 'HPD_low', 'HPD_high', 'ESS', 'PSS', 'Timepoint']
                for col in numeric_columns:
                    if col in combined_df.columns:
                        combined_df[col] = pd.to_numeric(combined_df[col], errors='coerce')
                
                string_columns = ['UAS', 'altimeter', 'parameter', 'Image', 'Subject', 'Measurement', 'component']
                for col in string_columns:
                    if col in combined_df.columns:
                        combined_df[col] = combined_df[col].astype(str)
                
                standard_columns = {
                    'UAS': None,
                    'altimeter': None, 
                    'parameter': 'unknown',
                    'mean': 0.0,
                    'sd': 1.0,
                    'HPD_low': -1.0,
                    'HPD_high': 1.0,
                    'ESS': 100,
                    'PSS': 100,
                    'Image': None,
                    'error': None,
                    'Subject': None,
                    'Measurement': None,
                    'Timepoint': None
                }
                
                for col, default_val in standard_columns.items():
                    if col not in combined_df.columns:
                        combined_df[col] = default_val
                
                return combined_df
            else:
                return pd.DataFrame()
        except:
            return pd.DataFrame()
    else:
        return pd.DataFrame()
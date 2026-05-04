import os
import numpy as np
import pandas as pd
from flask import Flask, render_template, jsonify
from scipy import stats

app = Flask(__name__)

# Load and clean data
DATA_PATH = os.path.join(os.path.dirname(__file__), 'data', 'data_pca.csv')

try:
    df = pd.read_csv(DATA_PATH)
    # Clean coordinates and PRS for map and stats
    df['Lat.'] = pd.to_numeric(df['Lat.'], errors='coerce')
    df['Long.'] = pd.to_numeric(df['Long.'], errors='coerce')
    df['PRS_Normalizado'] = pd.to_numeric(df['PRS_Normalizado'], errors='coerce')
    if 'Age at Death from physical anthropology' in df.columns:
        df['Age at Death'] = df['Age at Death from physical anthropology']
    else:
        df['Age at Death'] = 'Unknown'
except Exception as e:
    print(f"Error loading data: {e}")
    df = pd.DataFrame()

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/map_data')
def map_data():
    if df.empty:
        return jsonify({'type': 'FeatureCollection', 'features': []})
        
    # Filter rows with valid coordinates
    map_df = df.dropna(subset=['Lat.', 'Long.'])
    # Replace NaN with None so it becomes null in JSON
    map_df = map_df.replace({np.nan: None})
    
    features = []
    for _, row in map_df.iterrows():
        features.append({
            'type': 'Feature',
            'geometry': {
                'type': 'Point',
                'coordinates': [row['Long.'], row['Lat.']]
            },
            'properties': {
                'id': row.get('Genetic ID', 'Unknown'),
                'period': row.get('Período Histórico', 'Unknown'),
                'continent': row.get('Continente', 'Unknown'),
                'prs': row.get('PRS_Normalizado', None),
                'age': row.get('Age at Death', 'Unknown'),
                'sex': row.get('Molecular Sex', 'Unknown')
            }
        })
    return jsonify({'type': 'FeatureCollection', 'features': features})

@app.route('/api/stats_continent')
def stats_continent():
    if df.empty:
        return jsonify({'data': {}, 'test': 'N/A', 'statistic': 0, 'p_value': 1.0})
        
    # PRS by continent
    clean_df = df.dropna(subset=['Continente', 'PRS_Normalizado'])
    continents = clean_df['Continente'].unique()
    
    data = {}
    groups = []
    for cont in continents:
        vals = clean_df[clean_df['Continente'] == cont]['PRS_Normalizado'].tolist()
        if len(vals) > 0:
            data[cont] = vals
            groups.append(vals)
        
    # Kruskal-Wallis test (non-parametric ANOVA)
    if len(groups) > 1:
        stat, p_val = stats.kruskal(*groups)
    else:
        stat, p_val = 0, 1.0
        
    return jsonify({
        'data': data,
        'test': 'Kruskal-Wallis ANOVA',
        'statistic': float(stat),
        'p_value': float(p_val)
    })

@app.route('/api/stats_period')
def stats_period():
    if df.empty:
        return jsonify({'data': {}, 'test': 'N/A', 'statistic': 0, 'p_value': 1.0})
        
    # PRS by period
    clean_df = df.dropna(subset=['Período Histórico', 'PRS_Normalizado'])
    periods = clean_df['Período Histórico'].unique()
    
    data = {}
    groups = []
    for p in periods:
        vals = clean_df[clean_df['Período Histórico'] == p]['PRS_Normalizado'].tolist()
        if len(vals) > 0:
            data[p] = vals
            groups.append(vals)
        
    # Kruskal-Wallis test
    if len(groups) > 1:
        stat, p_val = stats.kruskal(*groups)
    else:
        stat, p_val = 0, 1.0
        
    return jsonify({
        'data': data,
        'test': 'Kruskal-Wallis ANOVA',
        'statistic': float(stat),
        'p_value': float(p_val)
    })

@app.route('/api/eda_data')
def eda_data():
    if df.empty:
        return jsonify({})
        
    # Continent counts
    continent_counts = df['Continente'].value_counts().to_dict()
    
    # Period counts
    period_counts = df['Período Histórico'].value_counts().to_dict()
    
    # Sex counts
    sex_counts = df['Molecular Sex'].value_counts().to_dict()
    
    # Coverage
    cov_col = '1240k coverage (taken from original pulldown where possible)'
    if cov_col in df.columns:
        cov_data = pd.to_numeric(df[cov_col], errors='coerce').dropna().tolist()
    else:
        cov_data = []
        
    # Age at Death
    age_col = 'Age at Death from physical anthropology'
    if age_col in df.columns:
        # replace common missing value indicators with 'Unknown'
        df[age_col] = df[age_col].replace({'..': 'Unknown', np.nan: 'Unknown'})
        # Count the occurrences and exclude "Unknown" or keep it, let's keep it to see data quality
        age_counts = df[age_col].value_counts().head(15).to_dict() # Top 15 categories since it might be messy
    else:
        age_counts = {}
        
    # Haplogroups
    mt_col = 'mtDNA haplogroup if >2x or published'
    y_col = 'Y haplogroup (manual curation in ISOGG format)'
    
    if mt_col in df.columns:
        # Filter out '..'
        mt_df = df[df[mt_col] != '..']
        mt_counts = mt_df[mt_col].value_counts().head(10).to_dict()
    else:
        mt_counts = {}
        
    if y_col in df.columns:
        y_df = df[df[y_col] != '..']
        y_counts = y_df[y_col].value_counts().head(10).to_dict()
    else:
        y_counts = {}

    return jsonify({
        'continent': continent_counts,
        'period': period_counts,
        'sex': sex_counts,
        'coverage': cov_data,
        'age': age_counts,
        'mt_haplogroup': mt_counts,
        'y_haplogroup': y_counts
    })

if __name__ == '__main__':
    app.run(debug=True, port=5000)

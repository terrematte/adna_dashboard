document.addEventListener('DOMContentLoaded', () => {
    initMap();
    loadContinentStats();
    loadPeriodStats();
    loadEdaStats();
});

let map;

// Color palette for periods
const periodColors = {
    'Paleolítico': '#ef4444',
    'Mesolítico': '#f97316',
    'Neolítico': '#eab308',
    'Pós-Neolítico': '#3b82f6',
    'default': '#8b5cf6'
};

function initMap() {
    map = L.map('map').setView([20, 0], 2);
    L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
        attribution: '&copy; <a href="https://carto.com/attributions">CARTO</a>',
        subdomains: 'abcd',
        maxZoom: 19
    }).addTo(map);

    fetch('/api/map_data')
        .then(response => response.json())
        .then(data => {
            L.geoJSON(data, {
                pointToLayer: function (feature, latlng) {
                    const period = feature.properties.period;
                    const color = periodColors[period] || periodColors['default'];
                    
                    const geojsonMarkerOptions = {
                        radius: 5,
                        fillColor: color,
                        color: "#fff",
                        weight: 1,
                        opacity: 1,
                        fillOpacity: 0.8
                    };
                    
                    const marker = L.circleMarker(latlng, geojsonMarkerOptions);
                    
                    // Tooltip content
                    const prs = feature.properties.prs !== null ? feature.properties.prs.toFixed(3) : 'N/A';
                    const tooltipContent = `
                        <strong>ID:</strong> ${feature.properties.id}<br>
                        <strong>Period:</strong> ${period}<br>
                        <strong>Continent:</strong> ${feature.properties.continent}<br>
                        <strong>Norm. PRS:</strong> ${prs}
                    `;
                    marker.bindTooltip(tooltipContent);
                    return marker;
                }
            }).addTo(map);
        })
        .catch(err => console.error("Error loading map data:", err));
}

function loadContinentStats() {
    fetch('/api/stats_continent')
        .then(res => res.json())
        .then(data => {
            renderBoxplot('continent-plot', data.data, 'Continent', 'Normalized PRS');
            renderStats('continent-stats', data);
        })
        .catch(err => console.error("Error loading continent stats:", err));
}

function loadPeriodStats() {
    fetch('/api/stats_period')
        .then(res => res.json())
        .then(data => {
            renderBoxplot('period-plot', data.data, 'Historical Period', 'Normalized PRS');
            renderStats('period-stats', data);
        })
        .catch(err => console.error("Error loading period stats:", err));
}

function renderBoxplot(elementId, groupedData, xLabel, yLabel) {
    const traces = [];
    
    for (const [group, values] of Object.entries(groupedData)) {
        traces.push({
            y: values,
            type: 'box',
            name: group,
            boxpoints: 'all',
            jitter: 0.3,
            pointpos: -1.8,
            marker: { size: 4 }
        });
    }
    
    const layout = {
        paper_bgcolor: 'rgba(0,0,0,0)',
        plot_bgcolor: 'rgba(0,0,0,0)',
        font: { color: '#e2e8f0', family: 'Inter' },
        margin: { t: 20, r: 20, b: 60, l: 60 },
        xaxis: { title: xLabel, gridcolor: 'rgba(255,255,255,0.1)' },
        yaxis: { title: yLabel, gridcolor: 'rgba(255,255,255,0.1)' },
        showlegend: false
    };
    
    Plotly.newPlot(elementId, traces, layout, {responsive: true});
}

function renderStats(elementId, statsData) {
    const el = document.getElementById(elementId);
    let html = `<strong>Statistical Test:</strong> ${statsData.test}<br>`;
    html += `<strong>Statistic (H):</strong> ${statsData.statistic.toFixed(4)}<br>`;
    
    const pval = statsData.p_value;
    const pvalStr = pval < 0.001 ? '< 0.001' : pval.toFixed(4);
    
    let sigColor = pval < 0.05 ? '#34d399' : '#f87171';
    html += `<strong>P-value:</strong> <span style="color:${sigColor}">${pvalStr}</span>`;
    
    if (pval < 0.05) {
        html += `<br><span style="font-size:0.9em;color:#94a3b8">Significant differences found between groups (alpha = 0.05).</span>`;
    } else {
        html += `<br><span style="font-size:0.9em;color:#94a3b8">No significant differences found between groups (alpha = 0.05).</span>`;
    }
    
    el.innerHTML = html;
}

function loadEdaStats() {
    fetch('/api/eda_data')
        .then(res => res.json())
        .then(data => {
            if (Object.keys(data).length === 0) return;
            
            // 1. Continent
            renderBarChart('eda-continent', data.continent, 'Samples by Continent');
            
            // 2. Period
            renderPieChart('eda-period', data.period, 'Samples by Historical Period');
            
            // 3. Sex
            renderPieChart('eda-sex', data.sex, 'Molecular Sex Distribution');
            
            // 4. Coverage (Histogram)
            renderHistogram('eda-coverage', data.coverage, '1240k Coverage Distribution');
            
            // 5. Age
            renderBarChart('eda-age', data.age, 'Age at Death Distribution (Top 15)');
            
            // 6. mt Haplogroup
            renderBarChart('eda-mt', data.mt_haplogroup, 'Top 10 mtDNA Haplogroups');
            
            // 7. Y Haplogroup
            renderBarChart('eda-y', data.y_haplogroup, 'Top 10 Y Haplogroups');
        })
        .catch(err => console.error("Error loading EDA data:", err));
}

function renderBarChart(elementId, dataObj, title) {
    const x = Object.keys(dataObj);
    const y = Object.values(dataObj);
    
    const trace = {
        x: x,
        y: y,
        type: 'bar',
        marker: { color: '#38bdf8' }
    };
    
    const layout = {
        title: { text: title, font: { color: '#e2e8f0', family: 'Inter', size: 16 } },
        paper_bgcolor: 'rgba(0,0,0,0)',
        plot_bgcolor: 'rgba(0,0,0,0)',
        font: { color: '#e2e8f0', family: 'Inter' },
        margin: { t: 40, r: 20, b: 60, l: 40 },
        xaxis: { gridcolor: 'rgba(255,255,255,0.1)' },
        yaxis: { gridcolor: 'rgba(255,255,255,0.1)' }
    };
    
    Plotly.newPlot(elementId, [trace], layout, {responsive: true});
}

function renderPieChart(elementId, dataObj, title) {
    const labels = Object.keys(dataObj);
    const values = Object.values(dataObj);
    
    const trace = {
        labels: labels,
        values: values,
        type: 'pie',
        textinfo: 'label+percent',
        insidetextorientation: 'radial'
    };
    
    const layout = {
        title: { text: title, font: { color: '#e2e8f0', family: 'Inter', size: 16 } },
        paper_bgcolor: 'rgba(0,0,0,0)',
        plot_bgcolor: 'rgba(0,0,0,0)',
        font: { color: '#e2e8f0', family: 'Inter' },
        margin: { t: 40, r: 20, b: 20, l: 20 },
        showlegend: false
    };
    
    Plotly.newPlot(elementId, [trace], layout, {responsive: true});
}

function renderHistogram(elementId, valuesArray, title) {
    const trace = {
        x: valuesArray,
        type: 'histogram',
        marker: { color: '#8b5cf6' },
        opacity: 0.7
    };
    
    const layout = {
        title: { text: title, font: { color: '#e2e8f0', family: 'Inter', size: 16 } },
        paper_bgcolor: 'rgba(0,0,0,0)',
        plot_bgcolor: 'rgba(0,0,0,0)',
        font: { color: '#e2e8f0', family: 'Inter' },
        margin: { t: 40, r: 20, b: 40, l: 40 },
        xaxis: { gridcolor: 'rgba(255,255,255,0.1)' },
        yaxis: { gridcolor: 'rgba(255,255,255,0.1)' }
    };
    
    Plotly.newPlot(elementId, [trace], layout, {responsive: true});
}

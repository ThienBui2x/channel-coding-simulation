import { EbNO } from './home-config.js'
import { dataCache } from './home-config.js'

export function plotSelectedData(dataNew, dataCacheKeys) {
    const traces = [];

    // Add selected cached Data to traces (if available)
    if(dataCacheKeys.length != 0) {
        dataCacheKeys.forEach(key => {
            const p_err = dataCache[key].data;
            const stepVal = dataCache[key].steps;

            if (!p_err) return;

            const {x, y} = getPlotData(p_err, stepVal);
            const trace = addPlotData(x, y, key);
            traces.push(trace);
        });        
    } else { // Add new Data to traces
        const {x, y} = getPlotData(dataNew.data, dataNew.steps);
        const trace = addPlotData(x, y, dataNew.name);
        traces.push(trace);
    }
    
    const layout = getPlotLayout();
    Plotly.newPlot("graph", traces, layout);
}

export function getPlotData(p_err, stepVal) {
    const EbN0_res = stepVal;   
    const y = [];
    
    // Extract valid y values
    for (let i = 0; i < p_err.size(); i++) {
        const v = p_err.get(i);
        if (v === 0) break;
        y.push(v);
    }

    const numPoints = y.length;

    // Construct x-axis
    const x = [];
    const step = (EbNO.max - EbNO.min) / EbN0_res;

    for (let i = 0; i < numPoints; i++) {
        x.push(EbNO.min + i * step);
    }

    return { x, y };
}

export function addPlotData(x, y, name) {
    const trace = {
        x: x,
        y: y,
        mode: 'lines',
        type: 'scatter',
        name: name
    };
    return trace;
}

export function getPlotLayout() {
    const layout = {
        xaxis: {
            title: 'Eb/N0 (dB)',
            range: [EbNO.min, EbNO.max]
        },
        yaxis: {
            title: 'BER',
            type: 'log',
            tickformat: ".0e"
        }
    };
    return layout;
}
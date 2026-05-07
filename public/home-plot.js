import { EbNO } from './home-config.js'
import { dataCache, currTrace } from './home-config.js'

export function plotSelectedData(dataNew, dataCacheKeys) {
    const traces = [];
    clearCurrTraces();
    // Add selected cached Data to traces (if available)
    if(dataCacheKeys.length != 0) {
        dataCacheKeys.forEach(key => {
            traces.push(...addToTraces(dataCache[key]));
        });        
    } else { // Add new Data to traces
        traces.push(...addToTraces(dataNew));
    }
    Plotly.newPlot("graph", traces, getPlotLayout());
}

export function updateCurrPlot(bitErrStatus, wordErrStatus) {
    // Change the visibility of current traces
    currTrace.bitErr.traces.forEach(t => {
        t.visible = bitErrStatus;
    });  
    currTrace.wordErr.traces.forEach(t => {
        t.visible = wordErrStatus;
    });  
    
    // The '...' indicate a flat array [trace, trace, trace, trace]
    // Otherwise, we receive with [ [trace, trace], [trace, trace] ]
    const traces = [
        ...currTrace.bitErr.traces,
        ...currTrace.wordErr.traces
    ];
    Plotly.react("graph", traces, getPlotLayout());
}

export function addToTraces(dataBase) {
    const traces = [];

    for (const errKey in dataBase.data) {
        const p_err = dataBase.data[errKey]; 

        if (p_err.value == null) continue;

        const {x, y} = getPlotData(p_err.value, dataBase.steps);
        const trace = addPlotData(x, y, p_err.name);
        traces.push(trace);

        // Overwrite the current Traces
        currTrace[errKey].traces.push(trace);
    }
    return traces;
}

export function clearCurrTraces() {
    for (const errKey in currTrace) {
        currTrace[errKey].traces = [];
    }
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
        },
        showlegend: true
    };
    return layout;
}
import { Type, Config, dataCache, currTrace } from './home-config.js'

export function updateCurrPlot(status) {
    /* Change the visibility of current traces */
    currTrace.VI_dec.bitErr.traces.forEach(t => {
        t.visible = (status.VIdec && status.bitErr);
    }); 
    currTrace.BD_dec.bitErr.traces.forEach(t => {
        t.visible = (status.BDdec && status.bitErr);
    }); 
    currTrace.BCJR_dec.bitErr.traces.forEach(t => {
        t.visible = (status.BCJRdec && status.bitErr);
    });  
    currTrace.RM_dec.bitErr.traces.forEach(t => {
        t.visible = (status.RMdec && status.bitErr);
    });  
    currTrace.BP_dec.bitErr.traces.forEach(t => {
        t.visible = (status.BPdec && status.bitErr);
    });               
    /* Uncoded Bit-Error is only applicable when Bit-Error is selected */
    currTrace.uncodedBitErr.traces.forEach(t => {
        t.visible = (status.bitErr === true) ? status.uncoded : false;
    });  
    currTrace.VI_dec.wordErr.traces.forEach(t => {
        t.visible = (status.VIdec && status.wordErr);
    }); 
    currTrace.BD_dec.wordErr.traces.forEach(t => {
        t.visible = (status.BDdec && status.wordErr);
    }); 
    currTrace.BCJR_dec.wordErr.traces.forEach(t => {
        t.visible = (status.BCJRdec && status.wordErr);
    }); 
    currTrace.RM_dec.wordErr.traces.forEach(t => {
        t.visible = (status.RMdec && status.wordErr);
    });  
    currTrace.BP_dec.wordErr.traces.forEach(t => {
        t.visible = (status.BPdec && status.wordErr);
    });         
    /* Shannon Limit is only applicable when Word-Error is selected */
    currTrace.ShannonLimit.traces.forEach(t => {
        t.visible = (status.wordErr === true) ? status.Shannon : false;
    }); 
    currTrace.VI_dec.wordFail.traces.forEach(t => {
        t.visible = (status.VIdec && status.wordFail);
    }); 
    currTrace.BD_dec.wordFail.traces.forEach(t => {
        t.visible = (status.BDdec && status.wordFail);
    }); 
    currTrace.BCJR_dec.wordFail.traces.forEach(t => {
        t.visible = (status.BCJRdec && status.wordFail);
    }); 
    currTrace.RM_dec.wordFail.traces.forEach(t => {
        t.visible = (status.RMdec && status.wordFail);
    });  
    currTrace.BP_dec.wordFail.traces.forEach(t => {
        t.visible = (status.BPdec && status.wordFail);
    });      
    
    /* The '...' indicate a flat array [trace, trace, trace, trace]
     * Otherwise, we receive with [ [trace, trace], [trace, trace] ] 
     */
    const traces = [
        ...currTrace.uncodedBitErr.traces,
        ...currTrace.VI_dec.bitErr.traces,
        ...currTrace.BD_dec.bitErr.traces,
        ...currTrace.BCJR_dec.bitErr.traces,   
        ...currTrace.RM_dec.bitErr.traces,  
        ...currTrace.BP_dec.bitErr.traces,     
        ...currTrace.VI_dec.wordErr.traces,
        ...currTrace.BD_dec.wordErr.traces,
        ...currTrace.BCJR_dec.wordErr.traces,  
        ...currTrace.RM_dec.wordErr.traces,   
        ...currTrace.BP_dec.wordErr.traces,    
        ...currTrace.VI_dec.wordFail.traces,
        ...currTrace.BD_dec.wordFail.traces,
        ...currTrace.BCJR_dec.wordFail.traces,  
        ...currTrace.RM_dec.wordFail.traces,   
        ...currTrace.BP_dec.wordFail.traces,           
        ...currTrace.ShannonLimit.traces
    ];
    Plotly.react("graph", traces, getPlotLayout());
}

export function plotSelectedData(dataNew, dataCacheKeys) {
    const traces = [];
    clearCurrTraces();

    /* Add Uncoded plot data */
    traces.push(...addUndocedToTraces());
    /* Add selected cached Data to traces (if available) */
    if(dataCacheKeys.length != 0) {
        dataCacheKeys.forEach(key => {
            traces.push(...addToTraces(dataCache[key]));
        });  
    /* Add new Data to traces */   
    } else { 
        traces.push(...addToTraces(dataNew));
    }
    
    Plotly.newPlot("graph", traces, getPlotLayout());
}

function addToTraces(dataBase) {
    const traces = [];

    /* Add Bit-Error and Word-Error Curve */
    for (const errKey of Type.errors) {
        const p_err = dataBase[errKey]; 

        if (p_err.value == null) continue;

        const {x, y} = getPlotData(dataBase, p_err.value);
        const trace = addPlotData(x, y, p_err.name, p_err.color, p_err.lineType);
        traces.push(trace);

        /* Overwrite the current Traces */
        currTrace[dataBase.decType][errKey].traces.push(trace);
    }

    /* Add Shannon-Limit Curve */
    const color = dataBase.wordErr.color;
    const {x, y} = getShannonLimit(dataBase);
    const trace = addPlotData(x, y, "", color, 'dashdot');
    traces.push(trace);
    currTrace.ShannonLimit.traces.push(trace);

    return traces;
}

function clearCurrTraces() {
    for (const key in currTrace) {
        const node = currTrace[key];

        for (const subKey in node) {
            if (node[subKey]?.traces) {
                node[subKey].traces = [];
            } else {
                currTrace[key].traces = [];
            }
        }
    }
}

export function getPlotData(db, PerrArr) {
    const y = []; 
    /* Extract valid y values */
    for (const perr of PerrArr) {
        if (perr === 0) break;
        y.push(perr);
    }

    const numPoints = y.length;

    /* Construct x-axis */
    const x = [];

    for (let i = 0; i < numPoints; i++) {
        x.push(db.EbNO.start + i * db.EbNO.steps);
    }

    return { x, y };
}

function addPlotData(x, y, name, color, lineType) {
    const trace = {
        x: x,
        y: y,
        mode: 'lines',
        type: 'scatter',
        name: name || "",
        line: {
            color: color,
            dash: lineType,     // 'solid', 'dash', 'dashdot', 'longdash' ...
            width: 2
        },
        showlegend: !!name
    };
    return trace;
}

function getPlotLayout() {
    const layout = {
        xaxis: {
            title: 'Eb/N0 (dB)',
            // range: [Config.sim.startVal, Config.sim.stopVal]
        },
        yaxis: {
            title: 'BER',
            type: 'log',
            tickformat: ".0e"
        }
    };
    return layout;
}

function addUndocedToTraces() {
    const {x, y} = getUncodedData();
    const trace = addPlotData(x, y, "Bit Error <Uncoded>", getCodeColor(0), 'longdash');
    currTrace.uncodedBitErr.traces.push(trace);
    return [trace];
}
function getUncodedData() {
    const x = [];
    const y = [];

    const points = (Config.sim.stopVal - Config.sim.startVal) / Config.sim.stepVal;

    for (let i = 0; i <= points; i++) {
        const ebnoDb = Config.sim.startVal + i * Config.sim.stepVal;
        // 1. dB → linear
        const ebnoLinear = Math.pow(10, ebnoDb / 10);

        // 2. compute Q-function input
        const qArgument = Math.sqrt(2 * ebnoLinear);

        // 3. BER
        const ber = Q(qArgument);

        x.push(ebnoDb);
        y.push(ber);
    }
    return { x, y };
}

function Q(x) {
    return 0.5 * erfc(x / Math.SQRT2);
}

function erfc(x) {
    const z = Math.abs(x);
    const t = 1 / (1 + 0.5 * z);

    const ans =
        t * Math.exp(
            -z * z
            - 1.26551223 +
            1.00002368 * t +
            0.37409196 * t ** 2 +
            0.09678418 * t ** 3 -
            0.18628806 * t ** 4 +
            0.27886807 * t ** 5 -
            1.13520398 * t ** 6 +
            1.48851587 * t ** 7 -
            0.82215223 * t ** 8 +
            0.17087277 * t ** 9
        );

    return x >= 0 ? ans : 2 - ans;
}

function getShannonLimit(codeData) {
    const n = codeData.codeLen;
    const k = codeData.codeDim;
    const R = k / n;
    const ebnoLinear = (Math.pow(2, R) - 1) / R;
    const ebnoDb = 10 * Math.log10(ebnoLinear);
   
    const x = [];
    const y = [];
    x.push(ebnoDb);
    x.push(ebnoDb);
    y.push(1e-0);
    y.push(1e-8);

    return {x, y};
}

export function getCodeColor(index) {
    const hueStep = 137.508; // golden angle (avoids clustering)
    const hue = (index * hueStep) % 360;

    return `hsl(${hue}, 70%, 50%)`;
}
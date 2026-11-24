/* ================================================================================== *
 *  home-plot.js - Plotting layer of the web front-end (Plotly)                       *
 *                                                                                    *
 *  Structure:                                                                        *
 *    1. Imports                                                                      *
 *    PART I   - Plotting check boxes (visibility of the curve groups)                *
 *    PART II  - Plot actions (update, single plot, multiple plot, clear)             *
 *    PART III - Trace builders and layout                                            *
 *    PART IV  - Reference curves (uncoded BER, Shannon limit)                        *
 *    PART V   - Miscellaneous helpers                                                *
 * ================================================================================== */

/* ---------------------------------- 1. Imports ---------------------------------- */
import { UI, Type, dataCache, currTrace, currTraceKey } from './home-config.js'

/* ================================================================================== *
 *  PART I - PLOTTING CHECK BOXES                                                     *
 * ================================================================================== */
export function getPlottingCheckBoxStates () {
    const state = {};
    for (const [key, box] of Object.entries(UI.plotCheckBoxes)) {
        state[key] = box.checked;
    }
    return state;
}
function enableAllPlottingCheckBoxStates () {
    const state = {};
    for (const [key, box] of Object.entries(UI.plotCheckBoxes)) {
        state[key] = true;
        box.checked = true;
    }
    return state;
}

/* ================================================================================== *
 *  PART II - PLOT ACTIONS                                                            *
 * ================================================================================== */
/* Re-draw the current plot after a change of the check-box states ("status") */
export function updateCurrPlot(status) {
    /* Nothing plotted yet (or the plotted data was deleted) -> nothing to update */
    if (currTraceKey.type !== "multiple" && !dataCache[currTraceKey.value]) return;

    /* Change the visibility of current traces */
    const decoders = Object.keys(Type.decoding);
    for (const dec of decoders) {
        for (const err of Type.errors) {
            currTrace[dec][err].traces.forEach(t => {
                    t.visible = status[dec] && status[err];
            });
        }
    }
    currTrace.uncodedBitErr.traces.forEach(t => {
        t.visible = status.uncoded;
    });   
    currTrace.ShannonLimit.traces.forEach(t => {
        t.visible = status.Shannon;
    });    

    /* The '...' indicate a flat array [trace, trace, trace, trace]
     * Otherwise, we receive with [ [trace, trace], [trace, trace] ] 
     *
     * "currTrace.ShannonLimit.traces" is no longer added to "traces"
     */

    const traces = [
        ...currTrace.uncodedBitErr.traces,
        ...decoders.flatMap(dec => 
            Type.errors.flatMap(err => currTrace[dec][err].traces)
        )        
    ];
    Plotly.react("graph", traces, getPlotLayout());
}

/* Plot ONE simulation data set (erasure rate with index "pxIdx") */
export function plotSingleData(dataBase, pxIdx) {
    const traces = [];
    clearCurrTraces();

    if (dataBase.fieldVal === 2 && dataBase.polyDeg === 1) {
        /* Add Uncoded Curve as trace - for binary case only (GF(2), no extension) */
        traces.push(...addUncodedToTraces(dataBase.EbNO_const));
    }
    /* Add Error Curves of specified "pxIdx" as traces */
    for (const errKey of Type.errors) {
        const trace = dataBase.perrArr[pxIdx][errKey].trace;
        trace.visible = true;   /* All traces are visible from start */
        traces.push(trace);
        currTrace[dataBase.decType][errKey].traces.push(trace);       
    } 
    /* Add ShannonLimit Curve as shape --> added in "getPlotLayout()" */
    getShannonLimit(dataBase, pxIdx);

    /* Identify plot type */
    currTraceKey.type = "single";

    enableAllPlottingCheckBoxStates();

    Plotly.newPlot(UI.graph, traces, getPlotLayout());  
}

/* Plot SEVERAL cached data sets together (erasure index 0 only) */
export function plotMultipleData(keys) {
    const traces = [];
    clearCurrTraces();
    for (const key of keys) {
        /* Add Error Curves of specified "pxIdx" as traces */
        for (const errKey of Type.errors) {
            const trace = dataCache[key].perrArr[0][errKey].trace;
            trace.visible = true;   /* All traces are visible from start */
            traces.push(trace);
            currTrace[dataCache[key].decType][errKey].traces.push(trace);               
        }
        /* Add ShannonLimit Curve as shape --> added in "getPlotLayout()" */
        getShannonLimit(dataCache[key], 0);
    }

    /* Identify plot type */
    currTraceKey.type = "multiple"; 

    enableAllPlottingCheckBoxStates();

    Plotly.newPlot("graph", traces, getPlotLayout()); 
}

/* Empty every "traces" list of currTrace:
 *   - decoder nodes hold one list per error type:  currTrace[dec][err].traces
 *   - reference nodes (uncoded, Shannon) hold one list: currTrace[node].traces */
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

/* ================================================================================== *
 *  PART III - TRACE BUILDERS AND LAYOUT                                              *
 * ================================================================================== */
/* Valid points of one error curve: everything before the first zero.
 * A zero (no error counted) cannot be shown on the log axis, and error rates decrease
 * with Eb/N0, so cutting the curve at the first zero loses no information. */
export function getPlotData(EbNO_const, PerrArr) {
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
        x.push(EbNO_const[i]);
    }
    return { x, y };
}

export function addPlotData(x, y, name, color, lineType) {
    const trace = {
        x: x,
        y: y,
        mode: 'lines',
        type: 'scatter',
        name: name || "",
        line: {
            color: color,
            dash: lineType,     /* 'solid', 'dash', 'dashdot', 'longdash' ... */
            width: 2
        },
        showlegend: !!name
    };
    return trace;
}

/* Settings shared by the single and the multiple plot layout */
function getBaseAxes() {
    return {
        xaxis: {
            title: { text: '<b>Eb/N0 constituent-channel (dB)</b>', 
                     font: { family: 'Arial Black, Arial, sans-serif', size: 14 } }
        },
        yaxis: {
            title: { text: '<b>Prime-symbol error rate (SER over F<sub>q</sub>)</b>',
                     font: { family: 'Arial Black, Arial, sans-serif', size: 14 } },
            type: 'log',
            tickformat: ".0e"
        }
    };
}

/* Called by the plot actions AND by updateCurrPlot(), hence the plot mode and the plotted
 * key are read from the global "currTraceKey" (type: "single" | "multiple", value: key) */
function getPlotLayout() {
    const { xaxis, yaxis } = getBaseAxes();
    const layout = { xaxis, yaxis, shapes: currTrace.ShannonLimit.traces };

    if (currTraceKey.type === "single") {
        const dataBase = dataCache[currTraceKey.value];
        /* Round labels for nicer display */
        const EbNO_labels = dataBase.EbNO_const.map(v => Number(v.toFixed(2)));
        const pe_labels = dataBase.peVals.map(v => v.toExponential(2));

        Object.assign(xaxis, {
            tickvals: dataBase.EbNO_const,
            ticktext: EbNO_labels,
            zeroline: false
        });
        yaxis.zeroline = false;
        layout.annotations = dataBase.EbNO_const.map((x, i) => ({
            x: x,
            y: 1.25,            /* position above the plot */
            xref: 'x',
            yref: 'paper',
            text: `p<sub>s</sub> = ${pe_labels[i]}`,
            textangle: -45,
            showarrow: false
        }));
    }
    return layout;
}

/* ================================================================================== *
 *  PART IV - REFERENCE CURVES                                                        *
 * ================================================================================== */
/* ------------------------------- Uncoded BPSK bit error ------------------------------ */
function addUncodedToTraces(EbNO_const) {
    const {x, y} = getUncodedData(EbNO_const);
    const trace = addPlotData(x, y, "Bit Error <Uncoded>", getCodeColor(0), 'longdash');
    currTrace.uncodedBitErr.traces.push(trace);
    return [trace];
}

/* BER = Q(sqrt(2 Eb/N0)) = 0.5 * erfc(sqrt(Eb/N0)) */
function getUncodedData(EbNO_const) {
    const x = [];
    const y = [];
    for (let i = 0; i < EbNO_const.length; i++) {
        const ebnoLinear = Math.pow(10, EbNO_const[i]/10);
        const ber = 0.5 * erfc(Math.sqrt(2 * ebnoLinear) / Math.SQRT2);
        x.push(EbNO_const[i]);
        y.push(ber);
    }
    return { x, y };
}

/* Complementary error function (rational approximation, relative error < 1.2e-7) */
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

/* --------------------------------- Shannon limit ------------------------------------ */
/* Shannon curves consider as "shape" NOT "trace",
 * to avoid affecting the y-axis scaling
 */
function getShannonLimit(dataBase, pxIdx) {
    // const n = dataBase.codeLen;
    // const k = dataBase.codeDim;
    // const R = k / n;
    // const ebnoLinear = (Math.pow(2, 2*R) - 1) / (2*R);
    // const ebnoDb = 10 * Math.log10(ebnoLinear);

    const ebnoDb = dataBase.Shannons[pxIdx];

    const color = dataBase.perrArr[0].wordErr.color;
    /* Vertical line: x = ebnoDb in data units, y from bottom (0) to top (1) of the plot area
     * ("paper" units) -> independent of the y-axis range */
    currTrace.ShannonLimit.traces.push({
        type: "line",
        x0: ebnoDb,
        x1: ebnoDb,
        y0: 0,
        y1: 1,
        xref: "x",
        yref: "paper",
        line: {
            color: color,
            dash: "longdash",
            width: 2
        }
    });    
}

/* ================================================================================== *
 *  PART V - MISCELLANEOUS                                                            *
 * ================================================================================== */
export function getCodeColor(index) {
    const hueStep = 137.508;    /* golden angle (avoids clustering) */
    const hue = (index * hueStep) % 360;

    return `hsl(${hue}, 70%, 50%)`;
}
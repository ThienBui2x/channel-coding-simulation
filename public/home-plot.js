/** --------------------------------------------------------------------------------- *
 *  @file home-plot.js                                                                *
 *  @author Thien Bui Vinh                                                            *
 *  Assisted-by: Mityl (Muse Spark 1.3)                                               *
 *  Assisted-by: Claude (Sonnet 5.5)                                                  *
 *  @brief Plotting layer of the web front-end (Plotly).                              *
 *  @note Draws the error-rate curves held in dataCache / currTrace                   *
 *        (home-config.js). Plotly itself is loaded by home.html.                     *
 * ---------------------------------------------------------------------------------- */

/* ---------------------------------------------------------------------------------- *
 *  Structure:                                                                        *
 *    1. Imports                                                                      *
 *    2. Plotting check boxes (visibility of the curve groups)                        *
 *    3. Plot actions (update, single plot, multiple plot, clear)                     *
 *    4. Trace builders and layout                                                    *
 *    5. Reference curves (uncoded BER, Shannon limit)                                *
 *    6. Miscellaneous helpers                                                        *
 * ---------------------------------------------------------------------------------- */

/* ---------------------------------------------------------------------------------- *
 *  1. Imports                                                                        *
 * ---------------------------------------------------------------------------------- */
import { UI, Type, dataCache, currTrace, currTraceKey } from './home-config.js'

/* ---------------------------------------------------------------------------------- *
 *  2. Plotting check boxes                                                           *
 * ---------------------------------------------------------------------------------- */
/**
 * @brief Read the current state of every plotting check box.
 * @return { key: checked } for UI.plotCheckBoxes.
 */
export function getPlottingCheckBoxStates () {
    const state = {};
    for (const [key, box] of Object.entries(UI.plotCheckBoxes)) {
        state[key] = box.checked;
    }
    return state;
}
/**
 * @brief Tick every plotting check box and return the all-true state.
 * @note Called after a fresh plot, where all traces start visible.
 */
function enableAllPlottingCheckBoxStates () {
    const state = {};
    for (const [key, box] of Object.entries(UI.plotCheckBoxes)) {
        state[key] = true;
        box.checked = true;
    }
    return state;
}

/* ---------------------------------------------------------------------------------- *
 *  3. Plot actions                                                                   *
 * ---------------------------------------------------------------------------------- */
/**
 * @brief Re-draw the current plot after a check-box change.
 * @note Nothing plotted yet (or the plotted data was deleted) means
 *       nothing to update. Trace visibility follows the decoder and
 *       error-type check boxes; the Shannon-limit shapes are not
 *       part of the trace list (they live in the layout).
 * @param status check-box states from getPlottingCheckBoxStates().
 */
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

/**
 * @brief Test whether a data set is a binary code.
 * @note Plain GF(2), or a subfield code (BCH/Alt/Gop) over GF(2):
 *       the base field is recovered as fieldVal ** (1 / polyDeg).
 *       Only binary codes get the uncoded reference curve.
 */
function isBinaryCode(dataBase) {
    if (dataBase.fieldVal === 2 && dataBase.polyDeg === 1) return true;
    const subfield = ["BCH", "Alt", "Gop"].includes(dataBase.codeType);
    const baseFieldVal = Math.round(dataBase.fieldVal ** (1 / dataBase.polyDeg));
    return subfield && baseFieldVal === 2;
}

/**
 * @brief Plot one simulation data set at one erasure rate.
 * @note The uncoded curve is added for binary codes only; the Shannon
 *       limit is added as a layout shape by getShannonLimit(). All
 *       traces start visible and all check boxes are re-ticked.
 * @param dataBase cached data set (dataCache entry).
 * @param pxIdx    index of the erasure rate to show.
 */
export function plotSingleData(dataBase, pxIdx) {
    const traces = [];
    clearCurrTraces();

    if (isBinaryCode(dataBase)) {
        /* Add Uncoded Curve as trace - for binary case only (GF(2), no extension) */
        traces.push(...addUncodedToTraces(dataBase.EbN0_const, dataBase.peVals));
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

/**
 * @brief Plot several cached data sets together (erasure index 0 only).
 * @note No uncoded curve in the multiple plot; one Shannon-limit
 *       shape per data set. All traces start visible.
 * @param keys cache keys of the data sets to overlay.
 */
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

/**
 * @brief Empty every traces list of currTrace.
 * @note Decoder nodes hold one list per error type
 *       (currTrace[dec][err].traces); the reference nodes (uncoded,
 *       Shannon) hold a single list (currTrace[node].traces).
 */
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

/* ---------------------------------------------------------------------------------- *
 *  4. Trace builders and layout                                                      *
 * ---------------------------------------------------------------------------------- */
/**
 * @brief Valid points of one error curve, cut at the first zero.
 * @note A zero (no error counted) cannot be shown on the log axis,
 *       and error rates decrease with Eb/N0, so cutting the curve
 *       at the first zero loses no information.
 * @param EbN0_const x values (dB), aligned with PerrArr.
 * @param PerrArr    error rates for one decoder / error type.
 * @return { x, y } with the same (truncated) length.
 */
export function getPlotData(EbN0_const, PerrArr) {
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
        x.push(EbN0_const[i]);
    }
    return { x, y };
}

/**
 * @brief Build one Plotly line trace.
 * @note An empty name hides the trace from the legend.
 * @param lineType Plotly dash style: "solid", "dash", "dashdot",
 *                 "longdash", ...
 */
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

/**
 * @brief Axis settings shared by the single and multiple layouts.
 * @note Log-scale error-probability axis; Eb/N0 on the x axis.
 */
function getBaseAxes() {
    return {
        xaxis: {
            title: { text: '<b>Eb/N0 constituent-channel (dB)</b>', 
                     font: { family: 'Helvetica, Arial, sans-serif', size: 14 } }
        },
        yaxis: {
            title: { text: '<b>Error Probability</b>',
                     font: { family: 'Helvetica, Arial, sans-serif', size: 14 } },
            type: 'log',
            tickformat: ".0e"
        }
    };
}

/**
 * @brief Plotly layout for the current plot.
 * @note Called by the plot actions and by updateCurrPlot(), so the
 *       plot mode and plotted key are read from the global
 *       currTraceKey (type: "single" | "multiple", value: key).
 *       Single plots get rounded tick labels and, for binary codes
 *       with the uncoded curve shown, a p_e annotation per point.
 *       The Shannon-limit shapes are attached here.
 */
function getPlotLayout() {
    const { xaxis, yaxis } = getBaseAxes();
    const layout = { xaxis, yaxis, shapes: currTrace.ShannonLimit.traces,
                 font: { family: 'Helvetica, Arial, sans-serif' } };

    if (currTraceKey.type === "single") {
        const dataBase = dataCache[currTraceKey.value];
        /* Round labels for nicer display */
        const EbN0_labels = dataBase.EbN0_const.map(v => Number(v.toFixed(2)));
        const pe_labels = dataBase.peVals.map(v => v.toExponential(2));

        Object.assign(xaxis, {
            tickvals: dataBase.EbN0_const,
            ticktext: EbN0_labels,
            zeroline: false
        });
        yaxis.zeroline = false;
        const showUncoded = isBinaryCode(dataBase) && getPlottingCheckBoxStates().uncoded;
        layout.annotations = showUncoded ? dataBase.EbN0_const.map((x, i) => ({
            x: x,
            y: 1.25,            /* position above the plot */
            xref: 'x',
            yref: 'paper',
            text: `p<sub>e</sub> = ${pe_labels[i]}`,
            textangle: -45,
            showarrow: false
        }))
        : [];
    }
    return layout;
}

/* ---------------------------------------------------------------------------------- *
 *  5. Reference curves                                                               *
 * ---------------------------------------------------------------------------------- */
/* ----------------------------- Uncoded BPSK bit error ----------------------------- */
/**
 * @brief Add the uncoded bit-error curve to currTrace and return it.
 * @note Binary codes only (see isBinaryCode).
 * @return one-element array with the new trace.
 */
function addUncodedToTraces(EbN0_const, peVals) {
    const {x, y} = getUncodedData(EbN0_const, peVals);
    const trace = addPlotData(x, y, "Bit Error <Uncoded>", getCodeColor(0), 'longdash');
    currTrace.uncodedBitErr.traces.push(trace);
    return [trace];
}

/**
 * @brief Uncoded curve points from the CECCO library values.
 * @note p_e values already correspond to EbN0_const (dB).
 */
function getUncodedData(EbN0_const, peVals) {
    return { x: EbN0_const, y: peVals };
}

/* --------------------------------- Shannon limit ---------------------------------- */
/**
 * @brief Add the Shannon limit of a data set as a vertical line shape.
 * @note A shape, not a trace, so it does not affect the y-axis
 *       scaling. The line spans the full plot height in "paper"
 *       units, independent of the y-axis range; its colour follows
 *       the word-error curve.
 * @param pxIdx index of the erasure rate (selects the limit).
 */
function getShannonLimit(dataBase, pxIdx) {
    const EbN0Db = dataBase.Shannons[pxIdx];

    const color = dataBase.perrArr[0].wordErr.color;
    /* Vertical line: x = EbN0Db in data units, y from bottom (0) to top (1) of the plot area
     * ("paper" units) -> independent of the y-axis range */
    currTrace.ShannonLimit.traces.push({
        type: "line",
        x0: EbN0Db,
        x1: EbN0Db,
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

/* ---------------------------------------------------------------------------------- *
 *  6. Miscellaneous helpers                                                          *
 * ---------------------------------------------------------------------------------- */
/**
 * @brief Colour for the index-th code, spread by the golden angle.
 * @note 137.508 degrees per step avoids clustering of hues.
 */
export function getCodeColor(index) {
    const hueStep = 137.508;    /* golden angle (avoids clustering) */
    const hue = (index * hueStep) % 360;

    return `hsl(${hue}, 70%, 50%)`;
}

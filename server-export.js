const { EbNO } = require("./server-configs");
const { getUniqueSimKey } = require("./server-utils");

function exportToPGF (rx, res) {
    let decType = "";
    if      (rx.codeCfg.decType === 0) decType = "ML_dec";
    else if (rx.codeCfg.decType === 1) decType = "BD_dec";
    else if (rx.codeCfg.decType === 2) decType = "ss_MAP_dec";
    else if (rx.codeCfg.decType === 3) decType = "RM_dec";
    else if (rx.codeCfg.decType === 4) decType = "BP_dec";  
    let simType = "hard";
    if (rx.codeCfg.simType === 1) simType = "soft";      
    let runType = "sim";
    if (rx.codeCfg.isSim === false) runType = "calc";  
    let isSys = "";
    if (rx.codeCfg.isSys === true) isSys = "(sys) ";  
    
    let newName = ``;
    if (runType === "sim") {
        newName = `${rx.codeCfg.type} [F${rx.extFieldVal}; ${res.codeLen}, ${res.codeDim}] ${decType} (${simType}) ${isSys}`;
    } else {
        newName = `${rx.codeCfg.type} [F${rx.extFieldVal}; ${res.codeLen}, ${res.codeDim}] ${decType} (${runType})`;
    }
       
    let dataNew = {
        bitErr: {
            name: `Bit-Error ${newName}`,
            style: '',          // PGF style - default: solid
            value: 0.0
        },
        wordErr: {
            name: `Word-Error ${newName}`,
            style: 'dashed',    // PGF style
            value: 0.0
        },      
        infoKey: ""
    };
    /* Bhattacharyya Bound as wordErr in ML Decoding (calc) */
    if (rx.codeCfg.decType === 0 && Boolean(rx.codeCfg.isSim) === false) {     
        dataNew.wordErr.name = `Bhattacharyya Bound of ${rx.codeCfg.type} [F${rx.codeCfg.fieldVal}; ${res.codeLen}, ${res.codeDim}]`;
    }
    dataNew.bitErr.value = res.bitErr;
    dataNew.wordErr.value = res.wordErr;   

    /* Store info key for further usage */
    dataNew.infoKey = getUniqueSimKey(rx, true);

    /* No color defines | separate layout for this export */
    const datasets = [];
    const errors = ["bitErr", "wordErr"];
    for (const errKey of errors) {
        const p_err = dataNew[errKey];
        if (p_err.value == null) return 0;
        const {x, y} = getPlotData(p_err.value);
        datasets.push({ name: p_err.name, 
                       style: p_err.style,
                       decType: decType,
                       codeLen: res.codeLen,
                       codeDim: res.codeDim,
                       infoKey: dataNew.infoKey,
                       x, y });
    }
    return buildPgfTex(datasets);
 }

function getPlotData(PerrArr) {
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
        x.push(EbNO.min + i * EbNO.steps);
    }

    return { x, y };
}

function buildPgfTex(datasets) {
    const plots = datasets.map(ds => {
        const coordinates = ds.x
            .map((xVal, i) => `(${xVal}, ${ds.y[i]})`)
            .join('\n');
        const options = [
            ds.style,
            'thick'
        ].filter(Boolean)
         .join(',\n');
        return [
            `% minEbNO: ${EbNO.min}`,
            `% stepEbNO: ${EbNO.steps}`,
            `% decType: ${ds.decType}`,
            `% codeLen: ${ds.codeLen}`,
            `% codeDim: ${ds.codeDim}`,
            `% infoKey: ${ds.infoKey}`,
            `\\addplot[`,
            `    ${options}`,
            `]`,
            `coordinates {`,
            coordinates.split('\n').map(line => `    ${line}`).join('\n'),
            `};`,
            ``,
            `\\addlegendentry{${escapeLatex(ds.name)}}`
        ].join('\n');
    }).join('\n\n');

    return [
        `\\pgfplotsset{compat=1.18}`,
        ``,
        `\\begin{tikzpicture}`,
        ``,
        `\\begin{axis}[`,
        `    xlabel={$E_b/N_0$ (dB)},`,
        `    ylabel={BER},`,
        `    ymode=log,`,
        `    grid=major,`,
        `    legend pos=north west,`,
        `    width=12cm,`,
        `    height=8cm`,
        `]`,
        ``,
        plots,
        ``,
        `\\end{axis}`,
        ``,
        `\\end{tikzpicture}`
    ].join('\n');
}

function escapeLatex(str) {
    return str
        .replace(/\\/g, '\\textbackslash ')
        .replace(/&/g, '\\&')
        .replace(/%/g, '\\%')
        .replace(/\$/g, '\\$')
        .replace(/#/g, '\\#')
        .replace(/_/g, '\\_')
        .replace(/{/g, '\\{')
        .replace(/}/g, '\\}')
        .replace(/~/g, '\\textasciitilde ')
        .replace(/\^/g, '\\textasciicircum ');
}

module.exports = {
    exportToPGF
};
import { UI, Type, Config, dataCache, infoCache } from './home-config.js'
import { getPlotData, getCodeColor } from './home-plot.js'
import { isPrime, toUnderscore, formatOctalList, toCppArray } from './home-utils.js'

let colorIndex = 1;     /* Global Color Index Counter */

export function parseToConfig (type) {
    const fieldVal = parseInt(UI.field.value);
    const polyDeg = parseInt(UI.polyDeg.value);
    const polyVec = toUnderscore(UI.polyVec.value);

    /* Break condition for POLY_CALC_EVENT */
    if (type === "POLY_CALC_EVENT") {
        Config.code.fieldVal = fieldVal; 
        Config.poly.deg = polyDeg;
        Config.poly.vec = "0";
        return 1;
    }

    /* Parsing Field Information */
    {
        /* Assertion for finite field */
        if (!isPrime(parseInt(UI.field.value))) {
            UI.runOut.textContent = "Please Select Prime Field Number!";
            return 0;
        } 

        Config.isExtended = UI.extFieldBox.checked ;  
        if (Config.isExtended === true) {
            UI.msgOut.textContent = `Run with Base-Field=${fieldVal} & Deg=${polyDeg} & Vec=${polyVec}`;
            Config.code.fieldVal = fieldVal ** polyDeg;   
            Config.poly.deg = polyDeg;
            Config.poly.vec = polyVec;                         
        } else {
            UI.msgOut.textContent = `Run with Base-Field=${fieldVal}`;
            Config.code.fieldVal = fieldVal;
            Config.poly.deg = 1;
            Config.poly.vec = "0";          
        }  
    }
 
    /* Parsing Code Information */
    {
        /* Assertion for valid code type */
        if (UI.code.value === "") {
            UI.runOut.textContent = "Please Select Code!";
            return 0;
        } 
        Config.code.type = UI.code.value;
        Config.code.isSys = UI.systematicBox.checked; 
        /* Preset octalList to "{0}" to redirect the correct output directory */
        Config.code.octalList = "{0}";
        /* Parsing code parameters for different code types */
        if (UI.code.value === "Lin") {
            if (UI.GMatBox.checked === true) Config.code.matrix.type = "G";
            else {
                if (UI.HMatBox.checked === true) Config.code.matrix.type = "H";
                else {
                    UI.runOut.textContent = "Please choose Matrix Type";
                    return 0;
                }
            }
            Config.code.matrix.value = getMatrix(UI.matrix.value);
            Config.code.matrix.hash = getHashMatrix(Config.code.matrix);     
        } 
        else if (UI.code.value === "Gol") 
            Config.code.paramVal = 0;
        else if (UI.code.value === "RM") {
            Config.code.orderVal = parseInt(UI.order.value);  
            Config.code.paramVal = parseInt(UI.param["RM"].value);
        }
        else if (UI.code.value === "RS") {
            Config.code.alpha = parseInt(UI.alpha.value);
            Config.code.beta = parseInt(UI.beta.value);
            Config.code.paramVal = parseInt(UI.param["RS"].value);
        }
        else if (UI.code.value === "GRS") {
            Config.code.locator = getVector(UI.locator.value);
            Config.code.multiplier = getVector(UI.multiplier.value);
            Config.code.paramVal = parseInt(UI.param["GRS"].value);
        }
        else if (UI.code.value === "CC") {
            Config.code.octalList = formatOctalList(UI.octals.value);
            Config.code.paramVal = parseInt(UI.param["CC"].value);
        } 
        else {
            Config.code.paramVal = parseInt(UI.param[UI.code.value].value);  
        }       
    }

    /* Break condition for GEN_INFO_EVENT */
    if (type === "GEN_INFO_EVENT") {
        Config.sim.isInfoOnly = true;
        return 1;
    }

    /* Parsing Decoder Information */
    {
        /* Assertions for decoder types */
        if (UI.type.value === "soft") {
            if (parseInt(UI.field.value) !== 2) {
                UI.runOut.textContent = "Soft decoding is ONLY available for Finite Field of 2^m";
                return 0;
            }
        } 
        else if (UI.type.value === "") {
            UI.runOut.textContent = "Please Select Simulation Type!";
            return 0;            
        }   
        Config.code.simType = Type.types[UI.type.value];   
        
        /* Parsing decoder parameters */
        if (UI.decode.value === "") {
            UI.runOut.textContent = "Please Select Decoding Type!";
            return 0;
        }    
        else if (UI.decode.value === "LC_OS_dec") {
            Config.code.lc_os_dec.delta = parseInt(UI.lc_osd.delta.value);
            Config.code.lc_os_dec.ellMax = parseInt(UI.lc_osd.ellMax.value);
        }
        else if (UI.decode.value === "SA_list_dec") {
            Config.code.SA_list_dec.size = parseInt(UI.SA.size.value);
        }
        else if (UI.decode.value === "GSA_list_dec") {
            Config.code.GSA_list_dec.mul = parseInt(UI.GSA.mul.value);
            Config.code.GSA_list_dec.size = parseInt(UI.GSA.size.value);
        }
        else if (UI.decode.value === "KVA_list_dec") {
            Config.code.KVA_list_dec.strength = parseInt(UI.KVA.strength.value);
            Config.code.KVA_list_dec.size = parseInt(UI.KVA.size.value);
        }

        Config.code.decType = Type.decoding[UI.decode.value];
        Config.code.isSim = Type.running[UI.typeRunning.value]; 
    }

    /* Parsing Simulation Information */
    {
        Config.sim.isInfoOnly = false;
        Config.sim.goalVal = parseInt(UI.goal.value);
        Config.sim.maxVal = parseInt(UI.max.value);
        Config.sim.startVal = parseInt(UI.startEbNO.value);
        Config.sim.stopVal = parseInt(UI.stopEbNO.value);
        Config.sim.stepVal = parseFloat(UI.stepEbNO.value);  
    }
    return 1;  
}

export function isDataAvailable () {
    const key = getUniqueKey(false);
    /* Check the data availablity */ 
    if (dataCache[key]) {
        console.log("Using webpage cached data with key: ", key);
        return dataCache[key];
    }
    return null;
}

export function isInfoAvailable (reqKey) {
    let key = reqKey;
    if (key === "default") key = getUniqueKey(true);   
    /* Check the data availablity */   
    if (infoCache[key]) {
        console.log("Using webpage cached info with key: ", key);
        return infoCache[key];
    }
    return null;
}

export function getDataNew (res) {
    const key = getUniqueKey(false);
    let newName = ``;
    if (UI.typeRunning.value === "sim") {
        newName = `${Config.code.type} [F${Config.code.fieldVal}; ${res.codeLen}, ${res.codeDim}] ${UI.decode.value} (${UI.type.value})`;
    } else {
        newName = `${Config.code.type} [F${Config.code.fieldVal}; ${res.codeLen}, ${res.codeDim}] ${UI.decode.value} (${UI.typeRunning.value})`;
    }
    let dataNew = {
        bitErr: {
            name: `Bit-Error ${newName}`,
            value: res.bitErr,
            color: getCodeColor(colorIndex++),
            lineType: "solid"
        },
        wordTot: {
            name: `Word-Total ${newName}`,
            value: res.wordErr.map((word, idx) => word + res.wordFail[idx]),
            color: getCodeColor(colorIndex++),
            lineType: "dashdot"
        },        
        wordErr: {
            name: `Word-Error ${newName}`,
            value: res.wordErr,
            color: getCodeColor(colorIndex++),
            lineType: "dash"
        },
        wordFail: {
            name: `Word-Failure ${newName}`,
            value: res.wordFail,
            color: getCodeColor(colorIndex++),
            lineType: "dot"            
        },
        EbNO: {
            start: Config.sim.startVal,
            steps: Config.sim.stepVal
        },
        codeLen: res.codeLen,
        codeDim: res.codeDim,
        decType: UI.decode.value,
        infoKey: getUniqueKey(true)
    };
    /* Bhattacharyya Bound as wordErr in ML Decoding (calc) */
    if (Config.code.decType === Type.decoding.ML_dec && Boolean(Config.code.isSim) === false) {     
        dataNew.wordErr.name = `Bhattacharyya Bound of ${Config.code.type} [F${Config.code.fieldVal}; ${res.codeLen}, ${res.codeDim}]`;
    }
    /* Store in dataCache */ 
    dataCache[key] = structuredClone(dataNew);

    return dataNew;    
}

export function getInfoNew (res) {
    const key = getUniqueKey(true);
    /* Matrix Hash applies only for LinearCode type */
    let hash = "xxxxxxxxx";
    if (UI.code.value === "Lin") { 
        hash = Config.code.matrix.hash;       
    }
    /* Remove 'bold' text from msg */
    const info = res.infoMsg.replace(/\x1B\[[0-9;]*m/g, '');

    infoCache[key] = {
        hash : hash,
        data : info
    };
    return infoCache[key];
}

function getUniqueKey(isInfoOnly) {
    /* Construct unique key for each run */
    const key_prefix = `${Config.code.type}<F${Config.code.fieldVal}> (PolyVec ${Config.poly.vec})`;  

    let key_infix = ``;
    if (Config.code.type === "Lin") key_infix = `(Hash: ${Config.code.matrix.hash})`;
    else if (Config.code.type === "RM") key_infix = `(Order: ${Config.code.orderVal} Length: ${Config.code.paramVal})`;
    else if (Config.code.type === "RS") 
        key_infix = `(alpha: ${Config.code.alpha} beta: ${Config.code.beta} k: ${Config.code.paramVal})`;
    else if (Config.code.type === "GRS") 
        key_infix = `(a: ${Config.code.locator} d: ${Config.code.multiplier} k: ${Config.code.paramVal})`;
    else if (Config.code.type === "CC")
        key_infix = `(G_cc: ${Config.code.octalList} L: ${Config.code.paramVal})`;
    else if (Config.code.type != "Gol") key_infix = `(Param: ${Config.code.paramVal})`;
    
    let isSys = "";
    if (Config.code.isSys === true) isSys = "(sys) ";
    let key_posfix = ``;

    /* Running code information only */
    if (isInfoOnly === true) {
        key_posfix = `${isSys}`;
        return `${key_prefix} ${key_infix} ${key_posfix}`;
    }

    /* Running simulation or calculation */
    if (UI.typeRunning.value === "sim") {
        if (UI.decode.value === "LC_OS_dec") {
            key_posfix = `(${UI.decode.value} ` +
                         `Delta: ${Config.code.lc_os_dec.delta} ` +
                         `EllMax: ${Config.code.lc_os_dec.ellMax})`;
        }
        else if (UI.decode.value === "SA_list_dec") {
            key_posfix = `(${UI.decode.value} ` +
                         `Size: ${Config.code.SA_list_dec.size})`;
        }
        else if (UI.decode.value === "GSA_list_dec") {
            key_posfix = `(${UI.decode.value} ` +
                         `Multi: ${Config.code.GSA_list_dec.mul} ` +
                         `Size: ${Config.code.GSA_list_dec.size})`;
        }
        else if (UI.decode.value === "KVA_list_dec") {
            key_posfix = `(${UI.decode.value} ` +
                         `Strength: ${Config.code.KVA_list_dec.strength}) ` +
                         `Size: ${Config.code.KVA_list_dec.size})`;
        }
        else key_posfix = `(${UI.decode.value})`;
        key_posfix += ` (${UI.type.value}) ${isSys}` +
                     `( Goal ${Config.sim.goalVal}-Bit-errors Max:${Config.sim.maxVal} ` +
                     `(${Config.sim.startVal}dB->${Config.sim.stopVal}dB-Step:${Config.sim.stepVal}) )`;
    }
    else {
        key_posfix = `(${UI.decode.value}) (${UI.typeRunning.value})`;
    }
    return `${key_prefix} ${key_infix} ${key_posfix}`;
}

export function parseMatrixFile(text) {
    const lines = text
        .split(/\r?\n/)
        .map(l => l.trim())
        .filter(l => l.length > 0);

    let name = null;
    let expectedRows = null;
    let expectedCols = null;

    const dataRows = [];

    for (const line of lines) {
        // metadata
        if (line.startsWith('#')) {
            const mName = line.match(/^#\s*name:\s*(\S+)/i);
            const mRows = line.match(/^#\s*rows:\s*(\d+)/i);
            const mCols = line.match(/^#\s*columns:\s*(\d+)/i);

            if (mName) name = mName[1];
            if (mRows) expectedRows = Number(mRows[1]);
            if (mCols) expectedCols = Number(mCols[1]);

            continue;
        }

        // matrix data line
        const row = line
            .split(/\s+/)
            .filter(x => x.length > 0)
            .map(Number);

        if (row.length > 0) {
            dataRows.push(row);
        }
    }

    // optional validation
    if (expectedRows !== null && dataRows.length !== expectedRows) {
        console.warn(`Row mismatch: expected ${expectedRows}, got ${dataRows.length}`);
    }

    if (expectedCols !== null) {
        for (const r of dataRows) {
            if (r.length !== expectedCols) {
                console.warn(`Column mismatch detected`);
                break;
            }
        }
    }
    const matrixText = dataRows
        .map(row => row.join(' '))
        .join('\n'); 
    Config.code.matrix.type = name;
    Config.code.matrix.value = getMatrix(matrixText);
    Config.code.matrix.hash = getHashMatrix(Config.code.matrix); 
}

function getMatrix(input) {

    const normalized = input
        .replace(/\r/g, '')
        // remove matrix decorations
        .replace(/[⌈⌉⌊⌋]/g, '')
        .replace(/\|/g, ' ')   // important: turn pipes into spaces
        .trim();

    const rows = normalized
        .split('\n')
        .map(row =>
            row
                .trim()
                .split(/\s+/)
                .filter(Boolean)
                .join(',')
        )
        .filter(Boolean);

    return `{{${rows.join('},{')}}}`;
}

function getHashMatrix(cfgMat) {
    const cleaned = cfgMat.value
        .replace(/\s+/g, '')
        .replace(/^\{\{|\}\}$/g, '');

    const rows = cleaned
        .split('},{')
        .map(r => r.split(',').map(Number));

    const canonical = rows.map(r => r.join(',')).join(';');

    let hash = 0;
    for (let i = 0; i < canonical.length; i++) {
        hash = Math.imul(hash, 31) + canonical.charCodeAt(i);
        hash >>>= 0;
    }
    return `${cfgMat.type}${hash.toString(16)}`;
}

function getVector(input) {
    const normalized = input
        .replace(/\r/g, "")
        // Remove vector/matrix decorations
        .replace(/[{}()[\]⌈⌉⌊⌋]/g, "")
        .replace(/\|/g, " ")
        .trim();

    const elements = normalized
        .split(/[\s,;]+/)   // Split on spaces, commas, or semicolons
        .filter(Boolean);

    return `{${elements.join(",")}}`;
}

export function parseTexFile(text, key) {
    const minEbNO = Number(text.match(/% minEbNO:\s*([^\n\r]+)/)?.[1].trim());
    const stepEbNO = Number(text.match(/% stepEbNO:\s*([^\n\r]+)/)?.[1].trim());
    const decType = text.match(/% decType:\s*([^\n\r]+)/)?.[1].trim();
    const codeLen = Number(text.match(/% codeLen:\s*([^\n\r]+)/)?.[1].trim());
    const codeDim = Number(text.match(/% codeDim:\s*([^\n\r]+)/)?.[1].trim());
    const infoKey = text.match(/% infoKey:\s*([^\n\r]+)/)?.[1].trim();

    const plots = [];
    const regex = /coordinates\s*\{([\s\S]*?)\}\s*;\s*\\addlegendentry\{([^}]*)\}/g;
    
    let match;
    while ((match = regex.exec(text)) !== null) {
        const coordBlock = match[1];
        const legend = match[2].replace(/\\_/g, "_").trim();
        /* Extract only the y-values */
        const errData = [...coordBlock.matchAll(/\(\s*[^,]+,\s*([^)]+)\)/g)]
            .map(m => Number(m[1]));
        plots.push({
            legend,
            errData
        });
    }
    const dataNew = {
        bitErr: {
            name: plots[0].legend,
            value: plots[0].errData,
            color: getCodeColor(colorIndex++),
            lineType: "solid"
        },
        wordErr: {
            name: plots[1].legend,
            value: plots[1].errData,
            color: getCodeColor(colorIndex++),
            lineType: "dash"
        },
        EbNO: {
            start: minEbNO,
            steps: stepEbNO
        },
        codeLen: codeLen,
        codeDim: codeDim,
        decType: decType,
        infoKey: infoKey
    };
    /* Store in dataCache */ 
    dataCache[key] = structuredClone(dataNew);

    /* Modify Config-EbNO for "uncodedDataPlot" */
    Config.sim.startVal = minEbNO;
    Config.sim.stepVal = stepEbNO;
    Config.sim.stopVal = minEbNO + (plots[0].errData.length-1) * stepEbNO;

    return dataNew;
}

export function updateCacheData () {
    const dataCacheSelect = UI.cacheData;
    // Select Keys before the Dropdown rebuilds 
    const dataCacheKeys = Array.from(dataCacheSelect.selectedOptions).map(opt => opt.value);
    // rebuild dropdown from cache
    dataCacheSelect.innerHTML = "";

    // Update the available data list if needed
    Object.keys(dataCache).forEach(key => {
        const opt = document.createElement("option");
        opt.value = key;
        opt.textContent = key;
        dataCacheSelect.appendChild(opt);
    });

    return dataCacheKeys;
}

export function exportCacheDataToCSV() {
    const dataCacheSelect = UI.cacheData;
    const dataCacheKeys = Array.from(dataCacheSelect.selectedOptions).map(opt => opt.value);
    const datasets = getSelectedCacheData(dataCacheKeys);
    const csvHandle = buildCSV(datasets);

    return csvHandle;
}

function getSelectedCacheData (dataCacheKeys) {
    const datasets = [];
    /* Add selected cached Data to traces (if available) */
    if(dataCacheKeys.length != 0) {
        dataCacheKeys.forEach(key => {
            for (const errKey of Type.errors) {
                const p_err = dataCache[key][errKey];

                if (p_err.value == null) return 0;

                const {x, y} = getPlotData(dataCache[key], p_err.value);
                datasets.push({ name: p_err.name, 
                                style: p_err.lineType, 
                                color: p_err.color,
                                start : dataCache[key].EbNO.start,
                                steps : dataCache[key].EbNO.steps,
                                decType : dataCache[key].decType,
                                codeLen : dataCache[key].codeLen,
                                codeDim : dataCache[key].codeDim,
                                infoKey : dataCache[key].infoKey, 
                                x, y });
            }
        });        
    }
    return datasets;    
}

function buildCSV(datasets) {
    const maxLen = Math.max(...datasets.map(d => d.x.length));

    // header
    const header = datasets
        .map(d => [`x_${d.name}`, `y_${d.name}`])
        .flat()
        .join(",");

    const rows = [header];

    for (let i = 0; i < maxLen; i++) {
        const row = datasets.map(d => {
            return [
                d.x[i] ?? "",
                d.y[i] ?? ""
            ];
        }).flat();

        rows.push(row.join(","));
    }

    return rows.join("\n");
}

export function exportCacheDataToPGF() {
    const dataCacheSelect = UI.cacheData;
    const dataCacheKeys = Array.from(dataCacheSelect.selectedOptions).map(opt => opt.value);
    const datasets = getSelectedCacheData(dataCacheKeys);
    return {
        graph: buildPgfPlot(datasets),
        layout: buildPgfLayout()
    };
}

function buildPgfLayout() {
    return `
\\begin{axis}[
    xlabel={$E_b/N_0$ (dB)},
    ylabel={BER},
    ymode=log,
    grid=major,
    legend pos=north west,
    width=12cm,
    height=8cm
]
`;
}

function buildPgfPlot(datasets) {

    const plots = datasets.map((ds) => {
        const coordinates = ds.x
            .map((xVal, i) => `(${xVal}, ${ds.y[i]})`)
            .join('\n');
        const lineStyle = Type.lineStyle[ds.style];
        const options = [
            `color=${hslToPgfRgb(ds.color)}`,
            lineStyle,
            'thick'
        ].filter(Boolean)   // Remove the empty string in case of default ('solid')
         .join(',\n');

        return `
% minEbNO: ${ds.start} 
% stepEbNO: ${ds.steps} 
% decType: ${ds.decType} 
% codeLen: ${ds.codeLen}  
% codeDim: ${ds.codeDim}         
% infoKey: ${ds.infoKey}
\\addplot[
${options}
]
coordinates {
${coordinates}
};

\\addlegendentry{${escapeLatex(ds.name)}}
`;
    }).join('\n');

    return `
\\pgfplotsset{compat=1.18}

\\begin{tikzpicture}

\\input{pgf_layout.tex}

${plots}

\\end{axis}

\\end{tikzpicture}
`;
}

function hslToPgfRgb(hsl) {
    const { r, g, b } = hslToRgbString(hsl);

    return `{rgb,255:red,${r};green,${g};blue,${b}}`;
}

function hslToRgbString(hsl) {
    const match = hsl.match(
        /hsl\(\s*([\d.]+)\s*,\s*([\d.]+)%\s*,\s*([\d.]+)%\s*\)/
    );

    if (!match) {
        return { r: 0, g: 0, b: 0 };
    }

    let h = Number(match[1]);
    let s = Number(match[2]) / 100;
    let l = Number(match[3]) / 100;

    h = ((h % 360) + 360) % 360; // normalize

    const c = (1 - Math.abs(2 * l - 1)) * s;
    const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
    const m = l - c / 2;

    let r = 0, g = 0, b = 0;

    if (0 <= h && h < 60) {
        r = c; g = x; b = 0;
    } else if (60 <= h && h < 120) {
        r = x; g = c; b = 0;
    } else if (120 <= h && h < 180) {
        r = 0; g = c; b = x;
    } else if (180 <= h && h < 240) {
        r = 0; g = x; b = c;
    } else if (240 <= h && h < 300) {
        r = x; g = 0; b = c;
    } else {
        r = c; g = 0; b = x;
    }

    return {
        r: Math.round((r + m) * 255),
        g: Math.round((g + m) * 255),
        b: Math.round((b + m) * 255)
    };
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

export function exportCppCode() {
    const template = 
`#include "cecco.hpp"

using namespace CECCO;
using namespace std;

int main() {
    {{FIELD_DEFINE}}

    {{CODE_DEFINE}} 

    size_t n = C.get_n();
    size_t k = C.get_k();  
        
    /* Transmit */
    auto u = Vector <F>(k).randomize();
    std::cout << "Random message:               " << u << std::endl;
    auto c = C.enc(u);

    double EbNOdB = 0.0;
    AWGN awgn (EbNOdB, 0.0, 2.0);
    auto pe = awgn.get_pe();     
    SDMC<F> channel(pe);

    /* Receive */
    Vector<F> c_hat, u_hat;    
    {{DECODER_DEFINE}}  
    
    return 0;
}`;

    return template
        .replace("{{FIELD_DEFINE}}", buildCppField())
        .replace("{{CODE_DEFINE}}", buildCppCode())
        .replace("{{DECODER_DEFINE}}", buildCppDecoder());
}

function buildCppField() {
    if (Config.isExtended === true) {
        const polyVec = toCppArray(Config.poly.vec);
        return `using F = Ext<Fp<${Config.code.fieldVal ** (1/Config.poly.deg)}>, ${polyVec}>;`;
    } else {
        return `using F = Fp<${Config.code.fieldVal}>;`;
    }
}

function buildCppCode() {
    let code = ``;
    if (Config.code.type === "Rep") {
        code += `RepetitionCode<F> C(${Config.code.paramVal});\n`;
        if (Config.code.isSys) 
            code += `    C = RepetitionCode<F>(C.get_equivalent_code_in_standard_form());`;
    }
    else if (Config.code.type === "Ham") {
        code += `HammingCode<F> C(${Config.code.paramVal});\n`;
        if (Config.code.isSys) 
            code += `    C = HammingCode<F>(C.get_equivalent_code_in_standard_form());`;        
    }
    else if (Config.code.type === "Gol") {
        code += `GolayCode<F> C;\n`;
        if (Config.code.isSys)
            code += `    C = GolayCode<F>(C.get_equivalent_code_in_standard_form());`;  
    } 
    else if (Config.code.type === "RM") {
        code += `RMCode C(${Config.code.orderVal}, ${Config.code.paramVal});\n`;
    }
    else if (Config.code.type === "RS") {
        code += `RSCode<F> C(${Config.code.alpha}, ${Config.code.beta}, ${Config.code.paramVal});\n`;
        if (Config.code.isSys)
            code += `    C = RSCode<F>(C.get_equivalent_code_in_standard_form());`; 
    }  
    return code;
}

function buildCppDecoder() {
    let decoder = ``;
    let failure = `
    catch (...) {
    // ignore all exceptions
    }`;

    if (UI.type.value === "hard") {
        decoder += `auto r = channel(c);`;

        if (UI.decode.value === "ML_dec") {
            decoder += `
    try {
        c_hat = C.dec_ML(r);
        u_hat = C.encinv(c_hat); 
        cout << "Hard-input ML decoding message estimate: " << u_hat << endl;`;  
        }
        else if (UI.decode.value === "BD_dec") {
            decoder += `
    try {
        c_hat = C.dec_BD(r);
        u_hat = C.encinv(c_hat); 
        cout << "Hard-input BD decoding message estimate: " << u_hat << endl;`;            
            failure = `
    catch (const decoding_failure& e) {
        cout << "BD decoding failure!" << endl;      
    }`;
        }
        else if (UI.decode.value === "RM_dec") {
            decoder += `
    try {
        c_hat = C.dec_recursive(r);
        u_hat = C.encinv(c_hat); 
        cout << "Hard-input Recursive decoding message estimate: " << u_hat << endl;`;     
        }
        else if (UI.decode.value === "SA_list_dec") {
            decoder += `
    try {
        ListProcessor lp;
        c_hat = lp(C.dec_SA_list(r, ${Config.code.SA_list_dec.size}));
        u_hat = C.encinv(c_hat); 
        cout << "Hard-input SA List decoding message estimate: " << u_hat << endl;`;             
        }
        else if (UI.decode.value === "GSA_list_dec") {
            decoder += `
    try {
        ListProcessor lp;
        c_hat = lp(C.dec_GSA_list(r, ${Config.code.GSA_list_dec.mul}, ${Config.code.GSA_list_dec.size}));
        u_hat = C.encinv(c_hat); 
        cout << "Hard-input GSA List decoding message estimate: " << u_hat << endl;`;              
        }
    }
    else if (UI.type.value === "soft") {
        decoder += `
    BI_AWGN bi_awgn(EbNOdB);
    LLRCalculator<F> LLRs(bi_awgn);`;
        if (Config.isExtended === true) {
            decoder += `
    /* Expanded to FiniteField of [2^m] */
    Matrix<Fp<2>> M = c.as_matrix<Fp<2>>();
    Matrix<double> L = LLRs(bi_awgn(M));`;
        }
        decoder += `
    auto y = bi_awgn(c);
    auto L = LLRs(y);`;
     
        if (UI.decode.value === "ML_dec") {
            decoder += `
    try {
        c_hat = C.dec_ML_soft(L);
        u_hat = C.encinv(c_hat); 
        cout << "Soft-input ML decoding message estimate: " << u_hat << endl;`;             
        }
        else if (UI.decode.value === "ss_MAP_dec") {
            decoder += `
    try {
        c_hat = C.dec_ssMAP(L);
        /* The estimated result is not necessarily a codeword */
        u_hat = c_hat.get_subvector(0, k);
        cout << "Soft-input s/s MAP decoding message estimate: " << u_hat << endl;`;             
        }
        else if (UI.decode.value === "BP_dec") {
            decoder += `
    try {
        c_hat = C.dec_BP(L);
        u_hat = C.encinv(c_hat); 
        cout << "Soft-input BP decoding message estimate: " << u_hat << endl;`;              
        }
        else if (UI.decode.value === "LC_OS_dec") {
            decoder += `
    try {
        c_hat = C.dec_LC_OSD(L, ${Config.code.lc_os_dec.delta}, ${Config.code.lc_os_dec.ellMax});
        u_hat = C.encinv(c_hat); 
        cout << "Soft-input LC-OS decoding message estimate: " << u_hat << endl;`;              
        }
        else if (UI.decode.value === "KVA_list_dec") {
            decoder += `
    try {
        ListProcessor lp;
        c_hat = lp(C.dec_KVA_list(L, ${Config.code.KVA_list_dec.strength}, ${Config.code.KVA_list_dec.size}));
        u_hat = C.encinv(c_hat); 
        cout << "Soft-input KVA List decoding message estimate: " << u_hat << endl;`;             
        }
    }

    /* Evalulation */
    decoder += `
        if (u_hat == u) {
            cout << "... this is correct decoding." << endl;
        } else {
            cout << "... this is wrong decoding/a word error with " << dH(u, u_hat)
                    << " (message) symbol errors" << endl;
        }
    }`; 
    decoder += failure;     /* Some decoders contain failure cases */

    return decoder;
}

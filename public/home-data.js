import { UI, Type, Config, ExpConfig, dataCache, infoCache, currTraceKey } from './home-config.js'
import { getPlotData, addPlotData, getCodeColor } from './home-plot.js'
import { isPrime, toUnderscore, formatOctalList } from './home-utils.js'

let colorIndex = 1;     /* Global Color Index Counter */

export function parseToConfig (type) {
    /* Reset Export Simulation Settings */
    ExpConfig.sim = {};
    ExpConfig.code = {};
    ExpConfig.poly = {};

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

        /* Break condition for LUT_TABLE_EXP_EVENT */
        if (type === "LUT_TABLE_EXP_EVENT") {
            /* No further setup needed for fieldVal, polyDeg or polyVec */
            return 1;
        }

        /* Parsing to Export Setting Config */
        {
            ExpConfig.code.fieldVal = fieldVal;     /* Base-field */
            ExpConfig.poly.deg = Config.poly.deg;
            ExpConfig.poly.vec = Config.poly.vec;
        }
    }

    /* Parsing Simulation Information */
    {
        Config.sim.isInfoOnly = false;
        Config.sim.goalVal = parseInt(UI.goal.value);
        Config.sim.maxVal = parseInt(UI.max.value);
        Config.sim.startVal = parseInt(UI.startEbNO.value);
        Config.sim.stopVal = parseInt(UI.stopEbNO.value);
        Config.sim.stepVal = parseFloat(UI.stepEbNO.value);  
        Config.sim.seedVal = parseInt(UI.seed.value);
        if (UI.erasureBox.checked) {
            Config.sim.stopPxVal = parseFloat(UI.erasureStop.value);
            Config.sim.stepPxVal = parseFloat(UI.erasureStep.value);
        }
        else {
            Config.sim.stopPxVal= 0;
            Config.sim.stepPxVal = 0.05;
        }

        /* Parsing to Export Setting Config */
        {
            ExpConfig.sim.goalVal = Config.sim.goalVal;
            ExpConfig.sim.maxVal = Config.sim.maxVal;
            ExpConfig.sim.startVal = Config.sim.startVal;
            ExpConfig.sim.stopVal = Config.sim.stopVal;
            ExpConfig.sim.stepVal = Config.sim.stepVal;
            ExpConfig.sim.seedVal = Config.sim.seedVal;
            ExpConfig.sim.stopPxVal = Config.sim.stopPxVal;
            ExpConfig.sim.stepPxVal = Config.sim.stepPxVal;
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
        Config.code.isDual = UI.dualBox.checked;
        Config.code.isSys = UI.systematicBox.checked; 

        /* Parsing to Export Setting Config */
        {
            ExpConfig.code.type = Config.code.type;
            ExpConfig.code.isDual = Config.code.isDual;
            ExpConfig.code.isSys = Config.code.isSys;
        }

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
            
            /* Parsing to Export Setting Config */
            {
                ExpConfig.code.matrix = {};
                ExpConfig.code.matrix.type = Config.code.matrix.type;
                ExpConfig.code.matrix.value = Config.code.matrix.value;
                ExpConfig.code.matrix.hash = Config.code.matrix.hash;
            }
        } 
        else if (UI.code.value === "Gol") 
            Config.code.paramVal = 0;
        else if (UI.code.value === "RM") {
            Config.code.orderVal = parseInt(UI.order.value);  
            Config.code.paramVal = parseInt(UI.param["RM"].value);

            /* Parsing to Export Setting Config */
            {
                ExpConfig.code.orderVal = Config.code.orderVal;
                ExpConfig.code.paramVal = Config.code.paramVal;
            }
        }
        else if (UI.code.value === "RS") {
            Config.code.alpha = parseInt(UI.alpha.value);
            Config.code.beta = parseInt(UI.beta.value);
            Config.code.paramVal = parseInt(UI.param["RS"].value);

            /* Parsing to Export Setting Config */
            {
                ExpConfig.code.alpha = Config.code.alpha;
                ExpConfig.code.beta = Config.code.beta;
                ExpConfig.code.paramVal = Config.code.paramVal;
            }
        }
        else if (UI.code.value === "GRS") {
            Config.code.locator = getVector(UI.locator.value);
            Config.code.multiplier = getVector(UI.multiplier.value);
            Config.code.paramVal = parseInt(UI.param["GRS"].value);

            /* Parsing to Export Setting Config */
            {
                ExpConfig.code.locator = Config.code.locator;
                ExpConfig.code.multiplier = Config.code.multiplier;
                ExpConfig.code.paramVal = Config.code.paramVal;
            }
        }
        else if (UI.code.value === "CC") {
            Config.code.octalList = formatOctalList(UI.octals.value);
            Config.code.paramVal = parseInt(UI.param["CC"].value);

            /* Parsing to Export Setting Config */
            {
                ExpConfig.code.octalList = Config.code.octalList;
                ExpConfig.code.paramVal = Config.code.paramVal;
            }
        } 
        else if (UI.code.value === "Prod") {
            Config.code.paramVal = parseInt(UI.param["Prod"].value);

            Config.codeA = structuredClone(Config.code);
            Config.codeB = structuredClone(Config.code);

            Config.codeA.type = UI.codeA.value;
            Config.codeA.paramVal = parseInt(UI.paramA.value);
            Config.codeB.type = UI.codeB.value;
            Config.codeB.paramVal = parseInt(UI.paramB.value);
            
            /* Parsing to Export Setting Config */
            {
                ExpConfig.codeA = structuredClone(Config.codeA);
                ExpConfig.codeB = structuredClone(Config.codeB);
            }
        }
        else {
            Config.code.paramVal = parseInt(UI.param[UI.code.value].value);  

            /* Parsing to Export Setting Config */
            {
                ExpConfig.code.paramVal = Config.code.paramVal;
            }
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
        if (UI.channelType.value === "soft") {
            if (parseInt(UI.field.value) !== 2) {
                UI.runOut.textContent = "Soft decoding is ONLY available for Finite Field of 2^m";
                return 0;
            }
        } 
        else if (UI.channelType.value === "") {
            UI.runOut.textContent = "Please Select Simulation Type!";
            return 0;            
        }   
        Config.code.simType = Type.channels[UI.channelType.value];   

        /* Parsing to Export Setting Config */
        {
            ExpConfig.code.simType = UI.channelType.value;
        }
        
        /* Parsing decoder parameters */
        if (UI.decode.value === "") {
            UI.runOut.textContent = "Please Select Decoding Type!";
            return 0;
        }    
        else if (UI.decode.value === "LC_OS_dec") {
            Config.code.lc_os_dec.delta = parseInt(UI.lc_osd.delta.value);
            Config.code.lc_os_dec.ellMax = parseInt(UI.lc_osd.ellMax.value);

            /* Parsing to Export Setting Config */
            {
                ExpConfig.code.lc_os_dec = {};
                ExpConfig.code.lc_os_dec.delta = Config.code.lc_os_dec.delta;
                ExpConfig.code.lc_os_dec.ellMax = Config.code.lc_os_dec.ellMax;
            }
        }
        else if (UI.decode.value === "GSA_list_dec") {
            Config.code.GSA_list_dec.mul = parseInt(UI.GSA.mul.value);
            Config.code.GSA_list_dec.size = parseInt(UI.GSA.size.value);

            /* Parsing to Export Setting Config */
            {
                ExpConfig.code.GSA_list_dec = {};
                ExpConfig.code.GSA_list_dec.mul = Config.code.GSA_list_dec.mul;
                ExpConfig.code.GSA_list_dec.size = Config.code.GSA_list_dec.size;
            }
        }
        else if (UI.decode.value === "KVA_list_dec") {
            Config.code.KVA_list_dec.strength = parseInt(UI.KVA.strength.value);
            Config.code.KVA_list_dec.size = parseInt(UI.KVA.size.value);

            /* Parsing to Export Setting Config */
            {
                ExpConfig.code.KVA_list_dec = {};
                ExpConfig.code.KVA_list_dec.strength = Config.code.KVA_list_dec.strength;
                ExpConfig.code.KVA_list_dec.size = Config.code.KVA_list_dec.size;
            }
        }
        Config.code.decType = Type.decoding[UI.decode.value];
        Config.code.isSim = Type.running[UI.typeRunning.value]; 

        /* Parsing to Export Setting Config */
        {
            ExpConfig.code.decType = UI.decode.value;
            ExpConfig.code.isSim = UI.typeRunning.value;
        }
    }
    return 1;  
}

export function isDataAvailable () {
    const key = getUniqueKey(false);
    /* Check the data availablity */ 
    if (dataCache[key]) {
        console.log("Using webpage cached data with key: ", key);
        /* Update currTraceKey to use Erasure slider */
        currTraceKey.value = key;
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
    let newName = `${Config.code.type} [F${Config.code.fieldVal}; ${res.codeLen}, ${res.codeDim}] `;
    if (UI.typeRunning.value === "sim") newName += `${UI.decode.value} (${UI.channelType.value})`;
    else newName += `${UI.decode.value} (${UI.typeRunning.value})`;

    let wordErrName = `Word-Error ${newName}`;
    /* Bhattacharyya Bound as wordErr in ML Decoding (calc) */
    if (Config.code.decType === Type.decoding.ML_dec && Boolean(Config.code.isSim) === false) 
        wordErrName = `Bhattacharyya Bound of ${Config.code.type} ` +
                      `[F${Config.code.fieldVal}; ${res.codeLen}, ${res.codeDim}]`;

    let dataNew = {
        codeLen     : res.codeLen,
        codeDim     : res.codeDim,
        lenPerr     : res.lenPerr,
        EbNO_const  : res.EbNO_const,
        peVals      : res.peVals,
        decType     : UI.decode.value,
        infoKey     : getUniqueKey(true),   
        perrArr     : [],
        trace       : []
    };  

    /* Assign same color for each error traces for every px data */
    let colors = {};
    for (const errKey of Type.errors) {     
        colors[errKey] = colorIndex++;
    } 
    let perrs = [];
    for (let i = 0; i < res.lenPerr; i++) {
        let perr = {
            px: res.perr[i].px,
            bitErr: {
                name: `Bit-Error ${newName}`,
                value: res.perr[i].bitErr,
                color: getCodeColor(colors["bitErr"]),
                lineType: "solid",
                trace: {},
            },
            wordTot: {
                name: `Word-Total ${newName}`,
                value: res.perr[i].wordErr.map((word, idx) => word + res.perr[i].wordFail[idx]),
                color: getCodeColor(colors["wordTot"]),
                lineType: "dashdot",
                trace: {},
            },        
            wordErr: {
                name: wordErrName,
                value: res.perr[i].wordErr,
                color: getCodeColor(colors["wordErr"]),
                lineType: "dash",
                trace: {},
            },
            wordFail: {
                name: `Word-Failure ${newName}`,
                value: res.perr[i].wordFail,
                color: getCodeColor(colors["wordFail"]),
                lineType: "dot",
                trace: {},          
            }
        };
        /* Add Bit-Error and Word-Error traces for each px value */
        for (const errKey of Type.errors) {
            if (perr[errKey].value == null) continue;
            const {x, y} = getPlotData(res.EbNO_const, perr[errKey].value);
            perr[errKey].trace = addPlotData(x, y, 
                                             perr[errKey].name, 
                                             perr[errKey].color, 
                                             perr[errKey].lineType); 
        }        
        dataNew.perrArr.push(perr);
    }

    /* Initialize Erasure rate in "Plotting area" */
    UI.erasureOut.value = 0.0;      // px value
    UI.erasureSlider.value = 0;     // px index
    UI.erasureSlider.max = Math.max(res.lenPerr - 1, 1);

    /* Store in dataCache */ 
    const key = getUniqueKey(false);
    dataCache[key] = structuredClone(dataNew);

    /* Set currTraceKey */
    currTraceKey.value = key;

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
    else if (Config.code.type === "Prod")
        key_infix = `(Iteration: ${Config.code.paramVal})`;
    else if (Config.code.type != "Gol") key_infix = `(Param: ${Config.code.paramVal})`;
    
    let isDual = "";
    if (Config.code.isDual === true) isDual = "(dual)";
    let isSys = "";
    if (Config.code.isSys === true) isSys = "(sys) ";
    let key_posfix = ``;

    /* Running code information only */
    if (isInfoOnly === true) {
        key_posfix = `${isDual} ${isSys}`;
        return `${key_prefix} ${key_infix} ${key_posfix}`;
    }

    /* Running simulation or calculation */
    if (UI.typeRunning.value === "sim") {
        if (UI.decode.value === "LC_OS_dec") {
            key_posfix = `(${UI.decode.value} ` +
                         `Delta: ${Config.code.lc_os_dec.delta} ` +
                         `EllMax: ${Config.code.lc_os_dec.ellMax})`;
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
        key_posfix += ` (${UI.channelType.value}) ${isDual} ${isSys}` +
                      `( Goal ${Config.sim.goalVal}-Bit-errors Max:${Config.sim.maxVal} ` +
                      `(${Config.sim.startVal}dB->${Config.sim.stopVal}dB-` +
                      `Step:${Config.sim.stepVal}) )`;
    }
    else {
        key_posfix = `(${UI.decode.value}) (${UI.typeRunning.value})`;
    }
    if (UI.erasureBox.checked) key_posfix += ` (px: 0.0->${Config.sim.stopPxVal}-` +
                                             `Step:${Config.sim.stepPxVal})`;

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

export function parseJSONSettingFile (text) {
    const cfg = JSON.parse(text);
    /* Parsing Field Information */
    {
        UI.field.value = cfg.code.fieldVal;
        UI.extFieldBox.checked = cfg.poly.vec != "0";
        UI.extFieldBox.dispatchEvent(new Event("change"));  /* Event triggered required */
        UI.polyDeg.value = cfg.poly.deg;
        UI.polyVec.value = cfg.poly.vec;
    }

    /* Parsing Simulation Information */
    {
        UI.goal.value = cfg.sim.goalVal;
        UI.max.value = cfg.sim.maxVal;
        UI.startEbNO.value = cfg.sim.startVal;
        UI.stopEbNO.value = cfg.sim.stopVal;
        UI.stepEbNO.value = cfg.sim.stepVal;
        UI.seed.value = cfg.sim.seedVal;
        UI.erasureBox.checked = cfg.sim.stopPxVal != 0;
        UI.erasureBox.dispatchEvent(new Event("change"));  /* Event triggered required */      
        UI.erasureStop.value = cfg.sim.stopPxVal;
        UI.erasureStep.value = cfg.sim.stepPxVal;
    }

    /* Parsing Code Information */
    {
        UI.dualBox.checked = cfg.code.isDual;
        UI.systematicBox.checked = cfg.code.isSys;
        UI.code.value = cfg.code.type;
        UI.code.dispatchEvent(new Event("change"));  /* Event triggered required */
        UI.param[cfg.code.type].value = cfg.code.paramVal;
        switch (cfg.code.type) {
            case "Lin":
                UI.GMatBox.checked = (cfg.code.matrix.type === "G");
                UI.HMatBox.checked = (cfg.code.matrix.type === "H");
                UI.matrix.value = cfg.code.matrix.value;
                UI.matHash.value = cfg.code.matrix.hash;
                break;
            case "RM":
                UI.order.value = cfg.code.orderVal;
                break;
            case "RS":
                UI.alpha.value = cfg.code.alpha;
                UI.beta.value = cfg.code.beta;
                break;
            case "GRS":
                UI.locator.value = cfg.code.locator;
                UI.multiplier.value = cfg.code.multiplier;
                break;
            case "CC":
                UI.octals.value = cfg.code.octalList;
                break; 
            case "Prod":
                UI.codeA.value = cfg.codeA.type; 
                UI.codeA.dispatchEvent(new Event("change"));  /* Event triggered required */
                UI.paramA.value = cfg.codeA.paramVal;
                UI.codeB.value = cfg.codeB.type; 
                UI.codeB.dispatchEvent(new Event("change"));  /* Event triggered required */
                UI.paramB.value = cfg.codeB.paramVal;                
            default:
                break;  
        }
    }

    /* Parsing Decoders Information */
    {
        UI.channelType.value = cfg.code.simType;
        UI.channelType.dispatchEvent(new Event("change"));  /* Event triggered required */
        UI.decode.value = cfg.code.decType;
        UI.decode.dispatchEvent(new Event("change"));  /* Event triggered required */
        UI.typeRunning.value = cfg.code.isSim;
        UI.typeRunning.dispatchEvent(new Event("change"));  /* Event triggered required */

        /* Parsing unique decoder parameters */
        switch (cfg.code.decType) {
            case "LC_OS_dec":
                UI.lc_osd.delta.value = cfg.code.lc_os_dec.delta;
                UI.lc_osd.ellMax.value = cfg.code.lc_os_dec.ellMax;
                break;
            case "GSA_list_dec":
                UI.GSA.mul.value = cfg.code.GSA_list_dec.mul;
                UI.GSA.size.value = cfg.code.GSA_list_dec.size;
                break;
            case "KVA_list_dec":
                UI.KVA.strength.value = cfg.code.KVA_list_dec.strength;
                UI.KVA.size.value = cfg.code.KVA_list_dec.size;
                break;
            default:
                break;
        }
    }
}

export function updateCacheData () {
    const dataCacheSelect = UI.cacheData;
    // rebuild dropdown from cache
    dataCacheSelect.innerHTML = "";

    // Update the available data list if needed
    Object.keys(dataCache).forEach(key => {
        const opt = document.createElement("option");
        opt.value = key;
        opt.textContent = key;
        dataCacheSelect.appendChild(opt);
    });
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


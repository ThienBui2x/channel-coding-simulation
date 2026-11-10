import { UI, Type, Config, ExpConfig, dataComps, dataCache, infoCache, currTraceKey } from './home-config.js'
import { getPlotData, addPlotData, getCodeColor } from './home-plot.js'
import { isPrime, toUnderscore, formatOctalList, toCodeCfg } from './home-utils.js'

let colorIndex = 1;     /* Global Color Index Counter */
let lastIndex = null;   /* Global Index for Cached Data */

/* Global line style for each error type */
const LINE_TYPES = {    bitErr: "solid", 
                        wordTot: "dashdot", 
                        wordErr: "dash", 
                        wordFail: "dot" };

/* Global configuration for default PGF layout */
const PGF_LAYOUT = String.raw`
\begin{axis}[
    xlabel={$E_b/N_0$ (dB)},
    ylabel={BER},
    ymode=log,
    grid=major,
    legend pos=north west,
    width=12cm,
    height=8cm
]
`;
const LATEX_ESCAPES = {
    "\\": "\\textbackslash ",
    "&": "\\&",
    "%": "\\%",
    "$": "\\$",
    "#": "\\#",
    "_": "\\_",
    "{": "\\{",
    "}": "\\}",
    "~": "\\textasciitilde ",
    "^": "\\textasciicircum ",
};
const UNESCAPES = {
    "\\textbackslash ":    "\\",
    "\\textasciitilde ":   "~",
    "\\textasciicircum ":  "^",
};


export function parseToConfig (type) {
    /* Reset Export Simulation Settings */
    ExpConfig.sim = {};
    ExpConfig.code = {};
    ExpConfig.dec = {};
    ExpConfig.poly = {};
    ExpConfig.comps = {};
    ExpConfig.comps.length = 0;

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

        Config.isExtended = UI.extFieldBox.checked;  
        if (Config.isExtended === true) {
            UI.msgOut.textContent = `Currently run with Base-Field=${fieldVal} & Deg=${polyDeg} & Vec=${polyVec}`;
            Config.code.fieldVal = fieldVal ** polyDeg;   
            Config.poly.deg = polyDeg;
            Config.poly.vec = polyVec;                         
        } else {
            UI.msgOut.textContent = `Currently Run with Base-Field=${fieldVal}`;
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

        /* Parsing additional code parameters for different code types */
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
        else if (UI.code.value === "CC") {
            Config.code.octalList = formatOctalList(UI.octals.value);
            Config.code.paramVal = parseInt(UI.param["CC"].value);

            /* Parsing to Export Setting Config */
            {
                ExpConfig.code.octalList = Config.code.octalList;
                ExpConfig.code.paramVal = Config.code.paramVal;
            }
        }         
        else if (UI.code.value === "RS") {
            Config.code.alpha = parseInt(UI.alpha[UI.code.value].value);
            Config.code.beta = parseInt(UI.beta[UI.code.value].value);
            Config.code.paramVal = parseInt(UI.param[UI.code.value].value);

            /* Parsing to Export Setting Config */
            {
                ExpConfig.code.alpha = Config.code.alpha;
                ExpConfig.code.beta = Config.code.beta;
                ExpConfig.code.paramVal = Config.code.paramVal;
            }
        }
        else if (UI.code.value === "GRS") {
            Config.code.locator = getVector(UI.locator[UI.code.value].value);
            Config.code.multiplier = getVector(UI.multiplier[UI.code.value].value);
            Config.code.paramVal = parseInt(UI.param[UI.code.value].value);

            /* Parsing to Export Setting Config */
            {
                ExpConfig.code.locator = Config.code.locator;
                ExpConfig.code.multiplier = Config.code.multiplier;
                ExpConfig.code.paramVal = Config.code.paramVal;
            }
        }
        else if (UI.code.value === "BCH" || UI.code.value === "Alt" || UI.code.value === "Gop") {
            /* Additional assertion is required for Subfield SubCode codes */
            if (UI.extFieldBox.checked === false) {
                UI.runOut.textContent = "Please enable extension field for Subfield Subccode code";
                return 0;
            }
            if (UI.polyDegBox.checked === false && UI.polyVecBox.checked === false) {
                UI.runOut.textContent = "Please calculate Irreducible polynomial for the extension field";
                return 0;
            } 
            /* Parsing parameters for these codes */
            if (UI.code.value === "BCH") {
                Config.code.alpha = parseInt(UI.alpha[UI.code.value].value);
                Config.code.beta = parseInt(UI.beta[UI.code.value].value);
                Config.code.paramVal = parseInt(UI.param[UI.code.value].value);   

                /* Parsing to Export Setting Config */
                {
                    ExpConfig.code.alpha = Config.code.alpha;
                    ExpConfig.code.beta = Config.code.beta;
                    ExpConfig.code.paramVal = Config.code.paramVal;
                }                           
            }   
            else if (UI.code.value === "Alt") {
                Config.code.locator = getVector(UI.locator[UI.code.value].value);
                Config.code.multiplier = getVector(UI.multiplier[UI.code.value].value);
                Config.code.paramVal = parseInt(UI.param[UI.code.value].value);

                /* Parsing to Export Setting Config */
                {
                    ExpConfig.code.locator = Config.code.locator;
                    ExpConfig.code.multiplier = Config.code.multiplier;
                    ExpConfig.code.paramVal = Config.code.paramVal;
                }
            }
            else if (UI.code.value === "Gop") {
                Config.code.locator = getVector(UI.locator[UI.code.value].value);
                Config.code.paramVal = parseInt(UI.param[UI.code.value].value);

                /* Parsing to Export Setting Config */
                {
                    ExpConfig.code.locator = Config.code.locator;
                    ExpConfig.code.paramVal = Config.code.paramVal;
                }                
            }    
        }
        /* The remaining code requires only paramVal */
        else {
            Config.code.paramVal = parseInt(UI.param[UI.code.value].value);  

            /* Parsing to Export Setting Config */
            {
                ExpConfig.code.paramVal = Config.code.paramVal;
            }
        }
        /* Parsing mod code parameters */
        {
            /* Reset to initial state */
            Config.code.mod.pos = [];   // JS array (containing pos0 & pos1)
            Config.code.mod.vec = "";

            Config.code.mod.op = Type.op[UI.mod.value];
            if (UI.mod.value === "Extend" && UI.extendModBox.checked === false) {
                Config.code.mod.pos.push(parseInt(UI.pos0Mod.value));
                Config.code.mod.vec = getVector(UI.vecMod.value);
            } 
            if (UI.mod.value === "Augment" || UI.mod.value === "Lengthen") {
                Config.code.mod.pos.push(parseInt(UI.pos0Mod.value));
                Config.code.mod.vec = getVector(UI.vecMod.value);                
            }
            if (UI.mod.value === "Puncture" || UI.mod.value === "Expurgate") {
                Config.code.mod.pos.push(parseInt(UI.pos0Mod.value));
            }
            if (UI.mod.value === "Shorten") {
                Config.code.mod.pos.push(parseInt(UI.pos0Mod.value));
                Config.code.mod.pos.push(parseInt(UI.pos1Mod.value));
            }

            /* Parsing to Export Setting Config */
            {
                ExpConfig.code.mod = {};
                ExpConfig.code.mod.op = UI.mod.value;
                ExpConfig.code.mod.pos = Config.code.mod.pos;
                ExpConfig.code.mod.vec = Config.code.mod.vec;
            }
        }
        /* Parsing compound codes */
        /* |--> see "combineComponentData()*/
    }

    /* Break condition for GEN_INFO_EVENT */
    if (type === "GEN_INFO_EVENT") {
        Config.sim.isInfoOnly = true;
        return 1;
    }

    /* Additional change for compound codes */
    if (UI.compoundBox.checked === true) {
        /* Assertion for the code is already combined */
        if (Config.comps.length < 2) {
            UI.runOut.textContent = "Please combine code components first!";
            return 0;
        } 
        /* Copy "code" & "poly" from the first comp (Outer code), independent on the webpage */
        const keys = [...UI.compDropZone.querySelectorAll('.chip')].map(c => c.dataset.key);
        Config.code = structuredClone(dataComps[keys[0]].code);     // inherit fieldVal
        Config.poly = structuredClone(dataComps[keys[0]].poly)      // inherit polyInfo
        /* Overwrite the code type */          
        Config.code.type = UI.compoundCode.value;
        console.log("INFO: Code type is overwritten to", Config.code.type);
        if (Config.code.type === "Prod") {
            /* Ensure all components are in standard form */
            dataComps[keys[0]].code.isSys = true;
            dataComps[keys[1]].code.isSys = true;
        }
        if (Config.code.type === "Concat") {
            if (UI.erasureBox.checked === false) {
                UI.runOut.textContent = "Please enable Erasure support for GMD decoding of Outer code";
                return 0;
            }
        }
        /* Parsing to Export Setting Config */
        {
            /* Available key comps in the "Component table", avoid storing duplicate key */
            const compKeys = [...UI.compsData.querySelectorAll('option')].map(o => o.value);
            /* For compound code, use this value to enable compound code construction
             * and set back to default value (with event trigger) afterwards
             * otherwise an error occurs when trying to display this code type */
            ExpConfig.code.type = Config.code.type; 
            ExpConfig.comps.length = compKeys.length;
            ExpConfig.comps.data = [];
            for (let i = 0; i < ExpConfig.comps.length; i++) {
                const item = { key: "", code:{}, poly:{}};
                item.key = compKeys[i];
                item.code = structuredClone(dataComps[compKeys[i]].code);
                item.poly = structuredClone(dataComps[compKeys[i]].poly);
                ExpConfig.comps.data.push(item);
            }
        }        
    } else Config.comps = [];   /* Reset comps JS array */
    
    /* Parsing Decoder Information */
    {
        /* Assertions for decoder types */
        // if (UI.channelType.value === "soft") {
        //     if (parseInt(UI.field.value) !== 2) {
        //         UI.runOut.textContent = "Soft decoding is ONLY available for Finite Field of 2^m";
        //         return 0;
        //     }
        // } 
        if (UI.channelType.value === "") {
            UI.runOut.textContent = "Please Select Channel Type!";
            return 0;            
        }   
        Config.dec.channel = Type.channels[UI.channelType.value];   

        /* Parsing to Export Setting Config */
        {
            ExpConfig.dec.channel = UI.channelType.value;
        }
        
        /* Parsing decoder parameters */
        if (UI.decode.value === "") {
            UI.runOut.textContent = "Please Select Decoding Type!";
            return 0;
        }    
        else if (UI.decode.value === "LC_OS_dec") {
            Config.dec.LC_OS.delta = parseInt(UI.lc_osd.delta.value);
            Config.dec.LC_OS.ellMax = parseInt(UI.lc_osd.ellMax.value);

            /* Parsing to Export Setting Config */
            {
                ExpConfig.dec.LC_OS = {};
                ExpConfig.dec.LC_OS.delta = Config.dec.LC_OS.delta;
                ExpConfig.dec.LC_OS.ellMax = Config.dec.LC_OS.ellMax;
            }
        }
        else if (UI.decode.value === "GSA_list_dec") {
            Config.dec.GSA.mul = parseInt(UI.GSA.mul.value);
            Config.dec.GSA.size = parseInt(UI.GSA.size.value);

            /* Parsing to Export Setting Config */
            {
                ExpConfig.dec.GSA = {};
                ExpConfig.dec.GSA.mul = Config.dec.GSA.mul;
                ExpConfig.dec.GSA.size = Config.dec.GSA.size;
            }
        }
        else if (UI.decode.value === "KVA_list_dec") {
            Config.dec.KVA.strength = parseInt(UI.KVA.strength.value);
            Config.dec.KVA.size = parseInt(UI.KVA.size.value);

            /* Parsing to Export Setting Config */
            {
                ExpConfig.dec.KVA = {};
                ExpConfig.dec.KVA.strength = Config.dec.KVA.strength;
                ExpConfig.dec.KVA.size = Config.dec.KVA.size;
            }
        }
        Config.dec.type = Type.decoding[UI.decode.value];
        Config.dec.isSim = Type.running[UI.typeRunning.value]; 

        /* Parsing to Export Setting Config */
        {
            ExpConfig.dec.type = UI.decode.value;
            ExpConfig.dec.isSim = UI.typeRunning.value;
        }

        /* Additional Decoding Information for Compound-codes */
        {
            if (Config.code.type === "Prod") {
                /* NOTE: "paramVal" is overwritten here 
                   The old data is already read out by "addComponentData()" 
                   Hence, required new allocation-space for ExpConfig */
                Config.code.paramVal = parseInt(UI.param["Prod"].value);
                /* Parsing to Export Setting Config */
                {
                    ExpConfig.dec.iteration = Config.code.paramVal;
                }
            }  
            /* Force overwrite Config.code by the first comps configuration */
            if (Config.code.type === "Concat") {
                // Nothing to do right now
            }   
        }
    }
    return 1;  
}

export function isDataAvailable () {
    const key = getUniqueKey("default");
    /* Check the data availablity */ 
    if (dataCache[key]) {
        console.log("Using webpage cached data with key: ", key);
        /* Update currTraceKey to use Erasure slider */
        currTraceKey.value = key;
        return key;
    }
    return null;
}

export function isInfoAvailable (reqKey) {
    let key = reqKey;
    if (key === "default") key = getUniqueKey("info");   
    /* Check the data availablity */   
    if (infoCache[key]) {
        console.log("Using webpage cached info with key: ", key);
        return infoCache[key];
    }
    return null;
}

export function getDataNew (res) {
    let newName = `${Config.code.type} [F${Config.code.fieldVal};${res.codeLen},${res.codeDim}]`;
    if (UI.mod.value != "Idle") newName += ` (${UI.mod.value})`;
    if (UI.typeRunning.value === "sim") {
        newName += ` ${UI.decode.value} (${UI.channelType.value})`;
        /* Include 'iteration' for Product code */
        if (Config.code.type === "Prod") newName += ` (it:${Config.code.paramVal})`;  
        /* Include 'delta' & 'ellMax' for LC-OS decoding */
        if (UI.decode.value === "LC_OS_dec") 
            newName += ` (d:${Config.dec.LC_OS.delta},e:${Config.dec.LC_OS.ellMax})`;        
        /* Include 'mul' & 'size' for GSA decoding */
        if (UI.decode.value === "GSA_list_dec") 
            newName += ` (m:${Config.dec.GSA.mul},l:${Config.dec.GSA.size})`;
        /* Include 'str' & 'size' for KVA decoding */
        if (UI.decode.value === "KVA_list_dec") 
            newName += ` (s:${Config.dec.KVA.strength},l:${Config.dec.KVA.size})`;        
    }
    else newName += `${UI.decode.value} (${UI.typeRunning.value})`;

    let wordErrName = `P<sub>w,err</sub> ${newName}`;
    /* Bhattacharyya Bound as wordErr in ML Decoding (calc) */
    if (Config.dec.type === Type.decoding.ML_dec && Boolean(Config.dec.isSim) === false) 
        wordErrName = `Bhattacharyya Bound of ${Config.code.type} ` +
                      `[F${Config.code.fieldVal};${res.codeLen},${res.codeDim}]`;

    let dataNew = {
        codeLen     : res.codeLen,
        codeDim     : res.codeDim,
        lenPerr     : res.lenPerr,
        EbNO_const  : res.EbNO_const,
        peVals      : res.peVals,
        decType     : UI.decode.value,
        infoKey     : getUniqueKey("info"),   
        perrArr     : [],
        trace       : []
    };  

    /* Assign same color for each error traces for every px data */
    let colors = {};
    for (const errKey of Type.errors) {     
        colors[errKey] = colorIndex++;
    } 
    for (let i = 0; i < res.lenPerr; i++) {
        let perr = {
            px: res.perr[i].px,
            bitErr: {
                name: `P<sub>b,err</sub> ${newName}`,
                value: res.perr[i].bitErr,
                color: getCodeColor(colors["bitErr"]),
                lineType: LINE_TYPES["bitErr"],
                trace: {},
            },
            wordTot: {
                name: `P<sub>w,tot</sub> ${newName}`,
                value: res.perr[i].wordErr.map((word, idx) => word + res.perr[i].wordFail[idx]),
                color: getCodeColor(colors["wordTot"]),
                lineType: LINE_TYPES["wordTot"],
                trace: {},
            },        
            wordErr: {
                name: wordErrName,
                value: res.perr[i].wordErr,
                color: getCodeColor(colors["wordErr"]),
                lineType: LINE_TYPES["wordErr"],
                trace: {},
            },
            wordFail: {
                name: `P<sub>w,fail</sub> ${newName}`,
                value: res.perr[i].wordFail,
                color: getCodeColor(colors["wordFail"]),
                lineType: LINE_TYPES["wordFail"],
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

    /* Store in dataCache */ 
    const key = getUniqueKey("default");
    dataCache[key] = structuredClone(dataNew);
    
    if (res.lenPerr > 1) {
        /* Initialize Erasure rate in "Plotting area" */
        UI.erasureOut.value = 0.0;      // px value
        UI.erasureSlider.value = 0;     // px index
        UI.erasureSlider.disabled = false; 
        UI.erasureSlider.max = Math.max(res.lenPerr - 1, 1);
    } else UI.erasureSlider.disabled = true;     
    currTraceKey.value = key;       /* Set currTraceKey */
    return dataNew;    
}

export function getInfoNew (res) {
    const key = getUniqueKey("info");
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

function getUniqueKey(type) {
    /* Construct unique key for each run */
    const key_prefix = `${Config.code.type}<F${Config.code.fieldVal}> (PolyVec ${Config.poly.vec})`;  

    let key_infix = ``;
    if (Config.code.type === "Lin") key_infix += ` (Hash: ${Config.code.matrix.hash})`;
    else if (Config.code.type === "RM") key_infix += ` (Order: ${Config.code.orderVal} Length: ${Config.code.paramVal})`;
    else if (Config.code.type === "RS") 
        key_infix += ` (alpha: ${Config.code.alpha} beta: ${Config.code.beta} k: ${Config.code.paramVal})`;
    else if (Config.code.type === "GRS") 
        key_infix += ` (a: ${Config.code.locator} d: ${Config.code.multiplier} k: ${Config.code.paramVal})`;
    else if (Config.code.type === "CC")
        key_infix += ` (G_cc: ${Config.code.octalList} L: ${Config.code.paramVal})`;
    else if (Config.code.type === "Prod") {
        key_infix += ` (iteration: ${Config.code.paramVal}) `;
        const keys = [...UI.compDropZone.querySelectorAll('.chip')].map(c => c.dataset.key);
        key_infix += ` (${keys.join(' ')})`;
    }
    else if (Config.code.type === "Concat") {
        const keys = [...UI.compDropZone.querySelectorAll('.chip')].map(c => c.dataset.key);
        key_infix += ` (${keys.join(' X ')})`;     
    }
    else if (Config.code.type != "Gol") key_infix = ` (Param: ${Config.code.paramVal})`;

    /* code mod options */
    key_infix += ` (Mod:${UI.mod.value}-p:[${Config.code.mod.pos}]-v:${Config.code.mod.vec})`;

    /* Building component code information only */
    if (type === "comp") {
        return `${key_prefix}${key_infix}`;
    }    

    let key_posfix = ``;
    if (Config.code.isDual === true) key_posfix += ` (dual)`;
    if (Config.code.isSys === true) key_posfix += ` (sys)`;
    
    /* Running code information only */
    if (type === "info") return `${key_prefix}${key_infix}${key_posfix}`;

    /* Running simulation or calculation */
    if (UI.typeRunning.value === "sim") {
        key_posfix += ` (${UI.channelType.value})`;
        if (UI.decode.value === "LC_OS_dec") {
            key_posfix += ` (${UI.decode.value}` +
                          ` Delta: ${Config.dec.LC_OS.delta}` +
                          ` EllMax: ${Config.dec.LC_OS.ellMax})`;
        }
        else if (UI.decode.value === "GSA_list_dec") {
            key_posfix += ` (${UI.decode.value}` +
                          ` Multi: ${Config.dec.GSA.mul}` +
                          ` Size: ${Config.dec.GSA.size})`;
        }
        else if (UI.decode.value === "KVA_list_dec") {
            key_posfix += ` (${UI.decode.value}` +
                          ` Strength: ${Config.dec.KVA.strength})` +
                          ` Size: ${Config.dec.KVA.size})`;
        }
        else key_posfix += ` (${UI.decode.value})`;
        key_posfix += ` ( Goal ${Config.sim.goalVal}-Bit-errors Max:${Config.sim.maxVal}` +
                      ` (${Config.sim.startVal}dB->${Config.sim.stopVal}dB` +
                      ` Step: ${Config.sim.stepVal}) )`;               
    }
    else {
        key_posfix = `(${UI.typeRunning.value}) (${UI.decode.value})`;
    }
    if (UI.erasureBox.checked) key_posfix += ` (px: 0.0->${Config.sim.stopPxVal}-` +
                                             `Step:${Config.sim.stepPxVal})`;

    return `${key_prefix}${key_infix}${key_posfix}`;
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

// reverse of the LaTeX escaping used in the export: "P\_x" -> "P_x"
function latexUnescape(str) {
    return str.replace(
        /\\textbackslash |\\textasciitilde |\\textasciicircum |\\([&%$#_{}])/g,
        (match, char) => char ?? UNESCAPES[match]
    );
}

export function parseTexDataFile(text) {
    const marker = "% === dataset ===";
    const start = text.indexOf(marker);
    if (start < 0) throw new Error("No '% === dataset ===' block found");
    const body = text.slice(start + marker.length);

    const get  = name => body.match(new RegExp(`^% ${name}:[ \\t]*(.*)$`, "m"))?.[1]?.trim();
    const list = s => (s ? s.split(",").map(Number) : []);

    const simKey = get("simKey");
    if (!simKey) throw new Error("Missing '% simKey:' line");
    if (dataCache[simKey]) {
        console.log("Skipping already cached key:", simKey);
        return null;                      // caller must handle null
    }

    const EbNO_const = list(get("EbNO_const"));

    // one colour index per error type
    const colors = {};
    for (const errKey of Type.errors) colors[errKey] = colorIndex++;

    const traceRe = /% pxVal:[ \t]*([^\n\r]*)\r?\n% errKey:[ \t]*(\w+)[\s\S]*?coordinates\s*\{([\s\S]*?)\}\s*;\s*\\addlegendentry\{(.*)\}/g;

    const perrByPx = new Map();           // px string -> perr entry, in file order

    for (const [, pxStr, errKey, coords, legend] of body.matchAll(traceRe)) {
        const pxKey = pxStr.trim();

        if (!perrByPx.has(pxKey)) {
            const perr = { px: Number(pxKey) };
            for (const k of Type.errors) {
                perr[k] = { name: "", value: null, color: getCodeColor(colors[k]),
                            lineType: LINE_TYPES[k], trace: {} };
            }
            perrByPx.set(pxKey, perr);
        }

        const entry = perrByPx.get(pxKey)[errKey];
        if (!entry) {
            console.warn(`Unknown errKey '${errKey}' at px=${pxKey}, skipped`);
            continue;
        }

        // "P$_{\mathrm{b,err}}$ name" -> "P<sub>b,err</sub> name"
        entry.name = legend.trim()
            .split(/(\$_\{\\mathrm\{.*?\}\}\$)/)
            .map(part => {
                const m = part.match(/^\$_\{\\mathrm\{(.*)\}\}\$$/);
                return m ? `<sub>${latexUnescape(m[1])}</sub>` : latexUnescape(part);
            })
            .join("");

        entry.value = [...coords.matchAll(/\(\s*[^,]+,\s*([^)]+)\)/g)].map(m => Number(m[1]));

        const { x, y } = getPlotData(EbNO_const, entry.value);
        entry.trace = addPlotData(x, y, entry.name, entry.color, entry.lineType);
    }

    const perrArr = [...perrByPx.values()];

    return {
        codeLen: Number(get("codeLen")),
        codeDim: Number(get("codeDim")),
        lenPerr: perrArr.length,          // number of px values actually parsed
        EbNO_const,
        peVals:  list(get("peVals")),
        decType: get("decType"),
        infoKey: get("infoKey"),
        simKey,
        perrArr,
        trace:   [],
    };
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
        if (cfg.code.type === "Prod" || cfg.code.type === "Concat") {
            console.log("Compound code detected");
            UI.code.value = "";     /* Compound code isn't defined in the selected list */
            UI.compoundBox.checked = true;
            UI.compoundBox.dispatchEvent(new Event("change"));  /* Event triggered required */
        } 
        else UI.code.value = cfg.code.type;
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
            default:
                break;  
        }

        /* Parsing Code Mod Information */
        {
            UI.mod.value = cfg.code.mod.op;
            UI.mod.dispatchEvent(new Event("change"));  /* Event triggered required */
            if (cfg.code.mod.op === "Extend") {
                if (cfg.code.mod.vec != "") UI.extendModBox.checked = true;
                UI.extendModBox.dispatchEvent(new Event("change"));  /* Event triggered required */
            }
            UI.vecMod.value = cfg.code.mod.vec;
            UI.pos0Mod.value = cfg.code.mod.pos[0];
            if (cfg.code.mod.pos.length == 2) 
                UI.pos1Mod.value = cfg.code.mod.pos[1];
        }
        /* Parsing Components Code Information */
        {
            for (let i = 0; i < cfg.comps.length; i++) {
                const compKey = cfg.comps.data[i].key;
                addComponentData(compKey, cfg.comps.data[i]);
            }
        }

    }

    /* Parsing Decoders Information */
    {
        UI.channelType.value = cfg.dec.channel;
        UI.channelType.dispatchEvent(new Event("change"));  /* Event triggered required */
        UI.decode.value = cfg.dec.type;
        UI.decode.dispatchEvent(new Event("change"));  /* Event triggered required */
        UI.typeRunning.value = cfg.dec.isSim;
        UI.typeRunning.dispatchEvent(new Event("change"));  /* Event triggered required */

        /* Parsing unique decoder parameters */
        switch (cfg.dec.type) {
            case "LC_OS_dec":
                UI.lc_osd.delta.value = cfg.dec.lc_os_dec.delta;
                UI.lc_osd.ellMax.value = cfg.dec.lc_os_dec.ellMax;
                break;
            case "GSA_list_dec":
                UI.GSA.mul.value = cfg.dec.GSA_list_dec.mul;
                UI.GSA.size.value = cfg.dec.GSA_list_dec.size;
                break;
            case "KVA_list_dec":
                UI.KVA.strength.value = cfg.dec.KVA_list_dec.strength;
                UI.KVA.size.value = cfg.dec.KVA_list_dec.size;
                break;
            default:
                break;
        }
        /* Parsing unique decoder parameters for compound codes */
        if (cfg.code.type === "Prod")
            UI.param["Prod"].value = cfg.dec.iteration;
    }
}

export function updateCacheData () {
    lastIndex = null;
    const list = UI.cacheData;
    /* rebuild dropdown from cache */
    list.innerHTML = "";
    /* Update the available data list if needed */
    Object.keys(dataCache).forEach((key, i) => {
        const el = document.createElement("div");
        el.className = "item";
        el.setAttribute("role", "option");
        el.dataset.value = key;     // same as opt.value
        el.textContent = key;       // same as opt.textContent
        list.appendChild(el);
    });    
}
export function getSelectedCacheKeys() {
    return [...UI.cacheData.querySelectorAll(".item.selected")]
        .map(el => el.dataset.value);
}
export function handleCacheClick(e) {
    const list = UI.cacheData;
    const item = e.target.closest(".item");
    if (!item) return;

    const items = [...list.children];
    const idx = items.indexOf(item);

    if (e.shiftKey && lastIndex !== null) {
        const [a, b] = [Math.min(lastIndex, idx), Math.max(lastIndex, idx)];
        items.forEach((el, i) => el.classList.toggle("selected", i >= a && i <= b));
    } else {
        item.classList.toggle("selected");
        lastIndex = idx;
    }
}
export function updateCodeInfo(key) {
    if (key === undefined) {
        UI.matHash.value = "xxxxxxxxx";
        UI.codeOut.textContent = "";
        return;        
    } 
    const infoKey = dataCache[key].infoKey;
    if (!infoKey) {
        UI.matHash.value = "xxxxxxxxx";
        UI.codeOut.textContent = "";
        return;        
    } 
    const info = isInfoAvailable(infoKey);
    if (info) {
        UI.matHash.value = info.hash;
        UI.codeOut.textContent = info.data;
    } else {
        UI.matHash.value = "xxxxxxxxx";
        UI.codeOut.textContent = "Information of this code is not available -- Please generate!";
    }
}

export function addComponentData (inputKey= null, cfg) {
    const key = inputKey || getUniqueKey("comp");
    if (dataComps[key]) {
        UI.compoundOut.textContent = "Component is available!";
        return;
    } else {
        dataComps[key] = {
            code: structuredClone(cfg.code),
            poly: structuredClone(cfg.poly),
        };
    }

    /* Re-build the component-dropdown */
    UI.compsData.innerHTML = "";
    Object.keys(dataComps).forEach(key => {
        const opt = document.createElement("option");
        opt.value = key;
        opt.textContent = key;
        UI.compsData.appendChild(opt);
    });
}

export function removeComponentData () {
    const keys = Array.from(UI.compsData.selectedOptions).map(opt => opt.value);
    if(keys.length === 0) return;
    keys.forEach(key => {
        /* Remove from dataCache and Web table */
        delete dataComps[key];                     
        UI.compsData.querySelector(`option[value="${key}"]`).remove();
    });    
}

export function combineComponentData () {
    if (UI.compoundCode.value === "") {
        UI.compoundOut.textContent = "Please choose the compound code";
        return 0;
    }

    const keys = [...UI.compDropZone.querySelectorAll('.chip')].map(c => c.dataset.key);
    if (keys.length < 2) {
        UI.compoundOut.textContent = "Please choose at least 2 components to combine";
        return 0;
    }
    if (keys.length > 2) {
        UI.compoundOut.textContent = "More than 2 components is not supported right now!";
        return 0;
    }

    const firstCode = dataComps[keys[0]].code;
    const comps = [firstCode];
    for (let i = 1; i < keys.length; i++) {
        /* Combining for Product code */
        const tempCode = dataComps[keys[i]].code;
        if (UI.compoundCode.value === "Prod") {
            if (firstCode.fieldVal != tempCode.fieldVal) {
                UI.compoundOut.textContent = "Components must have same field";
                return 0;
            }
            comps.push(tempCode);
        }
        /* Combining for Concatenated code */
        if (UI.compoundCode.value === "Concat") {
            comps.push(tempCode);
        }
    }
    /* Parse back to Config (still be in JS form) */
    Config.comps = comps;
    return 1;
}

export function exportCacheDataToPGF(includeLayout = true) {
    const keys = getSelectedCacheKeys();  
    let graph = ``;
    let layout = ``;
    if (keys.length === 0) {
        UI.fileOut.textContent = "Please select data to export";
        return {graph, layout};
    }

    const datasets = keys.map(key => {
        const c = dataCache[key];
        return {
            // meta, once per cache key
            codeLen:    c.codeLen,
            codeDim:    c.codeDim,
            pxPts:      c.lenPerr,
            EbNO_const: c.EbNO_const,
            peVals:     c.peVals,
            decType:    c.decType,
            infoKey:    c.infoKey,
            simKey:     key,
            // one trace per (px value, error type), skipping traces without data
            traces: c.perrArr.flatMap(perr =>
                Type.errors
                    .filter(errKey => perr[errKey].value != null)
                    .map(errKey => {
                        const { name, lineType, color, value } = perr[errKey];
                        const { x, y } = getPlotData(c.EbNO_const, value);
                        return { errKey, name, style: lineType, color, pxVal: perr.px, x, y };
                    })
            ),
        };
    });

    // "hsl(h, s%, l%)" -> pgfplots rgb colour
    const toPgfColor = hsl => {
        const m = hsl.match(/hsl\(\s*([\d.]+)\s*,\s*([\d.]+)%\s*,\s*([\d.]+)%\s*\)/);
        if (!m) return "{rgb,255:red,0;green,0;blue,0}";
        const h = ((Number(m[1]) % 360) + 360) % 360;
        const s = Number(m[2]) / 100;
        const l = Number(m[3]) / 100;
        const a = s * Math.min(l, 1 - l);
        const f = n => {
            const k = (n + h / 30) % 12;
            return Math.round((l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))) * 255);
        };
        return `{rgb,255:red,${f(0)};green,${f(8)};blue,${f(4)}}`;
    };

    const escape = str => str.replace(/[\\&%$#_{}~^]/g, c => LATEX_ESCAPES[c]);

    // "P<sub>b,err</sub> name" -> "P$_{\mathrm{b,err}}$ name"
    const toLegend = name => name
        .split(/(<sub>.*?<\/sub>)/)
        .map(part => {
            const m = part.match(/^<sub>(.*)<\/sub>$/);
            return m ? `$_{\\mathrm{${escape(m[1])}}}$` : escape(part);
        })
        .join("");

    const plots = datasets.map(m => {
        const header = `
% === dataset ===
% codeLen: ${m.codeLen}
% codeDim: ${m.codeDim}
% pxPts: ${m.pxPts}
% EbNO_const: ${m.EbNO_const}
% peVals: ${m.peVals}
% decType: ${m.decType}
% infoKey: ${m.infoKey}
% simKey: ${m.simKey}
`;

        const traces = m.traces.map(ds => {
            const coordinates = ds.x.map((xv, i) => `(${xv}, ${ds.y[i]})`).join("\n");
            const options = [
                `color=${toPgfColor(ds.color)}`,
                Type.lineStyle[ds.style],
                "thick",
            ].filter(Boolean).join(",\n");

            return `
% pxVal: ${ds.pxVal}
% errKey: ${ds.errKey}
\\addplot[
${options}
]
coordinates {
${coordinates}
};

\\addlegendentry{${toLegend(ds.name)}}
`;
        }).join("");

        return header + traces;
    }).join("\n");

    graph = includeLayout
        ? `
\\pgfplotsset{compat=1.18}

\\begin{tikzpicture}

\\input{pgf_layout.tex}

${plots}

\\end{axis}

\\end{tikzpicture}
`
        : plots;

    return { graph, layout: PGF_LAYOUT };
}
/** --------------------------------------------------------------------------------- *
 *  @file home-data.js                                                                *
 *  @author Thien Bui Vinh                                                            *
 *  Assisted-by: Mityl (Muse Spark 1.3)                                               *
 *  Assisted-by: Claude (Sonnet 5.5)                                                  *
 *  @brief Data layer of the web front-end.                                           *
 * ---------------------------------------------------------------------------------- */

/* ---------------------------------------------------------------------------------- *
 *  Structure:                                                                        *
 *    1. Imports & module state                                                       *
 *    2. Small helpers                                                                *
 *    3. Webpage -> Config / ExpConfig (parseToConfig and sub-parsers)                *
 *    4. Cache keys, availability and creation of new data / info                     *
 *    5. Cache table (webpage list of simulated data)                                 *
 *    6. Component codes (for compound codes)                                         *
 *    7. Import (matrix file, settings JSON, .tex data file)                          *
 *    8. Export (.tex / PGF data file)                                                *
 * ---------------------------------------------------------------------------------- */

/* ---------------------------------------------------------------------------------- *
 *  1. Imports & module state                                                         *
 * ---------------------------------------------------------------------------------- */
import { UI, Type, Config, ExpConfig, MOD_SPEC } from './home-config.js'
import { dataComps, dataCache, infoCache, currTraceKey } from './home-config.js'
import { LINE_TYPES, PGF_LAYOUT, LATEX_ESCAPES, UNESCAPES } from './home-config.js'
import { getPlotData, addPlotData, getCodeColor } from './home-plot.js'
import { isExtensionOf, toUnderscore, formatOctalList, triggerChange } from './home-utils.js'

let colorIndex = 1;     /* Global Color Index Counter */
let lastIndex = null;   /* Global Index for Cached Data (Shift-click range selection) */

const NO_HASH = "xxxxxxxxx";    /* Placeholder of the matrix hash (no hash available) */

/* ---------------------------------------------------------------------------------- *
 *  2. Small helpers                                                                  *
 * ---------------------------------------------------------------------------------- */
/** @brief Keys of component chips in the drop zone, in order. */
function getChipKeys() {
    return [...UI.compDropZone.querySelectorAll('.chip')].map(c => c.dataset.key);
}
/** @brief Store a code parameter in run and export configs. */
function setCodeParam(key, value) {
    Config.code[key] = value;
    ExpConfig.code[key] = value;
}
/** @brief Store a simulation parameter in run and export configs. */
function setSimParam(key, value) {
    Config.sim[key] = value;
    ExpConfig.sim[key] = value;
}
/** @brief Set up erasure slider; enable/disable by number of erasure rates (px). */
export function setupErasureSlider(lenPerr) {
    if (lenPerr > 1) {
        UI.erasureOut.value       = 0.0;            /* px value */
        UI.erasureSlider.value    = 0;              /* px index */
        UI.erasureSlider.max      = lenPerr - 1;
        UI.erasureSlider.disabled = false;
    } else UI.erasureSlider.disabled = true;
}

/* ---------------------------------------------------------------------------------- *
 *  3. Webpage -> Config                                                              *
 * ---------------------------------------------------------------------------------- */
/** @brief Parse the webpage form into Config / ExpConfig. */
export function parseToConfig (type) {
    /* Reset Export Simulation Settings */
    ExpConfig.sim = {};
    ExpConfig.code = {};
    ExpConfig.dec = {};
    ExpConfig.poly = {};
    ExpConfig.comps = {};
    ExpConfig.comps.length = 0;
    ExpConfig.shareURL = ``;

    if (type === "POLY_CALC_EVENT") {
        if (UI.polyDegBox.checked) {
            Config.code.fieldVal = parseInt(UI.field.value);
            Config.poly.deg = parseInt(UI.polyDeg.value);
            Config.poly.vec = "0";
            return 1;
        }
        if (UI.polyVecBox.checked) {
            Config.code.fieldVal = parseInt(UI.field.value);
            Config.poly.vec = UI.polyVec.value;
        }
    }
    parseFieldConfig();
    if (type === "LUT_TABLE_EXP_EVENT") return 1;
    if (parseCodeConfig() === 0) return 0;
    if (type === "GEN_INFO_EVENT") {
        Config.sim.isInfoOnly = true;
        return 1;
    }
    if (parseCompoundConfig() === 0) return 0;
    if (parseDecoderConfig() === 0) return 0;
    parseSimConfig();
    return 1;
}

/** @brief Parse field configuration from the form. */
function parseFieldConfig() {
    const fieldVal = parseInt(UI.field.value);
    const polyDeg = parseInt(UI.polyDeg.value);
    const polyVec = toUnderscore(UI.polyVec.value);

    if (UI.extFieldBox.checked === true) {
        UI.msgOut.textContent = `Currently run with Base-Field=${fieldVal} ` +
                                `& Deg=${polyDeg} & Vec=${polyVec}`;
        Config.code.fieldVal = fieldVal ** polyDeg;
        Config.poly.deg = polyDeg;
        Config.poly.vec = polyVec;
    } else {
        UI.msgOut.textContent = `Currently Run with Base-Field=${fieldVal}`;
        Config.code.fieldVal = fieldVal;
        Config.poly.deg = 1;
        Config.poly.vec = "0";
    }

    /* Parsing to Export Setting Config (Base-field, not the extended one) */
    ExpConfig.code.fieldVal = fieldVal;
    ExpConfig.poly.deg = Config.poly.deg;
    ExpConfig.poly.vec = Config.poly.vec;
    return 1;
}

/** @brief Parse simulation configuration from the form. */
function parseSimConfig() {
    Config.sim.isInfoOnly = false;
    setSimParam("goalVal", parseInt(UI.goal.value));
    setSimParam("maxVal", parseInt(UI.max.value));
    setSimParam("startVal", parseInt(UI.startEbN0.value));
    setSimParam("stopVal", parseInt(UI.stopEbN0.value));
    setSimParam("stepVal", parseFloat(UI.stepEbN0.value));
    setSimParam("seedVal", parseInt(UI.seed.value));
    if (UI.erasureBox.checked) {
        setSimParam("stopPxVal", parseFloat(UI.erasureStop.value));
        setSimParam("stepPxVal", parseFloat(UI.erasureStep.value));
    } else {
        setSimParam("stopPxVal", 0);
        setSimParam("stepPxVal", 0.05);
    }
}

/** @brief Parse single-code configuration (incl. modification) from the form. */
function parseCodeConfig() {
    const codeType = UI.code.value;

    /* Assertion for valid code type */
    if (codeType === "") {
        UI.runOut.textContent = "Please Select Code!";
        return 0;
    }
    setCodeParam("type", codeType);
    setCodeParam("isDual", UI.dualBox.checked);
    setCodeParam("isSys", UI.stdBox.checked);

    /* Additional assertion is required for Subfield SubCode codes */
    if (codeType === "BCH" || codeType === "Alt" || codeType === "Gop") {
        if (UI.extFieldBox.checked === false) {
            UI.runOut.textContent = "Please enable extension field for Subfield Subccode code";
            return 0;
        }
        if (UI.polyDegBox.checked === false && UI.polyVecBox.checked === false) {
            UI.runOut.textContent = "Please calculate Irreducible polynomial " +
                                    "for the extension field";
            return 0;
        }
    }

    /* Parsing additional code parameters for different code types */
    if (codeType === "Lin") {
        if (UI.GMatBox.checked) Config.code.matrix.type = "G";
        else if (UI.HMatBox.checked) Config.code.matrix.type = "H";
        else {
            UI.runOut.textContent = "Please choose Matrix Type";
            return 0;
        }
        Config.code.matrix.value = getMatrix(UI.matrix.value);
        Config.code.matrix.hash = getHashMatrix(Config.code.matrix);

        /* Parsing to Export Setting Config */
        ExpConfig.code.matrix = {
            type  : Config.code.matrix.type,
            value : Config.code.matrix.value,
            hash  : Config.code.matrix.hash
        };
    }
    else if (codeType === "Gol")
        Config.code.paramVal = 0;
    else if (codeType === "RM") {
        setCodeParam("orderVal", parseInt(UI.order.value));
        setCodeParam("paramVal", parseInt(UI.param["RM"].value));
    }
    else if (codeType === "CC") {
        setCodeParam("octalList", formatOctalList(UI.octals.value));
        setCodeParam("paramVal", parseInt(UI.param["CC"].value));
    }
    else if (codeType === "RS" || codeType === "BCH") {
        setCodeParam("alpha", parseInt(UI.alpha[codeType].value));
        setCodeParam("b", parseInt(UI.b[codeType].value));
        setCodeParam("paramVal", parseInt(UI.param[codeType].value));
    }
    else if (codeType === "GRS" || codeType === "Alt") {
        setCodeParam("locator", getVector(UI.locator[codeType].value));
        setCodeParam("multiplier", getVector(UI.multiplier[codeType].value));
        setCodeParam("paramVal", parseInt(UI.param[codeType].value));
    }
    else if (codeType === "Gop") {
        setCodeParam("locator", getVector(UI.locator[codeType].value));
        setCodeParam("paramVal", parseInt(UI.param[codeType].value));
    }
    /* The remaining code requires only paramVal */
    else setCodeParam("paramVal", parseInt(UI.param[codeType].value));

    /* Parsing mod code parameters: parse exactly the fields the webpage shows (MOD_SPEC) */
    {
        const spec = MOD_SPEC[UI.mod.value] ?? { show: [] };
        const modKeys = [...spec.show];
        if (!UI.extendModBox.checked && spec.showIfNotExtended)
            modKeys.push(...spec.showIfNotExtended);

        /* Reset to initial state */
        Config.code.mod.pos = [];   /* JS array (containing pos0 & pos1) */
        Config.code.mod.vec = "";

        Config.code.mod.op = Type.mod[UI.mod.value];
        if (modKeys.includes("pos0")) Config.code.mod.pos.push(parseInt(UI.pos0Mod.value));
        if (modKeys.includes("pos1")) Config.code.mod.pos.push(parseInt(UI.pos1Mod.value));
        if (modKeys.includes("vec"))  Config.code.mod.vec = getVector(UI.vecMod.value);

        /* Parsing to Export Setting Config */
        ExpConfig.code.mod = {
            op  : UI.mod.value,
            pos : Config.code.mod.pos,
            vec : Config.code.mod.vec
        };
    }
    /* Parsing compound codes */
    /* |--> see "combineComponentData()" */
    return 1;
}

/** @brief Parse compound-code configuration from the form. */
function parseCompoundConfig() {
    if (UI.compoundBox.checked !== true) {
        Config.comps = [];      /* Reset comps JS array */
        return 1;
    }

    /* Assertion for the code is already combined */
    if (Config.comps.length < 2) {
        UI.runOut.textContent = "Please combine code components first!";
        return 0;
    }
    /* Copy "code" & "poly" from the first comp (Outer code), independent on the webpage */
    const keys = getChipKeys();
    Config.code = structuredClone(dataComps[keys[0]].code);     /* inherit fieldVal */
    Config.poly = structuredClone(dataComps[keys[0]].poly);     /* inherit polyInfo */
    /* Overwrite the code type */
    Config.code.type = UI.compoundCode.value;
    console.log("INFO: Code type is overwritten to", Config.code.type);
    if (Config.code.type === "Prod") {
        /* Ensure all components are in standard form */
        dataComps[keys[0]].code.isSys = true;
        dataComps[keys[1]].code.isSys = true;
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
        ExpConfig.comps.data = compKeys.map(key => ({
            key,
            code : structuredClone(dataComps[key].code),
            poly : structuredClone(dataComps[key].poly)
        }));
    }
    return 1;
}

/** @brief Parse decoder configuration from the form. */
function parseDecoderConfig() {
    /* Assertions for decoder types */
    if (UI.channelType.value === "soft") {
        if (parseInt(UI.field.value) !== 2) {
            UI.runOut.textContent = "Soft decoding is ONLY available for Finite Field of 2^m";
            return 0;
        }
    }
    if (UI.channelType.value === "" && UI.typeRunning.value === "sim") {
        UI.runOut.textContent = "Please Select Channel Type!";
        return 0;
    }
    Config.dec.channel = Type.channels[UI.channelType.value];

    /* Parsing to Export Setting Config */
    ExpConfig.dec.channel = UI.channelType.value;

    /* Parsing decoder parameters */
    if (UI.decode.value === "") {
        UI.runOut.textContent = "Please Select Decoding Type!";
        return 0;
    }
    else if (UI.decode.value === "BP_dec") {
        Config.dec.param = parseInt(UI.decParam["BP_dec"].value);

        /* Parsing to Export Setting Config */
        ExpConfig.dec.param = Config.dec.param;
    }

    /* Additional Decoding Information for produc-codes */
    else if (Config.code.type === "Prod")  {
        Config.dec.param = parseInt(UI.decParam["Prod"].value);

        /* Parsing to Export Setting Config */
        ExpConfig.dec.param = Config.dec.param;
    }
    else if (UI.decode.value === "LC_OS_dec") {
        Config.dec.LC_OS.delta = parseInt(UI.lc_osd.delta.value);
        Config.dec.LC_OS.ellMax = parseInt(UI.lc_osd.ellMax.value);

        /* Parsing to Export Setting Config */
        ExpConfig.dec.LC_OS = {
            delta  : Config.dec.LC_OS.delta,
            ellMax : Config.dec.LC_OS.ellMax
        };
    }
    else if (UI.decode.value === "GSA_list_dec") {
        Config.dec.GSA.mul = parseInt(UI.GSA.mul.value);
        Config.dec.GSA.size = parseInt(UI.GSA.size.value);

        /* Parsing to Export Setting Config */
        ExpConfig.dec.GSA = {
            mul  : Config.dec.GSA.mul,
            size : Config.dec.GSA.size
        };
    }
    else if (UI.decode.value === "KVA_list_dec") {
        Config.dec.KVA.strength = parseInt(UI.KVA.strength.value);
        Config.dec.KVA.size = parseInt(UI.KVA.size.value);

        /* Parsing to Export Setting Config */
        ExpConfig.dec.KVA = {
            strength : Config.dec.KVA.strength,
            size     : Config.dec.KVA.size
        };
    }
    Config.dec.type = Type.decoding[UI.decode.value];
    Config.dec.isSim = Type.running[UI.typeRunning.value];

    /* Parsing to Export Setting Config */
    ExpConfig.dec.type = UI.decode.value;
    ExpConfig.dec.isSim = UI.typeRunning.value;

    return 1;
}

/* ----------------- Text -> C++ literal helpers (matrix / vector) ------------------ */
/** @brief Convert matrix text to a C++ literal / entries. */
function getMatrix(input) {
    const normalized = input
        .replace(/\r/g, '')
        /* remove matrix decorations */
        .replace(/[⌈⌉⌊⌋]/g, '')
        .replace(/\|/g, ' ')   /* important: turn pipes into spaces */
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

/** @brief Hash a matrix configuration for cache keys. */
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

/** @brief Convert vector text to entries. */
function getVector(input) {
    const normalized = input
        .replace(/\r/g, "")
        /* Remove vector/matrix decorations */
        .replace(/[{}()[\]⌈⌉⌊⌋]/g, "")
        .replace(/\|/g, " ")
        .trim();

    const elements = normalized
        .split(/[\s,;]+/)   /* Split on spaces, commas, or semicolons */
        .filter(Boolean);

    return `{${elements.join(",")}}`;
}

/* ---------------------------------------------------------------------------------- *
 *  4. Cache keys and new data                                                        *
 * ---------------------------------------------------------------------------------- */
/** @brief Build the unique cache key for a configuration. */
function getUniqueKey(type) {
    /* Construct unique key for each run */
    const code = Config.code;
    let key_prefix = ``;

    /* Using base field for labelling the subfield codes */
    if (code.type === "BCH" || code.type === "Alt" || code.type === "Gop") {
        const baseFieldVal = Math.round(code.fieldVal ** (1/Config.poly.deg));
        key_prefix = `${code.type}<F${baseFieldVal}> (PolyVec ${Config.poly.vec})`;
    }
    else
        key_prefix = `${code.type}<F${code.fieldVal}> (PolyVec ${Config.poly.vec})`;

    let key_infix = ``;
    if (code.type === "Lin") key_infix += ` (Hash: ${code.matrix.hash})`;
    else if (code.type === "RM")
        key_infix += ` (Order: ${code.orderVal} Length: ${code.paramVal})`;
    else if (code.type === "RS")
        key_infix += ` (alpha: ${code.alpha} b: ${code.b} k: ${code.paramVal})`;
    else if (code.type === "BCH")
        key_infix += ` (alpha: ${code.alpha} b: ${code.b} d: ${code.paramVal})`;
    else if (code.type === "GRS")
        key_infix += ` (a: ${code.locator} d: ${code.multiplier} k: ${code.paramVal})`;
    else if (code.type === "Alt")
        key_infix += ` (a: ${code.locator} d: ${code.multiplier} d: ${code.paramVal})`;
    else if (code.type === "Gop")
        key_infix += ` (a: ${code.locator} k: ${code.paramVal})`;
    else if (code.type === "CC")
        key_infix += ` (G_cc: ${code.octalList} L: ${code.paramVal})`;
    else if (code.type === "Prod") {
        key_prefix = `${code.type}<F${code.fieldVal}>`;
        key_infix += ` [${getChipKeys().join(' X ')}]`;
    }
    else if (code.type === "Concat") {
        key_prefix = `${code.type}<F${code.fieldVal}>`;
        key_infix += ` [${getChipKeys().join(' X ')})]`;
    }
    else if (code.type != "Gol") key_infix += ` (Param: ${code.paramVal})`;

    /* code mod options */
    if (UI.mod.value != "Idle")
        key_infix += ` (Mod:${UI.mod.value}-p:[${code.mod.pos}]-v:${code.mod.vec})`;

    let key_posfix = ``;
    if (code.isSys === true) key_posfix += ` (sys)`;

    /* Building component code information only */
    if (type === "comp") {
        return `${key_prefix}${key_infix}${key_posfix}`;
    }

    /* Duality not supported for Compound codes */
    if (code.isDual === true) key_posfix += ` (dual)`;

    /* Running code information only */
    if (type === "info") return `${key_prefix}${key_infix}${key_posfix}`;

    /* Running simulation or calculation */
    const decode = Config.dec;
    if (UI.typeRunning.value === "sim") {
        key_posfix += ` (${UI.channelType.value})`;
        if (UI.decode.value === "BP_dec") {
            key_posfix += ` (${UI.decode.value}` +
                          ` Iteration-max: ${decode.param})`;
        }
        else if (UI.decode.value === "LC_OS_dec") {
            key_posfix += ` (${UI.decode.value}` +
                          ` Delta: ${decode.LC_OS.delta}` +
                          ` EllMax: ${decode.LC_OS.ellMax})`;
        }
        else if (UI.decode.value === "GSA_list_dec") {
            key_posfix += ` (${UI.decode.value}` +
                          ` Multi: ${decode.GSA.mul}` +
                          ` Size: ${decode.GSA.size})`;
        }
        else if (UI.decode.value === "KVA_list_dec") {
            key_posfix += ` (${UI.decode.value}` +
                          ` Strength: ${decode.KVA.strength}` +
                          ` Size: ${decode.KVA.size})`;
        }
        if (code.type === "Prod") {
            key_posfix += ` (${UI.decode.value}` +
                          ` Iteration: ${decode.param})`;
        }
        else key_posfix += ` (${UI.decode.value})`;
    }
    else {
        key_posfix = ` (${UI.typeRunning.value}) (${UI.channelType.value}) (${UI.decode.value})`;
    }
    key_posfix += ` ( Goal ${Config.sim.goalVal}-Sym-errors Max:${Config.sim.maxVal}` +
                    ` (${Config.sim.startVal}dB->${Config.sim.stopVal}dB` +
                    ` Step: ${Config.sim.stepVal}) )`;
    if (UI.erasureBox.checked) key_posfix += ` (px: 0.0->${Config.sim.stopPxVal}-` +
                                             `Step:${Config.sim.stepPxVal})`;

    return `${key_prefix}${key_infix}${key_posfix}`;
}

/** @brief Whether simulation data is available in cache. */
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

/** @brief Whether code info is available in cache. */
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

/** @brief Id for a new simulation-data entry. */
export function getIdDataNew () {
    return {
        code: Config.code,
        polyDeg: Config.poly.deg,
        decode: Config.dec,
        infoKey: getUniqueKey("info"),
        key: getUniqueKey("default"),
        UI: {
            mod: UI.mod.value,
            typeRunning: UI.typeRunning.value,
            decode: UI.decode.value,
            channelType: UI.channelType.value
        }
    };
}
/** @brief Create/store a new simulation-data entry from a result. */
export function getDataNew (res, id) {
    const code = id.code;
    const polyDeg = id.polyDeg;
    const decode = id.decode;

    let codeTag = '';
    if (code.type === "BCH" || code.type === "Alt" || code.type === "Gop") {
        const baseFieldVal = Math.round(code.fieldVal ** (1/Config.poly.deg));
        codeTag = `[F${baseFieldVal};${res.codeLen},${res.codeDim}]`;
    }
    else
        codeTag = `[F${code.fieldVal};${res.codeLen},${res.codeDim}]`;

    let newName = `${code.type} ${codeTag}`;
    if (id.UI.mod != "Idle") newName += ` (${id.UI.mod})`;
    if (id.UI.typeRunning === "sim") {
        newName += ` ${id.UI.decode} (${id.UI.channelType})`;
        /* Include 'max-iteration' for BP decoding */
        if (id.UI.decode === "BP_dec")
            newName += ` (it-max:${decode.param})`;
        /* Include 'delta' & 'ellMax' for LC-OS list decoding */
        if (id.UI.decode === "LC_OS_dec")
            newName += ` (d:${decode.LC_OS.delta},e:${decode.LC_OS.ellMax})`;
        /* Include 'mul' & 'size' for GSA list decoding */
        if (id.UI.decode === "GSA_list_dec")
            newName += ` (m:${decode.GSA.mul},l:${decode.GSA.size})`;
        /* Include 'str' & 'size' for KVA list decoding */
        if (id.UI.decode === "KVA_list_dec")
            newName += ` (s:${decode.KVA.strength},l:${decode.KVA.size})`;
        /* Include 'iteration' for Product codes */
        if (code.type === "Prod")
            newName += ` (it:${decode.param})`;
    }
    else newName += ` ${id.UI.decode} (${id.UI.typeRunning})`;

    let wordErrName = `P<sub>w,err</sub> ${newName}`;
    /* Bhattacharyya Bound as wordErr in ML Decoding (calc) */
    if (decode.type === Type.decoding.ML_dec && !decode.isSim) {
        wordErrName = `Bhattacharyya Bound of ${code.type} ${codeTag} (${id.UI.channelType})`;
    }

    const dataNew = {
        fieldVal    : code.fieldVal,
        polyDeg     : polyDeg,
        codeType    : code.type,
        codeLen     : res.codeLen,
        codeDim     : res.codeDim,
        lenPerr     : res.lenPerr,
        EbN0_const  : res.EbN0_const,
        peVals      : res.peVals,
        Shannons    : res.Shannons,
        decType     : id.UI.decode,
        infoKey     : id.infoKey,
        perrArr     : [],
        trace       : []
    };

    /* Assign same color for each error traces for every px data */
    const colors = {};
    for (const errKey of Type.errors) {
        colors[errKey] = colorIndex++;
    }
    const makeErrEntry = (errKey, name, value) => ({
        name,
        value,
        color: getCodeColor(colors[errKey]),
        lineType: LINE_TYPES[errKey],
        trace: {}
    });
    for (let i = 0; i < res.lenPerr; i++) {
        const resPerr = res.perr[i];
        const perr = {
            px: resPerr.px,
            symErr: makeErrEntry("symErr", `P<sub>s,err</sub> ${newName}`, resPerr.symErr),
            wordTot: makeErrEntry("wordTot", `P<sub>w,tot</sub> ${newName}`,
                         resPerr.wordErr.map((word, idx) => word + resPerr.wordFail[idx])),
            wordErr: makeErrEntry("wordErr", wordErrName, resPerr.wordErr),
            wordFail: makeErrEntry("wordFail", `P<sub>w,fail</sub> ${newName}`, resPerr.wordFail)
        };
        /* Add Sym-Error and Word-Error traces for each px value */
        for (const errKey of Type.errors) {
            if (perr[errKey].value == null) continue;
            const {x, y} = getPlotData(res.EbN0_const, perr[errKey].value);
            perr[errKey].trace = addPlotData(x, y,
                                             perr[errKey].name,
                                             perr[errKey].color,
                                             perr[errKey].lineType);
        }
        dataNew.perrArr.push(perr);
    }

    /* Store in dataCache */
    const key = id.key;
    dataCache[key] = structuredClone(dataNew);

    /* Initialize Erasure rate in "Plotting area" */
    setupErasureSlider(res.lenPerr);
    currTraceKey.value = key;       /* Set currTraceKey */
    return dataNew;
}

/** @brief Id for a new code-info entry. */
export function getIdInfoNew () {
    return {
        key: getUniqueKey("info"),
        code: UI.code.value,
        hash: Config.code.matrix.hash
    };
}
/** @brief Create/store a new code-info entry from a result. */
export function getInfoNew (res, id) {
    const key = id.key;
    /* Matrix Hash applies only for LinearCode type */
    let hash = NO_HASH;
    if (id.code === "Lin") {
        hash = id.hash;
    }
    /* Remove 'bold' text from msg */
    const info = res.infoMsg.replace(/\x1B\[[0-9;]*m/g, '');

    infoCache[key] = {
        hash : hash,
        data : info
    };
    return infoCache[key];
}

/* ---------------------------------------------------------------------------------- *
 *  5. Cache table                                                                    *
 * ---------------------------------------------------------------------------------- */
/** @brief Refresh the cache table in the webpage. */
export function updateCacheData () {
    lastIndex = null;
    const list = UI.cacheData;
    /* rebuild dropdown from cache */
    list.innerHTML = "";
    /* Update the available data list if needed */
    Object.keys(dataCache).forEach(key => {
        const el = document.createElement("div");
        el.className = "item";
        el.setAttribute("role", "option");
        el.dataset.value = key;     /* same as opt.value */
        el.textContent = key;       /* same as opt.textContent */
        list.appendChild(el);
    });
}
/** @brief Keys of selected cache-table rows. */
export function getSelectedCacheKeys() {
    return [...UI.cacheData.querySelectorAll(".item.selected")]
        .map(el => el.dataset.value);
}
/** @brief Handle clicks (incl. shift-range) on the cache table. */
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
/** @brief Show code information for a cache key. */
export function updateCodeInfo(key) {
    const infoKey = (key === undefined) ? undefined : dataCache[key]?.infoKey;
    if (!infoKey) {
        UI.matHash.value = NO_HASH;
        UI.codeOut.textContent = "";
        return;
    }
    const info = isInfoAvailable(infoKey);
    if (info) {
        UI.matHash.value = info.hash;
        UI.codeOut.textContent = info.data;
    } else {
        UI.matHash.value = NO_HASH;
        UI.codeOut.textContent = "Information of this code is not available";
    }
}

/* ---------------------------------------------------------------------------------- *
 *  6. Component codes                                                                *
 * ---------------------------------------------------------------------------------- */
/** @brief Add a component code to the compound-code zone. */
export function addComponentData (inputKey = null, cfg) {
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

/** @brief Update the drop-zone placeholder text. */
export function updateDropZonePlaceholder() {
    if (UI.compDropZone.querySelector('.chip')) return;
    UI.compDropZone.classList.remove('has-items');
    UI.compDropZone.textContent = 'Drop components here';
}
/** @brief Remove component code(s) from the drop zone. */
export function removeComponentData () {
    const keys = Array.from(UI.compsData.selectedOptions).map(opt => opt.value);
    if(keys.length === 0) return;
    let chipRemoved = false;
    keys.forEach(key => {
        /* Remove from dataComps, Web table and the compound drop zone */
        delete dataComps[key];
        [...UI.compsData.options].find(o => o.value === key)?.remove();
        UI.compDropZone.querySelectorAll('.chip').forEach(chip => {
            if (chip.dataset.key !== key) return;
            chip.remove();
            chipRemoved = true;
        });
    });

    if (chipRemoved) {
        updateDropZonePlaceholder();
        Config.comps = [];      /* the combined components are outdated */
        UI.compoundOut.textContent = "Removed component(s) also taken out of the drop zone";
    }
}

/** @brief Combine component codes into a compound config. */
export function combineComponentData () {
    if (UI.compoundCode.value === "") {
        UI.compoundOut.textContent = "Please choose the compound code";
        return 0;
    }

    const keys = getChipKeys();
    if (keys.length < 2) {
        UI.compoundOut.textContent = "Please choose 2 components to combine";
        return 0;
    }
    if (keys.length > 2) {
        UI.compoundOut.textContent = "More than 2 components is not supported right now!";
        return 0;
    }
    for (let i = 1; i < keys.length; i++) {
        if (!dataComps[keys[i]]) {
            /* The keys in dropzone are removed by user */
            UI.compoundOut.textContent = "The component is removed, please add again";
            return 0;
        }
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
            if (firstCode.isSys !== true) {
                UI.compoundOut.textContent = "Components require in standard form!";
                return 0;
            }
            comps.push(tempCode);
        }
        /* Combining for Concatenated code */
        if (UI.compoundCode.value === "Concat") {
            if (!isExtensionOf(firstCode.fieldVal, tempCode.fieldVal)) {
                UI.compoundOut.textContent = "Outer field must be an extension of the inner field";
                return 0;
            }
            comps.push(tempCode);
        }
    }
    /* Parse back to Config (still be in JS form) */
    Config.comps = comps;
    return 1;
}

/* ---------------------------------------------------------------------------------- *
 *  7. Import                                                                         *
 * ---------------------------------------------------------------------------------- */
/* ---------------------------------- Matrix file ----------------------------------- */
/** @brief Parse an imported matrix file (G/H). */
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
        /* metadata */
        if (line.startsWith('#')) {
            const mName = line.match(/^#\s*name:\s*(\S+)/i);
            const mRows = line.match(/^#\s*rows:\s*(\d+)/i);
            const mCols = line.match(/^#\s*columns:\s*(\d+)/i);

            if (mName) name = mName[1];
            if (mRows) expectedRows = Number(mRows[1]);
            if (mCols) expectedCols = Number(mCols[1]);

            continue;
        }

        /* matrix data line */
        const row = line
            .split(/\s+/)
            .filter(x => x.length > 0)
            .map(Number);

        if (row.length > 0) {
            dataRows.push(row);
        }
    }

    /* optional validation */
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
    Config.code.matrix.value = getMatrix(matrixText);
    Config.code.matrix.hash = getHashMatrix(Config.code.matrix);

    const matrixType = (name && /^[HG]_?$/i.test(name)) ? name[0].toUpperCase() : "G";
    Config.code.matrix.type = matrixType;
    UI.GMatBox.checked = (matrixType === "G");
    UI.HMatBox.checked = (matrixType === "H");
}

/* --------------------------------- Settings JSON ---------------------------------- */
/** @brief Parse imported settings JSON into the form. */
export function parseJSONSettingFile (text) {
    const cfg = JSON.parse(text);
    /* Parsing Field Information */
    {
        UI.field.value = cfg.code.fieldVal;
        UI.extFieldBox.checked = cfg.poly.vec != "0";
        triggerChange(UI.extFieldBox);
        UI.polyDeg.value = cfg.poly.deg;
        UI.polyVec.value = cfg.poly.vec;
    }

    /* Parsing Simulation Information */
    {
        UI.goal.value = cfg.sim.goalVal;
        UI.max.value = cfg.sim.maxVal;
        UI.startEbN0.value = cfg.sim.startVal;
        UI.stopEbN0.value = cfg.sim.stopVal;
        UI.stepEbN0.value = cfg.sim.stepVal;
        UI.seed.value = cfg.sim.seedVal;
        UI.erasureBox.checked = cfg.sim.stopPxVal != 0;
        triggerChange(UI.erasureBox);
        UI.erasureStop.value = cfg.sim.stopPxVal;
        UI.erasureStep.value = cfg.sim.stepPxVal;
    }

    /* Parsing Code Information */
    {
        if (cfg.code.type === "Prod" || cfg.code.type === "Concat") {
            console.log("Compound code detected");
            UI.code.value = "Rep";     /* default */
            UI.compoundBox.checked = true;
            triggerChange(UI.compoundBox);
            UI.compoundCode.value = cfg.code.type;
            triggerChange(UI.compoundCode);
        }
        else {
            UI.code.value = cfg.code.type;
        }
        triggerChange(UI.code);
        UI.dualBox.checked = cfg.code.isDual;
        UI.stdBox.checked = cfg.code.isSys;

        /* Lin/Gol/Prod/Concat have no param field in UI.param */
        if (UI.param[cfg.code.type])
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
            case "BCH":
                UI.alpha[cfg.code.type].value = cfg.code.alpha;
                UI.b[cfg.code.type].value = cfg.code.b;
                break;
            case "GRS":
            case "Alt":
                UI.locator[cfg.code.type].value = cfg.code.locator;
                UI.multiplier[cfg.code.type].value = cfg.code.multiplier;
                break;
            case "Gop":
                UI.locator[cfg.code.type].value = cfg.code.locator;
                break;
            case "CC":
                UI.octals.value = cfg.code.octalList;
                break;
            case "Prod":
            case "Concat":
                /* Do nothing */
                break;
            default:
                break;
        }

        /* Parsing Code Mod Information */
        {
            UI.mod.value = cfg.code.mod.op;
            triggerChange(UI.mod);
            if (cfg.code.mod.op === "Extend") {
                if (cfg.code.mod.vec != "") UI.extendModBox.checked = true;
                triggerChange(UI.extendModBox);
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
        UI.typeRunning.value = cfg.dec.isSim;
        triggerChange(UI.typeRunning);
        UI.channelType.value = cfg.dec.channel;
        triggerChange(UI.channelType);
        UI.decode.value = cfg.dec.type;
        triggerChange(UI.decode);

        /* Parsing unique decoder parameters */
        switch (cfg.dec.type) {
            case "BP_dec":
                UI.decParam[cfg.dec.type].value = cfg.dec.param;
                break;
            case "LC_OS_dec":
                UI.lc_osd.delta.value = cfg.dec.LC_OS.delta;
                UI.lc_osd.ellMax.value = cfg.dec.LC_OS.ellMax;
                break;
            case "GSA_list_dec":
                UI.GSA.mul.value = cfg.dec.GSA.mul;
                UI.GSA.size.value = cfg.dec.GSA.size;
                break;
            case "KVA_list_dec":
                UI.KVA.strength.value = cfg.dec.KVA.strength;
                UI.KVA.size.value = cfg.dec.KVA.size;
                break;
            default:
                break;
        }
        /* Parsing unique decoder parameters for compound codes */
        if (cfg.code.type === "Prod")
            UI.decParam["Prod"].value = cfg.dec.param;
    }
}

/* --------------------------------- .tex data file --------------------------------- */
/** @brief Undo LaTeX escaping in imported text (e.g. "P\_x" -> "P_x"). */
function latexUnescape(str) {
    return str.replace(
        /\\textbackslash |\\textasciitilde |\\textasciicircum |\\([&%$#_{}])/g,
        (match, char) => char ?? UNESCAPES[match]
    );
}

/** @brief Parse one dataset block from a .tex data file. */
function parseDataset(body, seen) {
    const get  = name => body.match(new RegExp(`^% ${name}:[ \\t]*(.*)$`, "m"))?.[1]?.trim();
    const list = s => (s ? s.split(",").map(Number) : []);

    const simKey = get("simKey");
    if (!simKey) throw new Error("Missing '% simKey:' line");
    if (dataCache[simKey] || seen.has(simKey)) {
        console.log("Skipping already cached key:", simKey);
        return null;
    }
    seen.add(simKey);

    const EbN0_const = list(get("EbN0_const"));

    /* one colour index per error type */
    const colors = {};
    for (const errKey of Type.errors) colors[errKey] = colorIndex++;

    /* One trace = "% pxVal" + "% errKey" + PGF coordinates + legend entry */
    const traceRe = new RegExp([
        String.raw`% pxVal:[ \t]*([^\n\r]*)\r?\n`,
        String.raw`% errKey:[ \t]*(\w+)`,
        String.raw`[\s\S]*?coordinates\s*\{([\s\S]*?)\}`,
        String.raw`\s*;\s*\\addlegendentry\{(.*)\}`
    ].join(""), "g");

    const perrByPx = new Map();         /* px string -> perr entry, in file order */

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

        /* "P$_{\mathrm{b,err}}$ name" -> "P<sub>b,err</sub> name" */
        entry.name = legend.trim()
            .split(/(\$_\{\\mathrm\{.*?\}\}\$)/)
            .map(part => {
                const m = part.match(/^\$_\{\\mathrm\{(.*)\}\}\$$/);
                return m ? `<sub>${latexUnescape(m[1])}</sub>` : latexUnescape(part);
            })
            .join("");

        entry.value = [...coords.matchAll(/\(\s*[^,]+,\s*([^)]+)\)/g)].map(m => Number(m[1]));

        const { x, y } = getPlotData(EbN0_const, entry.value);
        entry.trace = addPlotData(x, y, entry.name, entry.color, entry.lineType);
    }

    const perrArr = [...perrByPx.values()];

    return {
        fieldVal: Number(get("fieldVal")),
        polyDeg: Number(get("polyDeg")),
        codeType: get("codeType"),
        codeLen: Number(get("codeLen")),
        codeDim: Number(get("codeDim")),
        lenPerr: perrArr.length,        /* number of px values actually parsed */
        EbN0_const,
        peVals:  list(get("peVals")),
        Shannons: list(get("Shannons")),
        decType: get("decType"),
        infoKey: get("infoKey"),
        simKey,
        perrArr,
        trace:   [],
    };
}

/** @brief Parse an imported .tex data file into cache. */
export function parseTexDataFile(text) {
    const marker = "% === dataset ===";
    const blocks = text.split(marker).slice(1);
    if (blocks.length === 0) throw new Error("No '% === dataset ===' block found");
    /* guards against duplicate simKeys inside one file */
    const seen = new Set();
    const datasets = [];
    for (const body of blocks) {
        const ds = parseDataset(body, seen);
        /* skip cached / duplicate datasets */
        if (ds) datasets.push(ds);
    }
    return datasets;
}
/* ---------------------------------------------------------------------------------- *
 *  8. Export                                                                         *
 * ---------------------------------------------------------------------------------- */
/** @brief Export cached data as a .tex / PGF data file. */
export function exportCacheDataToPGF(includeLayout = true) {
    const keys = getSelectedCacheKeys();
    if (keys.length === 0) {
        UI.fileOut.textContent = "Please select data to export";
        return { graph: ``, layout: `` };
    }

    const datasets = keys.map(key => {
        const c = dataCache[key];
        return {
            /* meta, once per cache key */
            fieldVal    : c.fieldVal,
            polyDeg     : c.polyDeg,
            codeType    : c.codeType,
            codeLen     : c.codeLen,
            codeDim     : c.codeDim,
            pxPts       : c.lenPerr,
            EbN0_const  : c.EbN0_const,
            peVals      : c.peVals,
            Shannons    : c.Shannons,
            decType     : c.decType,
            infoKey     : c.infoKey,
            simKey      : key,
            /* one trace per (px value, error type), skipping traces without data */
            traces: c.perrArr.flatMap(perr =>
                Type.errors
                    .filter(errKey => perr[errKey].value != null)
                    .map(errKey => {
                        const { name, lineType, color, value } = perr[errKey];
                        const { x, y } = getPlotData(c.EbN0_const, value);
                        return { errKey, name, style: lineType, color, pxVal: perr.px, x, y };
                    })
            ),
        };
    });

    /* "hsl(h, s%, l%)" -> pgfplots rgb colour */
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

    const texEscape = str => str.replace(/[\\&%$#_{}~^]/g, c => LATEX_ESCAPES[c]);

    /* "P<sub>b,err</sub> name" -> "P$_{\mathrm{b,err}}$ name" */
    const toLegend = name => name
        .split(/(<sub>.*?<\/sub>)/)
        .map(part => {
            const m = part.match(/^<sub>(.*)<\/sub>$/);
            return m ? `$_{\\mathrm{${texEscape(m[1])}}}$` : texEscape(part);
        })
        .join("");

    const plots = datasets.map(m => {
        const header = `
% === dataset ===
% fieldVal: ${m.fieldVal}
% polyDeg: ${m.polyDeg}
% codeType: ${m.codeType}
% codeLen: ${m.codeLen}
% codeDim: ${m.codeDim}
% pxPts: ${m.pxPts}
% EbN0_const: ${m.EbN0_const}
% peVals: ${m.peVals}
% Shannons: ${m.Shannons}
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

    const graph = includeLayout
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

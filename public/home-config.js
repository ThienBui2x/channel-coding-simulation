/** --------------------------------------------------------------------------------- *
 *  @file home-config.js                                                              *
 *  @author Thien Bui Vinh                                                            *
 *  Assisted-by: Mityl (Muse Spark 1.3)                                               *
 *  Assisted-by: Claude (Sonnet 5.5)                                                  *
 *  @brief Shared configuration and DOM references for Web CECCO.                     *
 *  @note Element ids must match home.html; enum values in Type                       *
 *        must match the C++ backend (types.hpp).                                     *
 * ---------------------------------------------------------------------------------- */

/* ---------------------------------------------------------------------------------- *
 *  Structure:                                                                        *
 *    1. UI elements (DOM references)                                                 *
 *    2. Type enums (modification, channel, decoder, running)                         *
 *    3. Config defaults and export configuration                                     *
 *    4. Spec tables (polynomial, code, modification, decoder)                        *
 *    5. Plot and export constants                                                    *
 *    6. Caches and current traces                                                    *
 * ---------------------------------------------------------------------------------- */

/* ---------------------------------------------------------------------------------- *
 *  1. UI elements                                                                    *
 * ---------------------------------------------------------------------------------- */
/** @brief DOM elements of home.html, grouped by panel. */
export const UI = {
    /* ----------------------------- Field Information ------------------------------ */
    field           : document.getElementById("field-select"),
    extFieldBox     : document.getElementById("enExtField"),

    polyDeg         : document.getElementById("polyDeg-select"),
    polyDegBox      : document.getElementById("polyDegBox"),
    polyVec         : document.getElementById("polyVec-select"),
    polyVecBox      : document.getElementById("polyVecBox"),
    polyButton      : document.getElementById("poly-btn"),
    polyOut         : document.getElementById("poly-output"),

    expLutButton    : document.getElementById("lut-btn"),

    /* --------------------------- Simulation Information --------------------------- */
    goal            : document.getElementById("goal-select"),
    startEbN0       : document.getElementById("start-select"),
    stopEbN0        : document.getElementById("stop-select"),
    stepEbN0        : document.getElementById("step-select"),
    max             : document.getElementById("max-select"),
    seed            : document.getElementById("seed-select"),

    erasureBox      : document.getElementById("erasureBox"),
    erasureStop     : document.getElementById("px-stop-select"),
    erasureStep     : document.getElementById("px-step-select"),
    /* ------------------------------ Code Information ------------------------------ */
    code            : document.getElementById("code-select"),
    /* Keys of 'singleCodeSection' are values from "code-select" */
    singleCodeSection: {
        Rep         : document.getElementById("repetition-fields"),
        SPC         : document.getElementById("single-parity-check-fields"),
        Ham         : document.getElementById("hamming-fields"),
        Sim         : document.getElementById("simplex-fields"),
        Gol         : document.getElementById("golay-fields"),
        RM          : document.getElementById("rmuller-fields"),
        Lin         : document.getElementById("linear-fields"),
        CC          : document.getElementById("convolution-fields"),
        RS          : document.getElementById("rsolomon-fields"),
        BCH         : document.getElementById("bch-fields"),
        GRS         : document.getElementById("grsolomon-fields"),
        Alt         : document.getElementById("alternant-fields"),
        Gop         : document.getElementById("goppa-fields"),
    },
    GMatBox         : document.getElementById("GMatBox"),
    HMatBox         : document.getElementById("HMatBox"),
    ImportBox       : document.getElementById("ImportBox"),
    matrixFile      : document.getElementById("matrix-file"),
    matrix          : document.getElementById("matrix-input"),

    codeSections   : document.getElementById("code-fields"),

    /* Keys of 'codeParam' are values from "code-select" */
    param: {
        Rep         : document.getElementById("RepC-length"),
        SPC         : document.getElementById("SPCC-length"),
        Ham         : document.getElementById("HamC-param"),
        Sim         : document.getElementById("SimC-param"),
        RM          : document.getElementById("RM-exponent"),
        CC          : document.getElementById("CC-size"),
        RS          : document.getElementById("RS-dim"),
        BCH         : document.getElementById("BCH-delta"),
        GRS         : document.getElementById("GRS-dim"),
        Alt         : document.getElementById("Alt-delta"),
        Gop         : document.getElementById("Gop-delta"),
    },
    order           : document.getElementById("RM-order"),
    channelType     : document.getElementById("channel-select"),
    alpha: {
        RS          : document.getElementById("RS-alpha"),
        BCH         : document.getElementById("BCH-alpha"),
    },
    b: {
        RS          : document.getElementById("RS-b"),
        BCH         : document.getElementById("BCH-b"),
    },
    locator: {
        GRS         : document.getElementById("GRS-locator"),
        Alt         : document.getElementById("Alt-locator"),
        Gop         : document.getElementById("Gop-locator"),
    },
    multiplier: {
        GRS         : document.getElementById("GRS-multiplier"),
        Alt         : document.getElementById("Alt-multiplier"),
    },
    octals          : document.getElementById("CC-octals"),

    mod             : document.getElementById("mod-select"),
    modSections : {
        extend      : document.getElementById("extend-mod-field"),
        pos0        : document.getElementById("pos0-mod-field"),
        pos1        : document.getElementById("pos1-mod-field"),
        vec         : document.getElementById("vec-mod-field"),
    },
    extendModBox    : document.getElementById("extendModBox"),
    pos0Mod         : document.getElementById("pos0-mod"),
    pos1Mod         : document.getElementById("pos1-mod"),
    vecMod          : document.getElementById("vec-mod"),

    stdLabel        : document.getElementById("std-label"),
    stdBox          : document.getElementById("stdBox"),
    dualLabel       : document.getElementById("dual-label"),
    dualBox         : document.getElementById("dualBox"),

    /* ---------------------------- Decoder Information ----------------------------- */
    decSections     : document.getElementById("decoding-fields"),
    decode          : document.getElementById("decoding-select"),

    bp_params       : document.getElementById("bp-params"),

    lc_osd_params   : document.getElementById("lc-osd-params"),
    lc_osd: {
        delta       : document.getElementById("lc-osd-delta"),
        ellMax      : document.getElementById("lc-osd-ell-max"),
    },

    GSA_params      : document.getElementById("GSA-params"),
    GSA: {
        reload      : document.getElementById("GSA-reload"),
        mul         : document.getElementById("GSA-mul"),
        size        : document.getElementById("GSA-size"),
        tmax        : document.getElementById("GSA-tmax"),
    },
    tmaxOut         : document.getElementById("tmax-output"),

    KVA_params      : document.getElementById("KVA-params"),
    KVA: {
        strength    : document.getElementById("KVA-strength"),
        size        : document.getElementById("KVA-size"),
    },

    Prod_dec_params : document.getElementById("Prod-dec-params"),

    /* Keys of "decParam" are values from "dec-select" & Product codes */
    decParam: {
        BP_dec      : document.getElementById("bp-iteration-max"),
        Prod        : document.getElementById("Prod-iteration"),
    },

    typeRunLabel    : document.getElementById("run-label"),
    typeRunning     : document.getElementById("run-select"),

    constructButton : document.getElementById("construct-btn"),

    /* ------------------------- Compound-code Information -------------------------- */
    compoundBox     : document.getElementById("compoundBox"),
    compoundSection : document.getElementById("compound-fields"),
    addCompButton   : document.getElementById("addComp-btn"),
    rmvCompButton   : document.getElementById("removeComp-btn"),
    compoundCode    : document.getElementById("compound-select"),
    compsData       : document.getElementById("comps-select"),
    compDropZone    : document.getElementById("comp-dropzone"),
    combineButton   : document.getElementById("combine-btn"),
    compoundOut     : document.getElementById("compound-output"),

    /* ----------------------------- WebData Simulation ----------------------------- */
    cacheData       : document.getElementById('data-list'),
    fileName        : document.getElementById("file-name"),
    expDataLayoutBox: document.getElementById("expDataLayoutBox"),
    expDataButton   : document.getElementById("expData-btn"),
    impDataFile     : document.getElementById('tex-file'),

    plotButton      : document.getElementById("plot-btn"),
    delCacheButton  : document.getElementById("deleteCache-btn"),
    fileOut         : document.getElementById("file-output"),

    /* ----------------------------- System Simulation ------------------------------ */
    expCfgButton    : document.getElementById("expcfg-btn"),
    qrButton        : document.getElementById("qr-btn"),
    qrToggle        : document.getElementById("qr-toggle"),
    qrBox           : document.getElementById("qrBox"),
    impCfgFile      : document.getElementById("json-file"),

    runButton       : document.getElementById("run-btn"),
    abortButton     : document.getElementById("abort-btn"),
    runOut          : document.getElementById("run-output"),
    msgOut          : document.getElementById("msg-output"),

    /* ----------------------------- Simulation Timeout ----------------------------- */
    timeWindow      : document.getElementById("open-timeout"),
    timeoutBox      : document.getElementById("timeoutBox"),
    continueButton  : document.getElementById("continue-btn"),
    cancelButton    : document.getElementById("cancel-btn"),

    /* ---------------------------- Live-Log Information ---------------------------- */
    errOut          : document.getElementById("error-output"),

    /* ---------------------------- CodeGen Information ----------------------------- */
    genLabel        : document.getElementById("gen-label"),
    genButton       : document.getElementById("gen-btn"),
    matHash         : document.getElementById("hash-output"),
    genOut          : document.getElementById("gen-output"),
    codeOut         : document.getElementById("code-output"),

    /* ---------------------------- Plotting Information ---------------------------- */
    showButton      : document.getElementById("show-btn"),
    showSections    : document.getElementById("show-fields"),
    plotCheckBoxes: {
        ML_dec      : document.getElementById("VIDecBox"),
        BD_dec      : document.getElementById("BDDecBox"),
        ss_MAP_dec  : document.getElementById("ssMAPDecBox"),
        RM_dec      : document.getElementById("RMDecBox"),
        BP_dec      : document.getElementById("BPDecBox"),
        LC_OS_dec   : document.getElementById("LCOSDecBox"),
        GSA_list_dec: document.getElementById("GSALDecBox"),
        KVA_list_dec: document.getElementById("KVALDecBox"),
        Pat_dec     : document.getElementById("PatDecBox"),

        symErr      : document.getElementById("symErrBox"),
        wordTot     : document.getElementById("wordTotBox"),
        wordErr     : document.getElementById("wordErrBox"),
        wordFail    : document.getElementById("wordFailBox"),
        uncoded     : document.getElementById("uncodedBox"),
        Shannon     : document.getElementById("ShannonBox")
    },
    erasureOut      : document.getElementById("erasure-out"),
    erasureSlider   : document.getElementById("erasure-slider"),

    graph           : document.getElementById("graph"),
}

/* ---------------------------------------------------------------------------------- *
 *  2. Type enums                                                                     *
 * ---------------------------------------------------------------------------------- */
/** @brief Enum values shared with the backend and the plot export. */
export const Type = {
    mod: {
        "Idle"      : 0,
        "Extend"    : 1,
        "Unextend"  : 2,
        "Augment"   : 3,
        "Unaugment" : 4,
        "Lengthen"  : 5,
        "Unlengthen": 6,
        "Puncture"  : 7,
        "Expurgate" : 8,
        "Shorten"   : 9
    },
    channels: {
        ""    : -1,     // Dummy value
        "hard": 0,
        "soft": 1
    },
    decoding: {
        "ML_dec"        : 0,
        "BD_dec"        : 1,
        "ss_MAP_dec"    : 2,
        "RM_dec"        : 3,
        "BP_dec"        : 4,
        "LC_OS_dec"     : 5,
        "GSA_list_dec"  : 6,
        "KVA_list_dec"  : 7,
        "Pat_dec"       : 8
    },
    running: {
        "sim"   : 1,
        "calc"  : 0
    },
    lineStyle: {
        solid   : '',  // PGFPlot default is solid
        dash    : 'dashed',
        dot     : 'dotted',
        dashdot : 'dash dot',
        longdash: 'densely dashed'
    },
    errors : ["symErr", "wordTot", "wordErr", "wordFail"]
}



/* ---------------------------------------------------------------------------------- *
 *  3. Config defaults                                                                *
 * ---------------------------------------------------------------------------------- */
/** @brief Default simulation, code and decoder configuration. */
export const Config = {
    SERVER: '',
    sim: {
        goalVal: 10,
        maxVal: 1e6,
        startVal: -2,
        stopVal: 8,
        stepVal: 1.0,
        seedVal: 1234,
        stopPxVal: 0.5,
        stepPxVal: 0.1,
        isInfoOnly: false
    },
    code: {
        type: "Rep",
        fieldVal: 2,
        paramVal: 3,
        orderVal: 2,
        alpha: 2,
        b: 0,
        locator: "{1,2,3}",     // alpha = 2
        multiplier: "{1,2,3}",  // b = 0 -> normalized
        octalList: "{0}",
        matrix: {
            type: "G",
            hash: "Gxxxxxxxx",
            value: "[1 0 1 1; 0 1 1 0]"
        },
        mod: {
            op: Type.mod.Idle,
            pos: [],
            vec: ""
        },
        isDual: false,
        isSys: false,
    },
    comps: [],
    dec: {
        simType: Type.channels["hard"],
        decType: Type.decoding["ML_dec"],
        isSim: Type.running["sim"],
        param: 1,
        LC_OS: {
            delta: 4,
            ellMax: 1024
        },
        GSA: {
            mul: 2,
            size: 4
        },
        KVA: {
            strength: 7,
            size: 8
        }
    },
    poly: {
        deg: 1,
        vec: "0"
    },
    isExtended: false
}

/** @brief Configuration assembled for export / share links. */
export const ExpConfig = {
    poly: {},
    code: {},
    dec:  {},
    sim:  {},
    comps: [],
    shareURL: ``
}
/* ---------------------------------------------------------------------------------- *
 *  4. Spec tables                                                                    *
 * ---------------------------------------------------------------------------------- */
/** @brief Polynomial input modes (mutually exclusive): degree or coefficient vector. */
export const POLY_MODES = [
    { box: UI.polyDegBox, input: UI.polyDeg },
    { box: UI.polyVecBox, input: UI.polyVec }
];

/**
 * @brief Per-code field, standard-form and dual availability (see home.js).
 * @note field(q, ext) : q = base field (UI.field), ext = extension-field
 *                       checkbox state; the option is disabled (and
 *                       deselected) while it returns false
 *       noStdForm     : code has no standard form
 *       noDual        : dual code not available
 *       All keys are optional.
 */
export const CODE_SPEC = {
    Gol : { field: (q, ext) => (q === 2 || q === 3) && !ext, noDual: true },
    RM  : { field: (q, ext) => q === 2 && !ext, noStdForm: true, noDual: true },
    CC  : { field: (q, ext) => q === 2 && !ext, noStdForm: true, noDual: true },
    BCH : { field: (q, ext) => ext, noStdForm: true, noDual: true },
    RS  : { noDual: true },
    Alt : { field: (q, ext) => ext, noStdForm: true, noDual: true },
    Gop : { field: (q, ext) => ext, noStdForm: true, noDual: true }
};

/**
 * @brief Input sections shown per code-modification type (see home.js).
 * @note show               : always shown for this type
 *       showIfNotExtended  : shown only while the "extend" checkbox
 *                            is NOT ticked
 *       Keys must match the names in UI.modSections:
 *       extend | pos0 | pos1 | vec
 */
export const MOD_SPEC = {
    Idle      : { show: [] },
    Extend    : { show: ["extend"], showIfNotExtended: ["pos0", "vec"] },
    Augment   : { show: ["pos0", "vec"] },
    Lengthen  : { show: ["pos0", "vec"] },
    Puncture  : { show: ["pos0"] },
    Expurgate : { show: ["pos0"] },
    Shorten   : { show: ["pos0", "pos1"] }
};

/**
 * @brief Decoder support: channel, codes, erasure and field rules (see home.js).
 * @note input          : channel types the decoder accepts
 *       codes          : codes it is implemented for
 *                        ("all" = every code, incl. Prod / Concat)
 *       exclude        : codes refused in one mode, as
 *                        { hard | soft | calc : [code, ...] }
 *       field(q, ext)  : extra condition on the field
 *       calc           : usable in "calc" mode (single codes only)
 *       calcEra        : erasure possible in "calc" mode
 *       noErasure      : decoder cannot run with the erasure channel
 *                        (simulation)
 */
const COMPOUND   = ["Prod", "Concat"];

export const DEC_SPEC = {
    ML_dec: {
        input: ["hard", "soft"], codes: "all",
        exclude: { hard: "Concat", soft: "Prod", calc: COMPOUND },
        calc: true, calcEra: true
    },
    BD_dec: {
        input: ["hard"], codes: "all",
        exclude: { hard: COMPOUND, calc: COMPOUND },
        calc: true, calcEra: false
    },
    ss_MAP_dec: {
        input: ["soft"], codes: "all", exclude: { soft: COMPOUND }
    },
    RM_dec: {
        input: ["hard"], codes: ["RM"]
    },
    BP_dec: {
        input: ["soft"], codes: "all", exclude: { soft: COMPOUND },
        field: (q, ext) => q === 2 && !ext               /* GF(2) */
    },
    LC_OS_dec: {
        input: ["soft"], codes: "all", exclude: { soft: COMPOUND },
        field: (q, ext) => q === 2 && !ext               /* GF(2) */
    },
    GSA_list_dec: {
        input: ["hard"], codes: ["GRS", "RS"]
    },
    KVA_list_dec: {
        input: ["soft"], codes: ["GRS", "RS"]
    },
    Pat_dec: {
        input: ["hard"], codes: ["Gop"], noErasure: true,
        field: (q, ext) => q === 2 && ext               /* GF(2^m) */
    }
};

/* ---------------------------------------------------------------------------------- *
 *  5. Plot and export constants                                                      *
 * ---------------------------------------------------------------------------------- */
/** @brief Plot line style per error type. */
export const LINE_TYPES = { symErr: "solid", wordTot: "dashdot", wordErr: "dash", wordFail: "dot" };

/** @brief Default PGFPlots axis layout for .tex export. */
export const PGF_LAYOUT = String.raw`
\begin{axis}[
    xlabel={$E_b/N_0$ (dB)},
    ylabel={SER},
    ymode=log,
    grid=major,
    legend pos=north west,
    width=12cm,
    height=8cm
]
`;
/** @brief Escapes for writing text into LaTeX export. */
export const LATEX_ESCAPES = {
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
/** @brief Reverse escapes for reading LaTeX import back. */
export const UNESCAPES = {
    "\\textbackslash ":    "\\",
    "\\textasciitilde ":   "~",
    "\\textasciicircum ":  "^",
};

/* ---------------------------------------------------------------------------------- *
 *  6. Caches and current traces                                                      *
 * ---------------------------------------------------------------------------------- */
/** @brief Cached component, simulation and code-info data. */
export const dataComps = {};
export const dataCache = {};
export const infoCache = {};

/** @brief Key and type of the trace currently shown. */
export const currTraceKey = {
    value: ``,
    type: ``
};
/** @brief Current plot traces, one set per decoder. */
export const currTrace = Object.fromEntries(
    Object.keys(Type.decoding).map(dec => [dec, decoderTrace()])
);
Object.assign(currTrace, {
    uncodedBitErr: emptyTrace(),
    ShannonLimit: emptyTrace()
});
/** @brief Create an empty plot trace. */
function emptyTrace() {
    return { traces: [] };
}
/** @brief Create empty traces for all error types of a decoder. */
function decoderTrace() {
    return Object.fromEntries(
        Type.errors.map(err => [err, emptyTrace()])
    );
}


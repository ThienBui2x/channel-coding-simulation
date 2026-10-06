export const UI = {
    /* ---------------------- Authentication ---------------------- */
    beforeLog       : document.getElementById("before-log"), 
    logButton       : document.getElementById("log-btn"), 
    regButton       : document.getElementById("reg-btn"), 

    afterLog        : document.getElementById("after-log"), 
    userOut         : document.getElementById("user-output"), 
    outButton       : document.getElementById("out-btn"), 

    logWindow       : document.getElementById("open-log"),
    logUser         : document.getElementById("log-user"),
    logPass         : document.getElementById("log-pass"), 
    okLogButton     : document.getElementById("ok-log-btn"), 
    exitlLogButton  : document.getElementById("exit-log-btn"),  
   
    regWindow       : document.getElementById("open-reg"),
    regUser         : document.getElementById("reg-user"),
    regPass         : document.getElementById("reg-pass"),    
    okRegButton     : document.getElementById("ok-reg-btn"), 
    exitRegButton   : document.getElementById("exit-reg-btn"),  

    /* -------------------- Field Information --------------------- */
    field           : document.getElementById("field-select"),
    extFieldBox     : document.getElementById("enExtField"),

    polyDeg         : document.getElementById("polyDeg-select"),
    polyDegBox      : document.getElementById("polyDegBox"),
    polyVec         : document.getElementById("polyVec-select"),
    polyVecBox      : document.getElementById("polyVecBox"),
    polyButton      : document.getElementById("poly-btn"),
    polyOut         : document.getElementById("poly-output"),

    expLutButton    : document.getElementById("lut-btn"),

    /* ----------------- Simulation Information ------------------- */
    goal            : document.getElementById("goal-select"),
    startEbNO       : document.getElementById("start-select"),
    stopEbNO        : document.getElementById("stop-select"),
    stepEbNO        : document.getElementById("step-select"),
    max             : document.getElementById("max-select"),
    seed            : document.getElementById("seed-select"),
    
    erasureBox      : document.getElementById("erasureBox"),
    erasureStop     : document.getElementById("px-stop-select"),  
    erasureStep     : document.getElementById("px-step-select"), 
    /* --------------------- Code Information --------------------- */
    code            : document.getElementById("code-select"),
    /* Keys of 'codeSections' are values from "code-select" */
    codeSections: {
        Rep         : document.getElementById("repetition-fields"),
        SPC         : document.getElementById("single-parity-check-fields"),
        Ham         : document.getElementById("hamming-fields"),
        Sim         : document.getElementById("simplex-fields"),
        Gol         : document.getElementById("golay-fields"),
        RM          : document.getElementById("rmuller-fields"),
        RS          : document.getElementById("rsolomon-fields"),
        GRS         : document.getElementById("grsolomon-fields"),
        CC          : document.getElementById("convolution-fields"),
        Lin         : document.getElementById("linear-fields"),
        Prod        : document.getElementById("product-fields")
    },
    codeA           : document.getElementById("codeA-select"),
    codeASections: {
        Ham         : document.getElementById("hammingA-fields"), 
    },
    paramA          : document.getElementById("code-paramA"),
    codeB           : document.getElementById("codeB-select"),
    codeBSections: {
        Ham         : document.getElementById("hammingB-fields"), 
    },  
    paramB          : document.getElementById("code-paramB"),  

    GMatBox         : document.getElementById("GMatBox"),
    HMatBox         : document.getElementById("HMatBox"),
    ImportBox       : document.getElementById("ImportBox"),
    matrixFile      : document.getElementById("matrix-file"),
    matrix          : document.getElementById("matrix-input"),

    sharedSection : document.getElementById("shared-fields"),
    /* Keys of 'codeParam' are values from "code-select" */
    param: {
        Rep         : document.getElementById("code-length"),
        SPC         : document.getElementById("SPCC-length"),
        Ham         : document.getElementById("code-param"),
        Sim         : document.getElementById("SimC-param"),
        RM          : document.getElementById("code-rlength"),
        RS          : document.getElementById("code-dim"),
        GRS         : document.getElementById("code-gdim"),
        CC          : document.getElementById("code-size"),
        Prod        : document.getElementById("code-iteration"),
    },
    order           : document.getElementById("code-order"),
    channelType     : document.getElementById("channel-select"),
    alpha           : document.getElementById("code-alpha"),
    beta            : document.getElementById("code-beta"),
    locator         : document.getElementById("code-locator"),
    multiplier      : document.getElementById("code-multiplier"),
    octals          : document.getElementById("code-octals"),

    systematicLabel : document.getElementById("systematic-label"),
    dualBox         : document.getElementById("dualBox"),  
    systematicBox   : document.getElementById("systematicBox"),    

    /* ------------------- Decoder Information -------------------- */
    decode          : document.getElementById("decoding-select"),

    lc_osd_params   : document.getElementById("lc-osd-params"),
    lc_osd: {
        delta       : document.getElementById("lc-osd-delta"),
        ellMax      : document.getElementById("lc-osd-ell-max"),
    },

    GSA_params      : document.getElementById("GSA-params"),
    GSA: {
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

    typeRunLabel    : document.getElementById("run-label"),
    typeRunning     : document.getElementById("run-select"),

    constructButton : document.getElementById("construct-btn"),

    /* ------------------- WebData Simulation -------------------- */ 
    plotButton      : document.getElementById("plot-btn"),
    deleteButton    : document.getElementById("delete-btn"),
    cacheData       : document.getElementById('data-select'),
    texFile         : document.getElementById('tex-file'),
    fileName        : document.getElementById("file-name"),

    exportButton    : document.getElementById("export-btn"),
    fileOut         : document.getElementById("file-output"),

    expCfgButton    : document.getElementById("expcfg-btn"),
    qrButton        : document.getElementById("qr-btn"),
    qrBox           : document.getElementById("qrBox"),
    impCfgFile      : document.getElementById("json-file"),

    runButton       : document.getElementById("run-btn"),
    abortButton     : document.getElementById("abort-btn"),
    runOut          : document.getElementById("run-output"),
    msgOut          : document.getElementById("msg-output"),    

    /* ------------------ Simulation Scheduler -------------------- */
    simWindow       : document.getElementById("open-sim"),
    closeButton     : document.getElementById("closeModalBtn"),
    email           : document.getElementById("email-input"),
    waitButton      : document.getElementById("wait-btn"),
    scheduleButton  : document.getElementById("schedule-btn"),

    timeWindow      : document.getElementById("open-timeout"),
    timeoutBox      : document.getElementById("timeoutBox"),
    continueButton  : document.getElementById("continue-btn"),
    cancelButton    : document.getElementById("cancel-btn"),

    /* ------------------ Live-Log Information -------------------- */
    errOut          : document.getElementById("error-output"),
    
    /* ------------------- CodeGen Information -------------------- */
    genButton       : document.getElementById("gen-btn"),
    matHash         : document.getElementById("hash-output"),
    genOut          : document.getElementById("gen-output"),
    codeOut         : document.getElementById("code-output"),    

    /* ------------------ Plotting Information -------------------- */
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
        VI_list_dec : document.getElementById("VILDecBox"), 
        KVA_list_dec: document.getElementById("KVALDecBox"), 
        bitErr      : document.getElementById("bitErrBox"), 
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

export const Type = {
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
        "VI_list_dec"   : 7,
        "KVA_list_dec"  : 8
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
    errors : ["bitErr", "wordTot", "wordErr", "wordFail"]
}

export const Config = {
    SERVER: '',
    isGrantAccess : false,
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
        beta: 0,
        locator: "{1,2,3}",     // alpha = 2
        multiplier: "{1,2,3}",  // beta = 0 -> normalized
        octalList: "{0}",
        matrix: {
            type: "G",
            hash: "Gxxxxxxxx",
            value: "[1 0 1 1; 0 1 1 0]"
        },
        simType: Type.channels["hard"],
        decType: Type.decoding["ML_dec"],
        isDual: false,
        isSys: false,
        isSim: Type.running["sim"],
        lc_os_dec: {
            delta: 4,
            ellMax: 1024
        },
        GSA_list_dec: {
            mul: 2,
            size: 4
        },
        KVA_list_dec: {
            strength: 7,
            size: 8
        }
    },
    codeA: {},
    codeB: {},
    poly: {
        deg: 1,
        vec: "0"
    },
    isExtended: false,
    email: ""
}

export const ExpConfig = {
    poly: {},
    code: {},
    codeA: {},
    codeB: {},    
    sim: {},
}

export const dataCache = {};
export const infoCache = {};

export const currTraceKey = {
    value: ``,
    type: ``
};
export const currTrace = Object.fromEntries(
    Object.keys(Type.decoding).map(dec => [dec, decoderTrace()])
);
Object.assign(currTrace, {
    uncodedBitErr: emptyTrace(),
    ShannonLimit: emptyTrace()
});
function emptyTrace() {
    return { traces: [] };
}
function decoderTrace() {
    return Object.fromEntries(
        Type.errors.map(err => [err, emptyTrace()])
    );
}


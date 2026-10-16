export const UI = {
    /* ---------------------- Authentication ---------------------- */
    // beforeLog       : document.getElementById("before-log"), 
    // logButton       : document.getElementById("log-btn"), 
    // regButton       : document.getElementById("reg-btn"), 

    // afterLog        : document.getElementById("after-log"), 
    // userOut         : document.getElementById("user-output"), 
    // outButton       : document.getElementById("out-btn"), 

    // logWindow       : document.getElementById("open-log"),
    // logUser         : document.getElementById("log-user"),
    // logPass         : document.getElementById("log-pass"), 
    // okLogButton     : document.getElementById("ok-log-btn"), 
    // exitlLogButton  : document.getElementById("exit-log-btn"),  
   
    // regWindow       : document.getElementById("open-reg"),
    // regUser         : document.getElementById("reg-user"),
    // regPass         : document.getElementById("reg-pass"),    
    // okRegButton     : document.getElementById("ok-reg-btn"), 
    // exitRegButton   : document.getElementById("exit-reg-btn"),  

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
        Prod        : document.getElementById("Prod-iteration"),
    },
    order           : document.getElementById("RM-order"),
    channelType     : document.getElementById("channel-select"),
    alpha: {
        RS          : document.getElementById("RS-alpha"),
        BCH         : document.getElementById("BCH-alpha"),
    },        
    beta: {
        RS          : document.getElementById("RS-beta"),
        BCH         : document.getElementById("BCH-beta"),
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

    systematicLabel : document.getElementById("systematic-label"),
    systematicBox   : document.getElementById("systematicBox"),
    dualLabel       : document.getElementById("dual-label"),  
    dualBox         : document.getElementById("dualBox"),  
      
    /* ------------------- Decoder Information -------------------- */
    decSections   : document.getElementById("decoding-fields"),
    decode          : document.getElementById("decoding-select"),
    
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

    typeRunLabel    : document.getElementById("run-label"),
    typeRunning     : document.getElementById("run-select"),

    constructButton : document.getElementById("construct-btn"),

    /* --------------- Compound-code Information ----------------- */ 
    compoundBox     : document.getElementById("compoundBox"), 
    compoundSection : document.getElementById("compound-fields"), 
    addCompButton   : document.getElementById("addComp-btn"),  
    rmvCompButton   : document.getElementById("removeComp-btn"),  
    compoundCode    : document.getElementById("compound-select"),    
    compsData       : document.getElementById("comps-select"),  
    compDropZone    : document.getElementById("comp-dropzone"), 
    combineButton   : document.getElementById("combine-btn"),  
    compoundOut     : document.getElementById("compound-output"),  
 
    /* ------------------- WebData Simulation -------------------- */ 
    plotButton      : document.getElementById("plot-btn"),
    delCacheButton  : document.getElementById("deleteCache-btn"),
    cacheData       : document.getElementById('data-list'),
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
    genLabel        : document.getElementById("gen-label"),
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
        isDual: false,
        isSys: false,      
    },
    comps: [],
    dec: {
        simType: Type.channels["hard"],
        decType: Type.decoding["ML_dec"],

        isSim: Type.running["sim"],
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
    isExtended: false,
    email: ""
}

export const ExpConfig = {
    poly: {},
    code: {},  
    dec:  {}, 
    sim:  {}
}

export const dataComps = {};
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


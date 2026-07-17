
export const SERVER = "https://obtrusive-irritably-resonant.ngrok-free.dev"; 

export const UI = {
    beforeLog : document.getElementById("before-log"), 
    logButton : document.getElementById("log-btn"), 
    regButton : document.getElementById("reg-btn"), 

    afterLog : document.getElementById("after-log"), 
    userOut : document.getElementById("user-output"), 
    outButton : document.getElementById("out-btn"), 

    logWindow : document.getElementById("open-log"),
    logUser : document.getElementById("log-user"),
    logPass : document.getElementById("log-pass"), 
    okLogButton : document.getElementById("ok-log-btn"), 
    exitlLogButton : document.getElementById("exit-log-btn"),  
   
    regWindow : document.getElementById("open-reg"),
    regUser : document.getElementById("reg-user"),
    regPass : document.getElementById("reg-pass"),    
    okRegButton : document.getElementById("ok-reg-btn"), 
    exitRegButton : document.getElementById("exit-reg-btn"),  

    field : document.getElementById("field-select"),
    extFieldBox: document.getElementById("enExtField"),
    polyDeg : document.getElementById("polyDeg-select"),
    polyDegBox : document.getElementById("polyDegBox"),
    polyVec : document.getElementById("polyVec-select"),
    polyVecBox : document.getElementById("polyVecBox"),
    polyButton : document.getElementById("poly-btn"),
    goal : document.getElementById("goal-select"),
    startEbNO : document.getElementById("start-select"),
    stopEbNO : document.getElementById("stop-select"),
    stepEbNO : document.getElementById("step-select"),
    max : document.getElementById("max-select"),

    code : document.getElementById("code-select"),
    /* Keys of 'codeSections' are values from "code-select" */
    codeSections: {
        Rep : document.getElementById("repetition-fields"),
        Ham : document.getElementById("hamming-fields"),
        Gol : document.getElementById("golay-fields"),
        RM  : document.getElementById("rmuller-fields"),
        RS  : document.getElementById("rsolomon-fields"),
        GRS : document.getElementById("grsolomon-fields"),
        Lin : document.getElementById("linear-fields")
    },
    GMatBox   : document.getElementById("GMatBox"),
    HMatBox   : document.getElementById("HMatBox"),
    ImportBox : document.getElementById("ImportBox"),
    matrixFile: document.getElementById("matrix-file"),
    matrix    : document.getElementById("matrix-input"),

    sharedSection : document.getElementById("shared-fields"),
    /* Keys of 'codeParam' are values from "code-select" */
    param: {
        Rep : document.getElementById("code-length"),
        Ham : document.getElementById("code-param"),
        RM  : document.getElementById("code-rlength"),
        RS  : document.getElementById("code-dim"),
        GRS : document.getElementById("code-gdim"),
    },
    order : document.getElementById("code-order"),
    type : document.getElementById("type-select"),
    alpha : document.getElementById("code-alpha"),
    beta : document.getElementById("code-beta"),
    locator : document.getElementById("code-locator"),
    multiplier: document.getElementById("code-multiplier"),

    decode : document.getElementById("decoding-select"),
    typeRunLabel : document.getElementById("run-label"),
    typeRunning : document.getElementById("run-select"),
    systematicBox : document.getElementById("systematicBox"),
    cacheData : document.getElementById('data-select'),
    texFile : document.getElementById('tex-file'),
    fileName : document.getElementById("file-name"),
    runButton : document.getElementById("run-btn"),
    abortButton : document.getElementById("abort-btn"),
    exportButton : document.getElementById("export-btn"),

    genButton : document.getElementById("gen-btn"),
    matHash : document.getElementById("hash-output"),

    simWindow : document.getElementById("open-sim"),
    closeButton : document.getElementById("closeModalBtn"),
    email : document.getElementById("email-input"),
    waitButton : document.getElementById("wait-btn"),
    scheduleButton : document.getElementById("schedule-btn"),

    timeWindow : document.getElementById("open-timeout"),
    timeoutBox : document.getElementById("timeoutBox"),
    continueButton : document.getElementById("continue-btn"),
    cancelButton : document.getElementById("cancel-btn"),

    polyOut : document.getElementById("poly-output"),
    genOut : document.getElementById("gen-output"),
    runOut : document.getElementById("run-output"),
    msgOut : document.getElementById("msg-output"),
    fileOut : document.getElementById("file-output"),
    errOut : document.getElementById("error-output"),
    codeOut: document.getElementById("code-output"),

    showButton : document.getElementById("show-btn"),
    showSections : document.getElementById("show-fields"),
    VIDecBox : document.getElementById("VIDecBox"),
    BDDecBox : document.getElementById("BDDecBox"),
    BCJRDecBox : document.getElementById("BCJRDecBox"),
    RMDecBox : document.getElementById("RMDecBox"),
    BPDecBox : document.getElementById("BPDecBox"),

    bitErrBox : document.getElementById("bitErrBox"),
    wordErrBox : document.getElementById("wordErrBox"),
    wordFailBox : document.getElementById("wordFailBox"),
    uncodedBox : document.getElementById("uncodedBox"),
    ShannonBox : document.getElementById("ShannonBox")
}

export const Type = {
    types: {
        ""    : -1,     // Dummy value
        "hard": 0,
        "soft": 1
    },
    decoding: {
        "VI_dec": 0,
        "BD_dec": 1,
        "BCJR_dec": 2,
        "RM_dec" : 3,
        "BP_dec" : 4,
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
    errors : ["bitErr", "wordErr", "wordFail"]
}

export const Config = {
    isGrantAccess : false,
    sim: {
        goalVal: 10,
        maxVal: 1e6,
        startVal: -2,
        stopVal: 8,
        stepVal: 1.0,
        isInfoOnly: false,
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
        matrix: {
            type: "G",
            hash: "Gxxxxxxxx",
            value: "[1 0 1 1; 0 1 1 0]"
        },
        simType: Type.types["hard"],
        decType: Type.decoding["VI_dec"],
        isSys: false,
        isSim: Type.running["sim"]
    },
    poly: {
        deg: 1,
        vec: "0"
    },
    isExtended: false,
    email: ""
}

export const dataCache = {};
export const infoCache = {};

export const currTrace = {
    // Key should be matched with errKey in database
    VI_dec: {
        bitErr: {             
            traces: []
        },
        wordErr: {
            traces: []
        },
        wordFail: {
            traces: []
        }         
    },
    BD_dec: {
        bitErr: {             
            traces: []
        },
        wordErr: {
            traces: []
        },
        wordFail: {
            traces: []
        }   
    }, 
    BCJR_dec: {
        bitErr: {             
            traces: []
        },
        wordErr: {
            traces: []
        },
        wordFail: {
            traces: []
        }           
    }, 
    RM_dec: {
        bitErr: {             
            traces: []
        },
        wordErr: {
            traces: []
        },
        wordFail: {
            traces: []
        }           
    },   
    BP_dec: {
        bitErr: {             
            traces: []
        },
        wordErr: {
            traces: []
        },
        wordFail: {
            traces: []
        }           
    },          
    uncodedBitErr: {    // Only for bitErr
        traces: []
    },  
    ShannonLimit: {     // Only for wordErr
        traces: []
    }
};
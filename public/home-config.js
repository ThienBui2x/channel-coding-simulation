
export const SERVER = "https://obtrusive-irritably-resonant.ngrok-free.dev"; 

export const DecType = {
    ML_DECODING: 0,
    BD_DECODING: 1
}

export const DecName = {
    0: "ML_dec",
    1: "BD_dec"
}

export const TypeName = {
    1: "sim",
    0: "calc"
}

export const fieldConfig = {
    fieldVal: 2,
    polyDeg: 1,
    polyVec: "(1,0,1)",
    setFlag: false
}

export const codeConfig = {
    "repetition": {
        label: "Rep",
        fieldVal: 2,
        paramLabel: "code-length",
        paramVal: 3,
        paramName: "l = ",
        goalVal: 10,
        decType: DecType.ML_DECODING,
        decName: "ML_dec",
        isSim: 1,   // true
        typeName: "sim",
        run: (Module, p, g, d, sim) => Module.repetition(p, g, d, sim),
        title: "Repetition Code BER vs Eb/N0",
    },

    "hamming": {
        label: "Ham",
        fieldVal: 2,
        paramLabel: "code-param",
        paramVal: 3,
        paramName: "s = ",
        goalVal: 10,
        decType: DecType.ML_DECODING,
        decName: "ML_dec",
        isSim: 1, 
        typeName: "sim",
        run: (Module, p, g, d, sim) => Module.hamming(p, g, d, sim),
        title: "Hamming Code BER vs Eb/N0",
    },

    "golay": {
        label: "Gol",
        fieldVal: 2,
        paramLabel: "",             // N/A in this Code!
        paramVal: 0,                // N/A in this Code!
        goalVal: 10,
        decType: DecType.ML_DECODING,
        decName: "ML_dec",
        isSim: 1, 
        typeName: "sim",
        run: (Module, p, g, d, sim) => Module.golay(g, d, sim),
        title: "Golay Code BER vs Eb/N0",
    }
};

export const EbNO = {
    min :   -2.0,
    max :   8.0,
    steps:  10 
};

export const dataCache = {};

export const currTrace = {
    // Key should be matched with errKey in database
    ML_dec: {
        bitErr: {             
            traces: []
        },
        wordErr: {
            traces: []
        } 
    },
    BD_dec: {
        bitErr: {             
            traces: []
        },
        wordErr: {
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
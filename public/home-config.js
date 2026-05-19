
export const SERVER = "https://obtrusive-irritably-resonant.ngrok-free.dev"; 

const DecType = {
    ML_DECODING: 0,
    BD_DECODING: 1
}

export const decConfig = {
    "ML_dec": DecType.ML_DECODING,
    "BD_dec": DecType.BD_DECODING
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
        labelParam: "code-length",
        fieldVal: 2,
        paramVal: 3,
        paramName: "l = ",
        goalVal: 10,
        decType: DecType.ML_DECODING,
        decTypeName: "ML_dec",
        run: (Module, p, g, d) => Module.repetition(p, g, d),
        title: "Repetition Code BER vs Eb/N0",
    },

    "hamming": {
        label: "Ham",
        labelParam: "code-param",
        fieldVal: 2,
        paramVal: 3,
        paramName: "s = ",
        goalVal: 10,
        decType: DecType.ML_DECODING,
        decTypeName: "ML_dec",
        run: (Module, p, g, d) => Module.hamming(p, g, d),
        title: "Hamming Code BER vs Eb/N0",
    },

    "golay": {
        label: "Gol",
        labelParam: "",             // N/A in this Code!
        fieldVal: 2,
        paramVal: 0,                // N/A in this Code!
        goalVal: 10,
        decType: DecType.ML_DECODING,
        decTypeName: "ML_dec",
        run: (Module, p, g, d) => Module.golay(g, d),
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
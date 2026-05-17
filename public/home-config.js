
export const SERVER = "https://obtrusive-irritably-resonant.ngrok-free.dev"; 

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
        goalVal: 10,
        run: (Module, p, g) => Module.repetition(p, g),
        title: "Repetition Code BER vs Eb/N0",
    },

    "hamming": {
        label: "Ham",
        labelParam: "code-param",
        fieldVal: 2,
        paramVal: 3,
        goalVal: 10,
        run: (Module, p, g) => Module.hamming(p, g),
        title: "Hamming Code BER vs Eb/N0",
    },

    "golay": {
        label: "Gol",
        labelParam: "",             // N/A in this Code!
        fieldVal: 2,
        paramVal: 0,                // N/A in this Code!
        goalVal: 10,
        run: (Module, p, g) => Module.golay(g),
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
    bitErr: {             
        traces: []
    },
    uncodedBitErr: {    // Only for bitErr
        traces: []
    },
    wordErr: {
        traces: []
    },   
    ShannonLimit: {     // Only for wordErr
        traces: []
    }
};
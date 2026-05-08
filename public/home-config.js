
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
        powerVal: 4,
        stepVal: 10,
        run: (Module, pm, p, s) => Module.repetition(pm, p, s),
        title: "Repetition Code BER vs Eb/N0",
    },

    "hamming": {
        label: "Ham",
        labelParam: "code-param",
        fieldVal: 2,
        paramVal: 3,
        powerVal: 4,
        stepVal: 10,
        run: (Module, pm, p, s) => Module.hamming(pm, p, s),
        title: "Hamming Code BER vs Eb/N0",
    },

    "golay": {
        label: "Gol",
        labelParam: "",             // N/A in this Code!
        fieldVal: 2,
        paramVal: 0,                // N/A in this Code!
        powerVal: 4,
        stepVal: 10,
        run: (Module, pm, p, s) => Module.golay(p, s),
        title: "Golay Code BER vs Eb/N0",
    }
};

export const EbNO = {
    min : -2.0,
    max : 10.0
};

export const dataCache = {};
export const currTrace = {
    // Key should be matched with errKey in database
    bitErr: {             
        traces: []
    },
    wordErr: {
        traces: []
    }    
};
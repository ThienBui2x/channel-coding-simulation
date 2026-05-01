
export const SERVER = "https://obtrusive-irritably-resonant.ngrok-free.dev"; 

export const codeConfig = {
    "repetition": {
        label: "Repetition",
        paramVal: 3,
        powerVal: 4,
        stepVal: 10,
        run: (Module, pm, p, s) => Module.repetition(pm, p, s),
        title: "Repetition Code BER vs Eb/N0",
    },

    "hamming": {
        label: "Hamming",
        paramVal: 3,
        powerVal: 4,
        stepVal: 10,
        run: (Module, pm, p, s) => Module.hamming(pm, p, s),
        title: "Hamming Code BER vs Eb/N0",
    },

    "golay": {
        label: "Golay",
        paramVal: 3,    // Not used in this Code!
        powerVal: 4,
        stepVal: 10,
        run: (Module, pm, p, s) => Module.golay(p, s),
        title: "Golay Code BER vs Eb/N0",
    }
};

export const EbNO = {
    min : -2.0,
    max : 14.0
};
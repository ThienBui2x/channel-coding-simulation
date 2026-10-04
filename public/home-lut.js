import { strToArray } from './home-utils.js'

export function generateLUTFile(q, lutTable) {
    const width = Math.ceil(Math.log2(q));
    const ops = ["add", "sub", "mul", "div"];
    let fp = '';

    for (const op of ops) {
        fp += `/* ########### ${op.toUpperCase()} LUT ########## */\n`;
        for (let i = 0; i < q; i++) {
            fp += `/* ----------- row[${i}] ----------- */\n`;
            for (let j = 0; j < q; j++) {
                fp += `${op}_lut[${i*q+j}] = ${width}'d${lutTable[op][i*q+j]};\n`;
            }
        }
        fp += `\n`;
    }
    return fp;
}
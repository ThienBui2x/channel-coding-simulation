/** --------------------------------------------------------------------------------- *
 *  @file home-lut.js                                                                 *
 *  @author Thien Bui Vinh                                                            *
 *  Assisted-by: Mityl (Muse Spark 1.3)                                               *
 *  Assisted-by: Claude (Sonnet 5.5)                                                  *
 *  @brief Finite-field look-up table (LUT) export.                                   *
 *  @note Pure string builder: no DOM access. The table itself is                     *
 *        computed by the WASM module in the Worker; this file only                   *
 *        formats it.                                                                 *
 * ---------------------------------------------------------------------------------- */

/* ---------------------------------------------------------------------------------- *
 *  Structure:                                                                        *
 *    1. Imports                                                                      *
 *    2. LUT file generation                                                          *
 * ---------------------------------------------------------------------------------- */

/* ---------------------------------------------------------------------------------- *
 *  1. Imports                                                                        *
 * ---------------------------------------------------------------------------------- */
import { strToArray } from './home-utils.js'

/* ---------------------------------------------------------------------------------- *
 *  2. LUT file generation                                                            *
 * ---------------------------------------------------------------------------------- */
/**
 * @brief Build Verilog-style assignments for the four field-operation LUTs.
 * @note One block per operation (add, sub, mul, div), row by row; entry
 *       (i, j) is written to index i * q + j with a width'd literal,
 *       width = ceil(log2(q)) bits. The caller downloads the text.
 * @param q        field size (number of elements).
 * @param lutTable { add, sub, mul, div }, each a flat q * q array,
 *                 as returned by the Worker (home-services.js).
 * @return the file content as one string.
 */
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

import { UI, Config } from './home-config.js'
import { toCppArray } from './home-utils.js'

export function exportCppCode() {
    const template = 
`#include "cecco.hpp"

using namespace CECCO;

{{FIELD_DEFINE}}

int main() {
{{CODE_DEFINE}}

    Enc enc(RepC);
    Dec dec(RepC, {{DECODER_DEFINE}});
    Encinv encinv(RepC);

    /* Eb per msg symbol (Eb constituent) - in dB */
    double EbNOdB = 4.0;
    /* Eb per msg symbol (Eb super channel) - in dB */
    EbNOdB = EbNOdB - 10 * log10(n) + 10 * log10(k);

    auto u = Vector <F>(k).randomize();
    std::cout << "Random message:    u = " << u << std::endl;
    Vector<F> u_hat;  
    
{{CHANNEL_DEFINE}}

    std::cout << "Message estimated: u_hat = " << u_hat << std::endl;

    return 0;
}`;
    return template
        .replace("{{FIELD_DEFINE}}", buildCppField())
        .replace("{{CODE_DEFINE}}", buildCppCode())
        .replace("{{DECODER_DEFINE}}", buildCppDecoder())
        .replace("{{CHANNEL_DEFINE}}", buildCppChannel())
}

function buildCppField() {
    if (UI.extFieldBox.checked === true) {
        const polyVec = toCppArray(Config.poly.vec);
        return `using F = Ext<Fp<${Config.code.fieldVal ** (1/Config.poly.deg)}>, ${polyVec}>;`;
    } else {
        return `using F = Fp<${Config.code.fieldVal}>;`;
    }
}

function buildCppCode() {
    let code = ``;
    if (Config.code.type === "Rep") {
        code += `    RepetitionCode<F> C(${Config.code.paramVal});\n`;
        if (Config.code.isDual) {
            code += `    SingleParityCheckCode<F> Cd = C.get_dual();\n`;
            if (Config.code.isSys) 
                code += `    Cd = SingleParityCheckCode<F>(Cd.get_equivalent_code_in_standard_form());\n`;
        }
        else {
            if (Config.code.isSys) 
                code += `    C = RepetitionCode<F>(C.get_equivalent_code_in_standard_form());\n`;
        }
    }
    else if (Config.code.type === "Ham") {
        code += `    HammingCode<F> C(${Config.code.paramVal});\n`;
        if (Config.code.isDual) {
            code += `    SimplexCode<F> Cd = C.get_dual();\n`;
            if (Config.code.isSys) 
                code += `    Cd = SimplexCode<F>(Cd.get_equivalent_code_in_standard_form());\n`;  
        }
        else {
            if (Config.code.isSys) 
                code += `    C = HammingCode<F>(C.get_equivalent_code_in_standard_form());\n`;  
        }
    }
    else if (Config.code.type === "Gol") {
        code += `    GolayCode<F> C;\n`;
        if (Config.code.isDual) {
            code += `    LinearCode<F> Cd = C.get_dual();\n`;
            if (Config.code.isSys)
                code += `    Cd = LinearCode<F>(Cd.get_equivalent_code_in_standard_form());\n`;  
        }
        else {
            if (Config.code.isSys)
                code += `    C = GolayCode<F>(C.get_equivalent_code_in_standard_form());\n`;              
        }
    } 
    else if (Config.code.type === "RM") {
        code += `    RMCode C(${Config.code.orderVal}, ${Config.code.paramVal});\n`;
        if (Config.code.isDual)
            code += `    LinearCode<F> Cd = C.get_dual();\n`;
    }
    else if (Config.code.type === "RS") {
        code += `    RSCode<F> C(${Config.code.alpha}, ${Config.code.beta}, ${Config.code.paramVal});\n`;
        if (Config.code.isDual) {
            code += `    LinearCode<F> Cd = C.get_dual();\n`;
            if (Config.code.isSys)
                code += `    Cd = LinearCode<F>(Cd.get_equivalent_code_in_standard_form());\n`;             
        }
        else {
            if (Config.code.isSys)
                code += `    C = RSCode<F>(C.get_equivalent_code_in_standard_form());\n`;             
        }
    } 
    else if (Config.code.type === "GRS") {
        code += 
`    ${buildCppVector(`a`, Config.code.locator)}
    ${buildCppVector(`a`, Config.code.multiplier)}
    GRSCode<F> C(a, d, ${Config.code.paramVal});\n`;
        if (Config.code.isDual) {
            code += `    GRSCode<F> Cd = C.get_dual();\n`;
            if (Config.code.isSys)
                code += `    Cd = GRSCode<F>(Cd.get_equivalent_code_in_standard_form());\n`; 
        }
        else {
            if (Config.code.isSys)
                code += `    C = GRSCode<F>(C.get_equivalent_code_in_standard_form());\n`; 
        }
    }
    else if (Config.code.type === "CC") {
        code += 
`    ${buildCppG_cc()}
    ConvolutionalCode<F> C(G_cc, ${Config.code.paramVal}, termination_t::zero_terminated);\n`;
        if (Config.code.isDual) 
            code += `    LinearCode<F> Cd = C.get_dual();\n`;
    }
    code += 
`    const size_t n = C.get_n();
    const size_t k = C.get_k();` 

    if (Config.code.type === "Lin") {
        const name = (Config.code.matrix.type === "G") ? `G` : `H`;
        /* Assign "=" here */
        code = `${buildCppMatrix(name)}\n`;

        if (name === "G") {
            code += `    LinearCode<F> C(n, k, G);\n`
        } else {
            code += `    LinearCode<F> C(n, n-k, H);\n`
        }
        if (Config.code.isDual) {
            code += `    LinearCode<F> Cd = C.get_dual();\n`;
            if (Config.code.isSys) 
                code += `    Cd = LinearCode<F>(Cd.get_equivalent_code_in_standard_form());`;             
        } 
        else {
            if (Config.code.isSys) 
                code += `    C = LinearCode<F>(C.get_equivalent_code_in_standard_form());`;             
        }
    }
    return code;
}

function buildCppDecoder() {
    if (UI.channelType.value === "hard") {
        switch (UI.decode.value) {
            case "ML_dec":
                return `method_t::ML`;
            case "BD_dec":
                return `method_t::BD`;
            case "RM_dec":
                return `method_t::recursive`;
            case "GSA_list_dec":
                return `list_method_t::GSA`;
            case "VI_list_dec":
                return `list_method_t::Viterbi`;
            default:
                return `undefined`;
        }
    }
    else if (UI.channelType.value === "soft") {
        switch (UI.decode.value) {
            case "ML_dec":
                return `method_t::ML_soft`;
            case "ss_MAP_dec":
                return `method_t::ssMAP`;
            case "BP_dec":
                return `method_t::BP`;
            case "LC_OS_dec":
                return `method_t::LC_OSD`;
            case "KVA_list_dec":
                return `list_method_t::KVA`;
            default:
                return `undefined`;
        }
    }
}

function buildCppChannel() {
    let channel = ``;
    if (UI.channelType.value === "hard") {
        channel += 
`    AWGN awgn(EbNOdB, 0.0, 2.0);
    auto pe = awgn.get_pe(); 
    SDMC<F> channel(pe);

    u >> enc >> channel >> dec >> encinv >> u_hat;`   
    }
    else if (UI.channelType.value === "soft") {
        
        if (UI.extFieldBox.checked) {
            channel += 
`    using F2 = Fp<2>; 
    DEMUX<F, F2> demux;\n`;
        }
        channel += 
`    BI_AWGN bi_awgn(EbNOdB);
    LLRCalculator<F> LLRs(bi_awgn);
    
    u >> enc >> bi_awgn >> LLRs >> dec >> encinv >> u_hat;`;
    }
    return channel;
}

function buildCppMatrix(name) {
    const rows = Config.code.matrix.value;
    let out = `    Matrix<F> ${name} = {\n`;
    for (const row of rows) {
        out += `    { ${row.join(", ")} },\n`;
    }
    out += `    };\n`;

    out += 
`    const size_t k = ${rows.size()};
    const size_t n = ${rows[0].size()};`;    
    return out;    
}

function buildCppVector(name, input) {
    return `Vector<F> ${name} = ${input}`
}

function buildCppG_cc() {
    let s = Config.code.octalList;
    let G_cc = ``;

    /* Count rows (k_cc) */
    const k_cc = (s.match(/},{/g) || []).length + 1;

    /* No extend field */
    if (!UI.extFieldBox.checked) { 
        /* Re-write the octalList */
        G_cc = `${s}`;
    } else { /* Extend field */
        /* Split rows */
        const rows = s.split(/},{/).map(r => r.replace(/[{}]/g, "")); 
        
        /* Tokenize by commas and parentheses subpairs */
        const tokenize = (row) => {
            const tokens = [];
            let current = "";
            let depth = 0;
    
            for (const ch of row) {
                if (ch === "(") depth++;
                if (ch === ")") depth--;
    
                if (ch === "," && depth === 0) {
                    tokens.push(current);
                    current = "";
                } else {
                    current += ch;
                }
            }
            if (current.length > 0) tokens.push(current);
            return tokens;
        };  
        
        /* Convert tokens to correct Polynomial class form */
        const convertToken = (tok) => {
            if (tok.startsWith("(") && tok.endsWith(")")) {
                const inside = tok.slice(1, -1);
                return `Polynomial<F>({${inside}})`;
            }
            return `Polynomial<F>(${tok})`;
        };
        
        /* Convert each row */
        const cppRows = rows.map(row => {
            const rowTokens = tokenize(row).map(convertToken);
            return `{${rowTokens.join(",")}}`;
        });
    
        /* Reassemble matrix */
        const polyOut = `{${cppRows.join(",")}}`;
    
        /* Wrap in Matrix or Vector */
        G_cc = (k_cc === 1)
            ? `Vector<Polynomial<F>>(${polyOut})`
            : `Matrix<Polynomial<F>>(${polyOut})`;
    }
    if (UI.extFieldBox.checked) {
        if (k_cc === 1)
            return `const Vector<Polynomial<F>> G_cc = ${G_cc};`;
        else
            return `const Matrix<Polynomial<F>> G_cc = ${G_cc};`;
    } else {
        if (k_cc === 1)
            return `const std::initializer_list<unsigned> G_cc = ${G_cc}`;
        else
            return `const std::initializer_list<std::initializer_list<unsigned>> G_cc = ${G_cc}`;
    }
}
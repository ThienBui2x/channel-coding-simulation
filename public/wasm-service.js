import { SERVER } from './home-config.js'
import { dataCache } from './home-config.js'

/* "async" - enable 'await' usage inside 
 *  => The function returns a Promise, not a specific data type
*/
export async function loadWasm(fieldVal, polyDeg, polyVec = "()") {
    /*
     * typeBuild - "full": fieldVal is base prime number
     *  - This build contains all the Channel Codes with Irre-Polynomial calculation
     *  - Provoked by "Calc Poly" Button & "Run" button
     * typeBuild - "app": fieldVal is power of prime number
     *  - This build contains only the Channel Codes
     *  - Provoked by "Run" Button
    */

    /*
     * Use case 1 - User cares only Finite field ("Run" only)
     *  - The default PolyDeg is 1, hence triggering "Run" -> "full" binding
     * Use case 2 - User triggers "Calc Poly" before "Run"
     *  S1: "Calc Poly": param "PolyDeg" passes as 1 -> "full" binding (Ex: 'base' = 2) -> build <F2>
     *      (Ex: from S1 let 'deg' = 2 -> we have 'vec' as well -> sufficient to build ExtField)
     *  S2: "Run": extFieldVal is calculated -> "app" binding -> build <F4> 
     *      (since power of a prime could be NEVER an another prime base field)
     * Use case 3 - User Triggers "Calc Poly", then change the Finite field & hit "Run"
     *  S1: "Calc Poly": param "PolyDeg" passes as 1 -> "full" binding (Ex: 'base' = 2) -> build <F2>
     *      (Ex: from S1 let 'deg' = 2 -> we have 'vec' as well -> sufficient to build ExtField) 
     *  S2: Adjust "Finite Field" (Ex: change 'base' = 3) 
     *      (Hence the 'vec' is still applicable ONLY for 'base' = 2 -> insufficient to build ExtField)
     * Use case 3.1 - "Run" with old parameters (fixed 'base' & 'deg' after "Calc Poly")
     *  S3: "Run": extFieldVal is calculated with matching 'vec' -> build accordingly
     *      A msg appears showing "Build with 'base' = 2, 'deg' = 2 with 'vec' = 1,1,1"
     *      -> Indicate user that the changing parameter (finite-field/ Poly Deg-Vec) have to re-"Calc Poly" 
     */
    let extFieldVal = 2; 
    let urlReqStr = "";
    const urlReqPrefix = `${SERVER}/wasm?`;
    if (polyDeg === 1) {    // Base Prime cases - full_bind
        console.log("Request Full bind");
        extFieldVal = fieldVal;
        urlReqStr = `${urlReqPrefix}fieldVal=${fieldVal}&polyDeg=${polyDeg}`;
    } else {    // Power Prime cases - app_bind
        console.log("Request App bind");
        extFieldVal = fieldVal ** polyDeg;
        urlReqStr = `${urlReqPrefix}fieldVal=${fieldVal}&polyDeg=${polyDeg}&polyVec=${polyVec}`;
    }

    // Locate the matching 'wasm-files' (a.k.a 'output') directory 
    const base = `${SERVER}/wasm-files/finiteField_${extFieldVal}/`;

    // 1) fetch loader with forwarded error messages  
    const res = await fetch(urlReqStr);

    if (!res.ok) {
        const errData = await res.json(); 

        // throw error to the try..catch
        throw new Error(errData.error || errData.message);
    }
    const jsCode = await res.text();

    // 2) evaluate loader → factory (use exact EXPORT_NAME here)
    const ModuleFactory = new Function(jsCode + "; return createModule;")();

    // 3) instantiate with custom wasm path
    /* "locateFile" - Emscripten runtime hook, used to hook the wanted .wasm */
    const Module = await ModuleFactory({
        locateFile: (path) => {
            if (path.endsWith(".wasm")) {
                return base + path;
            }
            return path;
        }
    });

    return Module;
}

export function getWasmData(Module, Code) {
    // unique key for each run
    const key = `${Code.label}<${Code.fieldVal}> (${Code.paramVal}_${Code.powerVal}_${Code.stepVal})`;  
    let dataNew = {
        data: {
            bitErr: {
                name: "Bit-Err",
                value: 0.0,
            },
            wordErr: {
                name: "Word-Err",
                value: 0.0,
            },
        },
        power: Code.powerVal,
        steps: Code.stepVal
    };

    if (dataCache[key]) {
        console.log("Using webpage cached data");
        dataNew.data = dataCache[key].data;
        return dataNew;
    }

    // call WASM module
    console.log("Run new data");
    let res = Code.run(Module, Code.paramVal, Code.powerVal, Code.stepVal);

    const newName = `${Code.label} [F${Code.fieldVal}; ${res.codeLen}, ${res.codeDim}]`;
    dataNew.data.bitErr.name = `Bit-Error ${newName}`;
    dataNew.data.bitErr.value = res.bitErr;
    dataNew.data.wordErr.name = `Word-Error ${newName}`;
    dataNew.data.wordErr.value = res.wordErr;

    console.log("Code Length: ", res.codeLen);
    console.log("Code Dim: ", res.codeDim);
    console.log("Bit error: ", res.bitErr);
    console.log("Word error: ", res.wordErr);

    // store in dataCache  
    dataCache[key] = {
        data: {
            bitErr: {
                name: dataNew.data.bitErr.name,
                value: dataNew.data.bitErr.value,
            },
            wordErr: {
                name: dataNew.data.wordErr.name,
                value: dataNew.data.wordErr.value 
            },
        },
        power: dataNew.power,
        steps: dataNew.steps
    };
    return dataNew;
}
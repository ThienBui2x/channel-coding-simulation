function getUniqueSimKey (body, isInfoOnly) {
    /* Construct unique key for each run */
    const key_prefix = `${body.codeCfg.type}<F${body.extFieldVal}> (PolyVec ${body.polyVec})`;  

    let key_infix = "";
    if (body.codeCfg.type === "Lin") key_infix = `(Hash: ${body.codeCfg.matHash})`;
    else if (body.codeCfg.type != "Gol") key_infix = `(Param: ${body.codeCfg.param})`;
    else if (body.codeCfg.type === "RM") key_infix = `(Order: ${body.codeCfg.order} Length: ${body.codeCfg.param})`;

    let decType = "";
    if      (body.codeCfg.decType === 0) decType = "ML_dec";
    else if (body.codeCfg.decType === 1) decType = "BD_dec";
    else if (body.codeCfg.decType === 2) decType = "ss_MAP_dec";
    else if (body.codeCfg.decType === 3) decType = "RM_dec";
    else if (body.codeCfg.decType === 4) decType = "BP_dec";
    let simType = "hard";
    if (body.codeCfg.simType === 1) simType = "soft";
    let runType = "sim";
    if (body.codeCfg.isSim === false) runType = "calc";
    let isSys = "";
    if (body.codeCfg.isSys === true) isSys = "(sys) ";

    let key_posfix = ``;
    /* Running code information only */
    if (isInfoOnly === true) {
        key_posfix = `${isSys}`;
        return`${key_prefix} ${key_infix} ${key_posfix}`;
    }
    /* Running simulation or calculation */
    if (runType === "sim") {
        key_posfix = `(${decType}) (${simType}) ${isSys}` +
                     `( Goal ${body.simCfg.errorWordsGoal}-Bit-errors Max:${body.simCfg.maxTotalWords} ` +
                     `(${body.simCfg.startEbNO}dB->${body.simCfg.stopEbNO}dB-Step:${body.simCfg.stepEbNO}) )`;
    } else {
        key_posfix = `(${decType}) (${runType})`;
    }
    return`${key_prefix} ${key_infix} ${key_posfix}`;
}

module.exports = { 
    getUniqueSimKey 
};
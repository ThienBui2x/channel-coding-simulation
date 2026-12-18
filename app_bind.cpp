/**
 * @file app_bind.cpp
 * @author Thien Bui Vinh
 * Assisted-by: Mityl (Muse Spark 1.3)
 * Assisted-by: Claude (Sonnet 5.5)
 * @brief Emscripten (Embind) interface between C++ and JavaScript.
 *
 * This file contains no simulation logic. It only exposes C++ types and
 * functions (from sims.hpp / misc.hpp) to JavaScript, so the frontend
 * can build a configuration, call the simulation, and read the result
 * from the compiled WebAssembly module.
 *
 * Exposed functions:
 *   get_irr_poly_coe()  Irreducible-polynomial coefficients for the
 *                       chosen prime field. Only bound when
 *                       EXTEND_FIELD == 0 (no extension field yet).
 *   get_lut_table()     Finite-field look-up tables (e.g. for the
 *                       .vh / FPGA export in the frontend).
 *   getSERData(cfg)     Run one Monte Carlo simulation for the given
 *                       SERConfigs and return a SimResDouble.
 *
 * @note The configuration/result types registered below are documented
 *       in types.hpp; only their JavaScript field names are fixed here.
 * @note Every struct field used from JavaScript must be registered
 *       here; adding a field without adding it below makes it
 *       invisible (undefined) on the JavaScript side.
 */
#include <emscripten/bind.h>
#include "sims.hpp"
#include "misc.hpp"

#if !EXTEND_FIELD
EMSCRIPTEN_BINDINGS(my_polynomials) {
    emscripten::function("get_irr_poly_coe", &get_irr_poly_coe);
}
#endif
EMSCRIPTEN_BINDINGS(my_lut_tables) {
    emscripten::function("get_lut_table",  &get_lut_table);
}

EMSCRIPTEN_BINDINGS(my_simulations) {
    // Standard (nested) vectors need explicit registration
    emscripten::register_vector<int>("VectorInt");
    emscripten::register_vector<double>("VectorDouble");
    emscripten::register_vector<size_t>("VectorSizet");
    emscripten::register_vector<Perr<double>>("VectorPerrDouble");
    emscripten::register_vector<CodeConfig>("VectorCodeConfig");
    // Self-defined structures need explicit registration
    emscripten::value_object<SimConfig>("SimConfig")
        .field("errorWordsGoal",&SimConfig::errorWordsGoal)
        .field("maxTotalWords", &SimConfig::maxTotalWords)
        .field("seed",          &SimConfig::seed)
        .field("isInfoOnly",    &SimConfig::isInfoOnly)
        .field("startEbN0",     &SimConfig::startEbN0)
        .field("stopEbN0",      &SimConfig::stopEbN0)
        .field("stepEbN0",      &SimConfig::stepEbN0) 
        .field("stopPx",        &SimConfig::stopPx)   
        .field("stepPx",        &SimConfig::stepPx);  
    emscripten::value_object<CodeConfig>("CodeConfig")
        .field("type",          &CodeConfig::type)
        .field("isDual",        &CodeConfig::isDual)
        .field("isSys",         &CodeConfig::isSys)
        .field("mod",           &CodeConfig::mod)
        .field("param",         &CodeConfig::param)
        .field("matType",       &CodeConfig::matType)
        .field("matrix",        &CodeConfig::matrix)
        .field("order",         &CodeConfig::order)
        .field("alpha",         &CodeConfig::alpha)
        .field("b",             &CodeConfig::b)
        .field("locator",       &CodeConfig::locator)
        .field("multiplier",    &CodeConfig::multiplier)
        .field("octal",         &CodeConfig::octal)
        .field("pos",           &CodeConfig::pos)
        .field("vec",           &CodeConfig::vec); 
    emscripten::value_object<LC_OS_Dec>("LC_OS_Dec") 
        .field("delta",         &LC_OS_Dec::delta)
        .field("ellMax",        &LC_OS_Dec::ellMax);
    emscripten::value_object<GSA_LDec>("GSA_LDec")
        .field("mul",           &GSA_LDec::mul)
        .field("size",          &GSA_LDec::size);
    emscripten::value_object<KVA_LDec>("KVA_LDec")
        .field("strength",      &KVA_LDec::strength)
        .field("size",          &KVA_LDec::size);         
    emscripten::value_object<DecConfig>("DecConfig")
        .field("channel",       &DecConfig::channel) 
        .field("type",          &DecConfig::type)
        .field("isSim",         &DecConfig::isSim)
        .field("param",         &DecConfig::param)
        .field("lc_osd",        &DecConfig::lc_osd)
        .field("GSA",           &DecConfig::GSA)
        .field("KVA",           &DecConfig::KVA); 
    emscripten::value_object<SERConfigs>("SERConfigs")
        .field("sim",           &SERConfigs::sim)
        .field("code",          &SERConfigs::code)
        .field("dec",           &SERConfigs::dec)
        .field("comps",         &SERConfigs::comps);
    emscripten::value_object<Perr<double>>("PerrDouble")
        .field("px",            &Perr<double>::px)
        .field("symErr",        &Perr<double>::symErr)
        .field("wordErr",       &Perr<double>::wordErr)
        .field("wordFail",      &Perr<double>::wordFail);                
    emscripten::value_object<SimRes<double>>("SimResDouble")
        .field("infoMsg",       &SimRes<double>::infoMsg)
        .field("codeLen",       &SimRes<double>::n)
        .field("codeDim",       &SimRes<double>::k)   
        .field("lenPerr",       &SimRes<double>::lenPerr)  
        .field("perr",          &SimRes<double>::perr)  
        .field("EbN0_const",    &SimRes<double>::EbN0_const)
        .field("peVals",        &SimRes<double>::peVals)
        .field("Shannons",      &SimRes<double>::Shannons);
    emscripten::function("getSERData",  &getSERData);
}
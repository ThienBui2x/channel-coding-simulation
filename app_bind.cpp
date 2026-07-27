#include <emscripten/bind.h>
#include "commons.hpp"
#include "codesSim.hpp"

#if !EXTEND_FIELD
EMSCRIPTEN_BINDINGS(my_polynomials) {
    emscripten::function("get_irr_poly_coe", &get_irr_poly_coe);
}
#endif

EMSCRIPTEN_BINDINGS(my_codes) {
    /* Standard vector datatype need to be explicitly registered */
    emscripten::register_vector<double>("VectorDouble");
    /* Self-defined structures need to be explicitly registered */
    emscripten::value_object<SimConfig>("SimConfig")
        .field("errorBitsGoal", &SimConfig::errorBitsGoal)
        .field("maxTotalBits",  &SimConfig::maxTotalBits)
        .field("startEbNO",     &SimConfig::startEbNO)
        .field("stopEbNO",      &SimConfig::stopEbNO)
        .field("stepEbNO",      &SimConfig::stepEbNO)
        .field("isInfoOnly",    &SimConfig::isInfoOnly);
    emscripten::value_object<CodeConfig>("CodeConfig")
        .field("type",          &CodeConfig::type)
        .field("param",         &CodeConfig::param)
        .field("order",         &CodeConfig::order)
        .field("matType",       &CodeConfig::matType)
        .field("matrix",        &CodeConfig::matrix)
        .field("alpha",         &CodeConfig::alpha)
        .field("beta",          &CodeConfig::beta)
        .field("locator",       &CodeConfig::locator)
        .field("multiplier",    &CodeConfig::multiplier)
        .field("simType",       &CodeConfig::simType)
        .field("decType",       &CodeConfig::decodingType)
        .field("isSys",         &CodeConfig::isSystematic)
        .field("isSim",         &CodeConfig::isSimulation)
        .field("lc_osd",        &CodeConfig::lc_osd)
        .field("SA",            &CodeConfig::SA)
        .field("GSA",           &CodeConfig::GSA)
        .field("KVA",           &CodeConfig::KVA);
    emscripten::value_object<LC_OS_Dec>("LC_OS_Dec") 
        .field("delta",         &LC_OS_Dec::delta)
        .field("ellMax",        &LC_OS_Dec::ellMax);
    emscripten::value_object<SA_LDec>("SA_LDec")
        .field("size",          &SA_LDec::size);
    emscripten::value_object<GSA_LDec>("GSA_LDec")
        .field("mul",           &GSA_LDec::mul)
        .field("size",          &GSA_LDec::size);
    emscripten::value_object<KVA_LDec>("KVA_LDec")
        .field("strength",      &KVA_LDec::strength)
        .field("size",          &KVA_LDec::size);                
    emscripten::value_object<Perr<double>>("PerrDouble")
        .field("codeLen",       &Perr<double>::n)
        .field("codeDim",       &Perr<double>::k)
        .field("bitErr",        &Perr<double>::bitErr)
        .field("wordErr",       &Perr<double>::wordErr)
        .field("wordFail",      &Perr<double>::wordFail)
        .field("infoMsg",       &Perr<double>::infoMsg);
    emscripten::function("getBERData",  &getBERData);
}
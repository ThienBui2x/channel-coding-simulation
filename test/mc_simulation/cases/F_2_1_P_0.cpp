#include "test_suites.hpp"
using namespace testrun;

int main() {
    vector<TestSuite> suites = {
        suiteRepC(3, SimType::HARD),
        suiteRepC(3, SimType::SOFT),
        suiteSPCC(3, SimType::HARD),
        suiteSPCC(3, SimType::SOFT),   
        suiteHamC(3, SimType::HARD),
        suiteHamC(3, SimType::SOFT),               
        suiteSimC(3, SimType::HARD),
        suiteSimC(3, SimType::SOFT),  
        suiteGolC(SimType::HARD),
        suiteGolC(SimType::SOFT),  
        suiteRMC(2, 4, SimType::HARD),
        suiteRMC(2, 4, SimType::SOFT),  
        suiteCC("{{02,01,03}, {01,04,07}}", SimType::HARD), 
        suiteCC("{{02,01,03}, {01,04,07}}", SimType::SOFT), 
        suiteLinC(),
        suiteModC(),
        suiteProdC(),
        suiteErasureC(),
    };

    return runAll(suites, __FILE__);
}
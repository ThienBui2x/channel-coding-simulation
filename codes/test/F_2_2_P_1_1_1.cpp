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
    };

    return runAll(suites, __FILE__);
}
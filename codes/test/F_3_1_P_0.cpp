#include "test_suites.hpp"
using namespace testrun;

int main() {
    vector<TestSuite> suites = {
        suiteRepC(3, SimType::HARD),
        suiteSPCC(3, SimType::HARD),
        suiteHamC(3, SimType::HARD),          
        suiteSimC(3, SimType::HARD),
        suiteGolC(SimType::HARD),
    };

    return runAll(suites, __FILE__);
}
#include "test_suites.hpp"
using namespace testrun;

int main() {
    vector<TestSuite> suites = {
        suiteRS(2,1,3, SimType::HARD),  
        suiteRS(2,1,5, SimType::HARD),
        suiteRS(2,1,7, SimType::HARD),
        suiteRS(2,1,9, SimType::HARD),
        suiteRS(2,1,11, SimType::HARD),
        suiteRS(2,1,13, SimType::HARD),
        suiteRS(2,1,5, SimType::SOFT),
        suiteBCHC(),
        suiteAltC(),
        suiteGopC(),
    };

    return runAll(suites, __FILE__);
}
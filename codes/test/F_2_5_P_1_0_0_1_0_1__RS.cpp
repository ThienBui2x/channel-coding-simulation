#include "test_suites.hpp"
using namespace testrun;

int main() {
    vector<TestSuite> suites = {
        suiteRS(2,1,23, SimType::HARD), 
        suiteRS(2,1,25, SimType::HARD),
        suiteRS(2,1,27, SimType::HARD),
        suiteRS(2,1,29, SimType::HARD),
    };

    return runAll(suites, __FILE__);
}
#include "test_suites.hpp"
using namespace testrun;

int main() {
    vector<TestSuite> suites = {
        suiteRS(2,1,3, SimType::HARD),
        suiteRS(2,1,5, SimType::HARD),
        suiteConcatC(),
    };

    return runAll(suites, __FILE__);
}
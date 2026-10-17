#include "test_suites.hpp"
using namespace testrun;

int main() {
    vector<TestSuite> suites = {
        suiteRS(63,1,55, SimType::HARD), 
    };

    return runAll(suites, __FILE__);
}
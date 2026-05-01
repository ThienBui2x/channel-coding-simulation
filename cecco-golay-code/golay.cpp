#include <iostream>
#include "golay.hpp"

int main(void) {
    vector<double> Pe_arr = golay(4,10);

    for (auto i : Pe_arr) {
        cout << i;
        cout << endl;
    }
}
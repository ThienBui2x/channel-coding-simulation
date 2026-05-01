#include <iostream>
#include "hamming.hpp"

int main(void) {
    vector<double> Pe_arr = hamming(3,4,10);

    for (auto i : Pe_arr) {
        cout << i;
        cout << endl;
    }
}
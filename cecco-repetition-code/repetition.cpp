#include <iostream>
#include "repetition.hpp"

int main(void){
    vector<double> Pe_arr = repetition(3, 4, 10);

    for (auto i : Pe_arr) {
        cout << i;
        cout << endl;
    }
}
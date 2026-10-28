#ifndef TEST_SUITES_H
#define TEST_SUITES_H
#pragma once

#include "test_runner.hpp"

inline testrun::TestSuite suiteRepC(int length, SimType channel) {
    if (channel == SimType::HARD) {
        return {"Repetition Code - length = 3 - HARD", {
            {"ML_DEC", simCfg(), RepCodeCfg(length), decCfg(channel, ML_DEC)},
            {"BD_DEC", simCfg(), RepCodeCfg(length), decCfg(channel, BD_DEC)}, 
        }};            
    } else {
        return {"Repetition Code - length = 3 - SOFT", {
            {"ML_DEC", simCfg(), RepCodeCfg(length), decCfg(channel, ML_DEC)},
            {"ss_MAP_DEC", simCfg(), RepCodeCfg(length), decCfg(channel, ss_MAP_DEC)},
            {"BP_DEC", simCfg(), RepCodeCfg(length), decCfg(channel, BP_DEC)},
            {"LC_OS_DEC", simCfg(), RepCodeCfg(length), LC_OSDecCfg(4,1024)},
        }};  
    } 
}
inline testrun::TestSuite suiteSPCC(int size, SimType channel) {
    if (channel == SimType::HARD) {
        return {"Single Parity-Check Code - size = 3 - HARD", {
            {"ML_DEC", simCfg(), SPCCodeCfg(size), decCfg(channel, ML_DEC)},
            {"BD_DEC", simCfg(), SPCCodeCfg(size), decCfg(channel, BD_DEC)},
        }};         
    } else {
        return {"Single Parity-Check Code - size = 3 - SOFT", {
            {"ML_DEC", simCfg(), SPCCodeCfg(size), decCfg(channel, ML_DEC)},
            {"ss_MAP_DEC", simCfg(), SPCCodeCfg(size), decCfg(channel, ss_MAP_DEC)},
            {"BP_DEC", simCfg(), SPCCodeCfg(size), decCfg(channel, BP_DEC)},
            {"LC_OS_DEC", simCfg(), SPCCodeCfg(size), LC_OSDecCfg(4,1024)},
        }};  
    }
  
}
inline testrun::TestSuite suiteHamC(int s, SimType channel) {
    if (channel == SimType::HARD) {
        return {"Hamming Code - s-param = 3 - HARD", {
            {"ML_DEC", simCfg(), HamCodeCfg(s), decCfg(channel, ML_DEC)},
            {"BD_DEC", simCfg(), HamCodeCfg(s), decCfg(channel, BD_DEC)}, 
        }};        
    } else {
        return {"Hamming Code - s-param = 3 - SOFT", {
            {"ML_DEC", simCfg(), HamCodeCfg(s), decCfg(channel, ML_DEC)},
            {"ss_MAP_DEC", simCfg(), HamCodeCfg(s), decCfg(channel, ss_MAP_DEC)},
            {"BP_DEC", simCfg(), HamCodeCfg(s), decCfg(channel, BP_DEC)},
            {"LC_OS_DEC", simCfg(), HamCodeCfg(s), LC_OSDecCfg(4,1024)},
        }}; 
    }       
}
inline testrun::TestSuite suiteSimC(int s, SimType channel) {
    if (channel == SimType::HARD) {
        return {"Simplex Code - s-param = 3 - HARD", {
            {"ML_DEC", simCfg(), SimCodeCfg(s), decCfg(channel, ML_DEC)},
            {"BD_DEC", simCfg(), SimCodeCfg(s), decCfg(channel, BD_DEC)},
        }}; 
    } else {
        return {"Simplex Code - s-param = 3 - SOFT", {
            {"ML_DEC", simCfg(), SimCodeCfg(s), decCfg(channel, ML_DEC)},
            {"ss_MAP_DEC", simCfg(), SimCodeCfg(s), decCfg(channel, ss_MAP_DEC)},
            {"BP_DEC", simCfg(), SimCodeCfg(s), decCfg(channel, BP_DEC)},
            {"LC_OS_DEC", simCfg(), SimCodeCfg(s), LC_OSDecCfg(4,1024)},
        }};    
    }  
}
inline testrun::TestSuite suiteGolC(SimType channel) {
    if (channel == SimType::HARD) {
        return {"Golay Code - HARD", {
            {"ML_DEC", simCfg(), GolCodeCfg(), decCfg(channel, ML_DEC)},
            {"BD_DEC", simCfg(), GolCodeCfg(), decCfg(channel, BD_DEC)},
        }}; 
    } else {
        return {"Golay Code - SOFT", {
            {"ML_DEC", simCfg(), GolCodeCfg(), decCfg(channel, ML_DEC)},
            {"ss_MAP_DEC", simCfg(), GolCodeCfg(), decCfg(channel, ss_MAP_DEC)},
            {"BP_DEC", simCfg(), GolCodeCfg(), decCfg(channel, BP_DEC)},
            {"LC_OS_DEC", simCfg(), GolCodeCfg(), LC_OSDecCfg(4,1024)},
        }}; 
    }       
}
inline testrun::TestSuite suiteRMC(int order, int m, SimType channel) {
    if (channel == SimType::HARD) {
        return {"Reed-Muller Code - order = 2 & exp-m = 4 - HARD", {
            {"ML_DEC", simCfg(), RMCodeCfg(order, m), decCfg(channel, ML_DEC)},
            {"BD_DEC", simCfg(), RMCodeCfg(order, m), decCfg(channel, BD_DEC)},
            {"REC_DEC", simCfg(), RMCodeCfg(order, m), decCfg(channel, REC_DEC)},  
        }};           
    } else {
        return {"Reed-Muller Code - order = 2 & exp-m = 4 - SOFT", {
            {"ML_DEC", simCfg(), RMCodeCfg(order, m), decCfg(channel, ML_DEC)},
            {"ss_MAP_DEC", simCfg(), RMCodeCfg(order, m), decCfg(channel, ss_MAP_DEC)},
            {"BP_DEC", simCfg(), RMCodeCfg(order, m), decCfg(channel, BP_DEC)},
            {"LC_OS_DEC", simCfg(), RMCodeCfg(order, m), LC_OSDecCfg(4,1024)},
        }};  
    }   
}
inline testrun::TestSuite suiteCC(string octal, SimType channel) {
    if (channel == SimType::HARD) {
        return { "Convolutional Code " + octal + " HARD", {
            {"ML_DEC", simCfg(), ConvoCodeCfg(octal, 6), decCfg(channel, ML_DEC)},
            {"BD_DEC", simCfg(), ConvoCodeCfg(octal, 6), decCfg(channel, BD_DEC)},
            {"VI_LDEC", simCfg(), ConvoCodeCfg(octal, 6), decCfg(channel, VI_LDEC)},
        }};
    } else {
        return { "Convolutional Code " + octal + " SOFT", {
            {"ML_DEC", simCfg(), ConvoCodeCfg(octal, 6), decCfg(channel, ML_DEC)},
            {"ss_MAP_DEC", simCfg(), ConvoCodeCfg(octal, 6), decCfg(channel, ss_MAP_DEC)},
            {"BP_DEC", simCfg(), ConvoCodeCfg(octal, 6), decCfg(channel, BP_DEC)},
            {"LC_OS_DEC", simCfg(), ConvoCodeCfg(octal, 6), LC_OSDecCfg(4,1024)},
        }};
    }
}
inline testrun::TestSuite suiteRS(int alpha, int b, int k, SimType channel) {
    if (channel == SimType::HARD) {
        string name = "alpha=" + to_string(alpha) + " b=" + to_string(b) + " k=" + to_string(k);
        return { " Reed-Solomon Code - HARD - ML_Dec", {
            {name, simCfg(), RSCodeCfg(alpha, b, k), decCfg(channel, ML_DEC)},
        }};
    } else {
        return { "General Reed-Solomon Code - SOFT", {

        }};
    }   
}
inline testrun::TestSuite suiteGRS(string a, string d, int k, SimType channel) {
    if (channel == SimType::HARD) {
        return { "General Reed-Solomon Code - GSA List Dec", {
            {"m=2 l=3", simCfg(), GRSCodeCfg(a, d, k), GSA_listDeccfg(2, 3)},
            {"m=2 l=4", simCfg(), GRSCodeCfg(a, d, k), GSA_listDeccfg(2, 4)},
            {"m=3 l=4", simCfg(), GRSCodeCfg(a, d, k), GSA_listDeccfg(3, 4)},
            {"m=3 l=5", simCfg(), GRSCodeCfg(a, d, k), GSA_listDeccfg(3, 5)},
            {"m=4 l=5", simCfg(), GRSCodeCfg(a, d, k), GSA_listDeccfg(4, 5)},
            {"m=3 l=6", simCfg(), GRSCodeCfg(a, d, k), GSA_listDeccfg(3, 6)},
            {"m=4 l=6", simCfg(), GRSCodeCfg(a, d, k), GSA_listDeccfg(4, 6)},
            {"m=5 l=6", simCfg(), GRSCodeCfg(a, d, k), GSA_listDeccfg(5, 6)},
            {"m=3 l=7", simCfg(), GRSCodeCfg(a, d, k), GSA_listDeccfg(3, 7)},
            {"m=4 l=7", simCfg(), GRSCodeCfg(a, d, k), GSA_listDeccfg(4, 7)},
            {"m=5 l=7", simCfg(), GRSCodeCfg(a, d, k), GSA_listDeccfg(5, 7)},
            {"m=6 l=7", simCfg(), GRSCodeCfg(a, d, k), GSA_listDeccfg(6, 7)},
        }};
    } else {
        return { "General Reed-Solomon Code - SOFT", {

        }};
    }        
}

#endif /* TEST_SUITES_H */
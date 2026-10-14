#include "sims.hpp"
#include <nlohmann/json.hpp>

using json = nlohmann::json;

int main() {
    cout << "+++++++++++++++++++++++++++++ DEBUG MSG START +++++++++++++++++++++++++++++" << endl;
    /* Read JSON from stdin */
    string input;
    getline (cin, input);

    if (input.empty()) {
        cerr << "No input received" << endl;
        return 1;
    }
    json req;
    try {
        req = json::parse(input);
    } catch (const std::exception& e) {
        cerr << "Invalid JSON: " << e.what() << endl;
        return 1;
    }

    /* Extract config */
    string key = req["simKey"];

    // cout << "----BUILD DEBUG MSG----" << endl;
    // cout << req["simCfg"]["errorWordsGoal"] << endl;
    // cout << req["simCfg"]["maxTotalWords"] << endl;
    // cout << req["simCfg"]["startEbNO"] << endl;
    // cout << req["simCfg"]["stopEbNO"] << endl;
    // cout << req["simCfg"]["stepEbNO"] << endl;
    // cout << req["codeCfg"]["type"] << endl;
    // cout << req["codeCfg"]["param"] << endl;
    // cout << req["codeCfg"]["matType"] << endl;
    // cout << req["codeCfg"]["matrix"] << endl;
    // cout << req["codeCfg"]["simType"] << endl;
    // cout << req["codeCfg"]["decType"] << endl;
    // cout << req["codeCfg"]["isSys"] << endl;
    // cout << req["codeCfg"]["isSim"] << endl;
    // cout << "----END BUILD DEBUG MSG----" << endl;

    SimConfig sim;
    sim.errorWordsGoal = req["simCfg"]["errorWordsGoal"];
    sim.maxTotalWords  = req["simCfg"]["maxTotalWords"];
    sim.startEbNO     = req["simCfg"]["startEbNO"];
    sim.stopEbNO      = req["simCfg"]["stopEbNO"];
    sim.stepEbNO      = req["simCfg"]["stepEbNO"];
    sim.isInfoOnly    = false;

    CodeConfig code;
    code.type          = req["codeCfg"]["type"];
    code.param         = req["codeCfg"]["param"];
    code.order         = req["codeCfg"]["order"];
    code.matType       = req["codeCfg"]["matType"];
    code.matrix        = req["codeCfg"]["matrix"];
    code.simType       = req["codeCfg"]["simType"];
    code.decodingType  = req["codeCfg"]["decType"];
    code.isDual        = req["codeCfg"]["isDual"];
    code.isSys         = req["codeCfg"]["isSys"];
    code.isSim         = req["codeCfg"]["isSim"];


    /* Load existing JSON result if exists */
    json out;
    ifstream ifs(RESULT_PATH);
    if (ifs.is_open()) {
        try {
            ifs >> out;
        } catch (...) {
            /* Corrupted or empty file */
            out = json::object();
        }
        ifs.close();
    }

    /* Check for the key availability */
    if(out.contains(key)) {
        cout << ">> Cache hit for key = " << key << endl; 
        cout << "++++++++++++++++++++++++++++++ DEBUG MSG END ++++++++++++++++++++++++++++++" << endl;
        return 0;
    }

    /* Run simulation */
    auto result = getBERData(sim, code);

    /* Output JSON result to the same file */
    out[key]["bitErr"]  = result.bitErr;
    out[key]["wordErr"] = result.wordErr;
    out[key]["codeLen"] = result.n;
    out[key]["codeDim"] = result.k;

    ofstream ofs(RESULT_PATH);
    if (!ofs.is_open()) {
        cerr << "Cannot open result file" << RESULT_PATH << endl;
        cout << "++++++++++++++++++++++++++++++ DEBUG MSG END ++++++++++++++++++++++++++++++" << endl;
        return 1;
    }
    ofs << out.dump(4);
    ofs.close();
    cout << "++++++++++++++++++++++++++++++ DEBUG MSG END ++++++++++++++++++++++++++++++" << endl;
    return 0;
}
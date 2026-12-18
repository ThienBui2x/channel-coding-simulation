#ifndef TEST_RUNNER_H
#define TEST_RUNNER_H
#pragma once

#include "test_config.hpp"
#include "sims.hpp"

// test/mc_simulation/include/test_runner.hpp
// Runs TestSuites through getSERData() and writes one HTML report per test .cpp:
//   report/test-reports-for-<cpp stem>.html   (overwritten on every run)

#include <chrono>
#include <cstdlib>
#include <ctime>
#include <exception>
#include <filesystem>
#include <fstream>
#include <iomanip>
#include <iostream>
#include <sstream>
#include <string>
#include <vector>

namespace testrun {

constexpr const char* CODE_VERSION = "v1.0.0";   // fixed for now
constexpr const char* REPORT_DIR   = "report";   // relative to cwd (= test/mc_simulation)

struct TestCase {
    string      name;
    SimConfig   sim;
    CodeConfig  code;
    DecConfig   dec;
    vector<CodeConfig> comps = {};
};

struct TestSuite {
    string name;
    vector<TestCase> cases;
};
struct CaseResult {
    string name;
    bool        ok = false;
    string error;        // filled when ok == false
    double      seconds = 0.0;
    long long   n = 0, k = 0;
    string detailHtml;   // pre-rendered result tables
};
struct SuiteResult {
    string             name;
    vector<CaseResult> cases;
    size_t failed() const {
        size_t f = 0;
        for (const auto& c : cases) if (!c.ok) ++f;
        return f;
    }
};

// ---------------------------------------------------------------- helpers

inline string esc(const string& s) {
    string o;
    o.reserve(s.size());
    for (char c : s) {
        switch (c) {
            case '&': o += "&amp;";  break;
            case '<': o += "&lt;";   break;
            case '>': o += "&gt;";   break;
            case '"': o += "&quot;"; break;
            default:  o += c;
        }
    }
    return o;
}

template <class V>
inline string cellAt(const V& v, size_t j) {
    if (j >= v.size()) return "-";
    ostringstream o;
    o << v[j];
    return o.str();
}

inline string nowString() {
    time_t t = time(nullptr);
    tm tm{};
#ifdef _WIN32
    localtime_s(&tm, &t);
#else
    localtime_r(&t, &tm);
#endif
    ostringstream o;
    o << put_time(&tm, "%Y-%m-%d %H:%M:%S");
    return o.str();
}

// "F_2_3_P_1_0_1_1" -> "FIELD = 2^3, POLY_VEC = {1,0,1,1}"
// "F_2_1_P_0"       -> "FIELD = 2^1"       (poly 0: POLY_VEC part skipped)
// A name that does not follow the convention is returned unchanged.
inline string describeStem(const string& stem) {
    vector<string> t;
    istringstream in(stem);
    for (string x; getline(in, x, '_');) t.push_back(x);

    if (t.size() < 5 || t[0] != "F" || t[3] != "P") return stem;

    string coeffs;
    for (size_t i = 4; i < t.size(); ++i) coeffs += (i > 4 ? "," : "") + t[i];

    string d = "FIELD = " + t[1] + "^" + t[2];
    if (coeffs != "0") d += ", POLY_VEC = {" + coeffs + "}";
    return d;
}

// Same data as your cout block, as HTML tables (one table per Px, one row per EbN0).
template <class R>
inline string renderResult(const R& res) {
    ostringstream o;
    o << "<p>Code length n = " << res.n << ", dimension k = " << res.k
      << ", Px points = " << res.lenPerr << "</p>\n";

    for (size_t i = 0; i < static_cast<size_t>(res.lenPerr); ++i) {
        const auto& p = res.perr[i];
        o << "<h4>Px = " << p.px << "</h4>\n"
          << "<table>\n<tr><th>EbN0 (dB)</th><th>Sym errors</th>"
             "<th>Word errors</th><th>Word failures</th></tr>\n";
        for (size_t j = 0; j < res.EbN0_const.size(); ++j) {
            o << "<tr><td>" << res.EbN0_const[j] << "</td>"
              << "<td>" << cellAt(p.symErr,   j) << "</td>"
              << "<td>" << cellAt(p.wordErr,  j) << "</td>"
              << "<td>" << cellAt(p.wordFail, j) << "</td></tr>\n";
        }
        o << "</table>\n";
    }
    return o.str();
}

// ---------------------------------------------------------------- runSim

// Runs every case of a suite. A failing case is recorded and the suite continues.
inline SuiteResult runSim(const TestSuite& suite) {
    SuiteResult out;
    out.name = suite.name;
    if (suite.cases.empty()) {  // never a silent 0/0 pass
        CaseResult cr; cr.name = "(empty suite)"; cr.ok = false;
        cr.error = "suite has no cases";
        cout << "\033[31m[FAIL]\033[0m " << suite.name << " / (empty suite)" << endl;
        out.cases.push_back(std::move(cr));
        return out;
    }

    for (const TestCase& tc : suite.cases) {
        CaseResult cr;
        cr.name = tc.name;
        const auto t0 = chrono::steady_clock::now();

        try {
            SERConfigs cfg;
            cfg.sim = tc.sim;
            cfg.sim.isInfoOnly = false;   // forced: test files cannot forget it
            cfg.code = tc.code;
            cfg.dec = tc.dec;
            cfg.comps = tc.comps;

            SimRes<double> res = getSERData(cfg);

            cr.n = static_cast<long long>(res.n);
            cr.k = static_cast<long long>(res.k);
            cr.detailHtml = renderResult(res);
            cr.ok = true;
        } catch (const exception& e) {
            cr.error = e.what();
        } catch (...) {
            cr.error = "unknown exception";
        }
        cr.seconds = chrono::duration<double>(
                         chrono::steady_clock::now() - t0).count();
        cout << (cr.ok ? "\033[32m[SUCCESS]\033[0m " : "\033[31m[FAIL]\033[0m ") << suite.name << " / " << cr.name
                  << " (" << fixed << setprecision(3) << cr.seconds << " s)";
        if (!cr.ok) cout << "  -> " << cr.error;
        cout << endl;

        out.cases.push_back(std::move(cr));
    }
    return out;
}

// ---------------------------------------------------------------- HTML report

inline void writeReport(const vector<SuiteResult>& suites,
                        const string& author,
                        const string& srcStem,
                        const string& path) {
    size_t total = 0, failed = 0;
    for (const auto& s : suites) { total += s.cases.size(); failed += s.failed(); }

    ofstream f(path, ios::trunc);   // overwrite: only the latest report is kept
    if (!f) throw runtime_error("cannot write report: " + path);

    f << "<!DOCTYPE html>\n<html lang=\"en\">\n<head>\n<meta charset=\"utf-8\">\n"
      << "<title>Test report for " << esc(describeStem(srcStem)) << "</title>\n"
      << "<style>\n"
         "body{font-family:sans-serif;margin:2em;max-width:1000px}\n"
         "table{border-collapse:collapse;margin:.5em 0}\n"
         "th,td{border:1px solid #bbb;padding:3px 10px;text-align:right}\n"
         "th{background:#eee}\n"
         "td.l,th.l{text-align:left}\n"
         ".pass{color:#0a7a0a;font-weight:bold}\n"
         ".fail{color:#b00020;font-weight:bold}\n"
         "pre{background:#f6f6f6;padding:.5em}\n"
         "details{margin:.4em 0}\n"
         "</style>\n</head>\n<body>\n"
      << "<h1>Test report for " << esc(describeStem(srcStem)) << "</h1>\n"
      << "<table>\n"
      << "<tr><th class=\"l\">Test file</th><td class=\"l\">" << esc(srcStem) << ".cpp</td></tr>\n"
      << "<tr><th class=\"l\">Author</th><td class=\"l\">" << esc(author) << "</td></tr>\n"
      << "<tr><th class=\"l\">Generated</th><td class=\"l\">" << nowString() << "</td></tr>\n"
      << "<tr><th class=\"l\">Code version</th><td class=\"l\">" << CODE_VERSION << "</td></tr>\n"
      << "<tr><th class=\"l\">Result</th><td class=\"l\">"
      << "<span class=\"" << (failed ? "fail" : "pass") << "\">"
      << (total - failed) << " / " << total << " passed</span></td></tr>\n"
      << "</table>\n";

    size_t sid = 0;
    for (const auto& s : suites) {
        f << "<h2>" << esc(s.name) << "</h2>\n"
          << "<table>\n<tr><th class=\"l\">Case</th><th>Status</th><th>n</th>"
             "<th>k</th><th>Time (s)</th></tr>\n";
        size_t cid = 0;
        for (const auto& c : s.cases) {
            f << "<tr><td class=\"l\"><a href=\"#c" << sid << "_" << cid << "\">"
              << esc(c.name) << "</a></td><td class=\""
              << (c.ok ? "pass\">PASS" : "fail\">FAIL") << "</td><td>"
              << (c.ok ? to_string(c.n) : "-") << "</td><td>"
              << (c.ok ? to_string(c.k) : "-") << "</td><td>"
              << fixed << setprecision(3) << c.seconds << "</td></tr>\n";
            ++cid;
        }
        f << "</table>\n";

        cid = 0;
        for (const auto& c : s.cases) {
            f << "<details id=\"c" << sid << "_" << cid << "\"" << (c.ok ? "" : " open")
              << ">\n<summary>" << esc(c.name) << "</summary>\n";
            if (c.ok) f << c.detailHtml;
            else      f << "<pre>" << esc(c.error) << "</pre>\n";
            f << "</details>\n";
            ++cid;
        }
        ++sid;
    }
    f << "</body>\n</html>\n";
}

// ---------------------------------------------------------------- entry point

// Call from main():   return testrun::runAll(suites, argc, argv, __FILE__);
//   variable TEST_AUTHOR (set by run_tests.sh). If unset, "unknown" is used.
// Returns 0 if every case passed, 1 otherwise.
inline int runAll(const vector<TestSuite>& suites, const char* srcFile) {
    const char* envAuthor = getenv("TEST_AUTHOR");
    const string author  = envAuthor ? envAuthor : "unknown";
    const string srcStem = filesystem::path(srcFile).stem().string();

    vector<SuiteResult> results;
    size_t failed = 0;
    for (const auto& s : suites) {
        results.push_back(runSim(s));
        failed += results.back().failed();
    }

    filesystem::create_directories(REPORT_DIR);
    const string path =
        string(REPORT_DIR) + "/test-reports-for-" + srcStem + ".html";
    writeReport(results, author, srcStem, path);
    cout << "Report written to " << path << endl;

    return failed ? 1 : 0;
}

}  // namespace testrun

#endif /* TEST_RUNNER_H */
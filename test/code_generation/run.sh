#!/usr/bin/env bash
set -u
# TODO: node generate.mjs; for f in out/*.cpp; do timeout 60 g++ -std=c++20 -I"$CECCO_INCLUDE" "$f" -o "${f%.cpp}" && timeout 10 "${f%.cpp}"; echo "$? $f"; done

#!/bin/bash
URL="$CECCO_WEB_SERVER"

BODIES=(
  '{"fieldVal":2,"polyVec":"0","extFieldVal":2}'
  '{"fieldVal":3,"polyVec":"0","extFieldVal":3}'
  '{"fieldVal":2,"polyVec":"1_1_1","extFieldVal":4}'
  '{"fieldVal":5,"polyVec":"0","extFieldVal":5}'
  '{"fieldVal":7,"polyVec":"0","extFieldVal":7}'
  '{"fieldVal":2,"polyVec":"1_0_1_1","extFieldVal":8}'
  '{"fieldVal":3,"polyVec":"2_1_1","extFieldVal":9}'
  '{"fieldVal":2,"polyVec":"1_0_0_1_1","extFieldVal":16}'
  '{"fieldVal":11,"polyVec":"0","extFieldVal":11}'
  '{"fieldVal":2,"polyVec":"1_1_1","extFieldVal":4}'
  '{"fieldVal":2,"polyVec":"1_1_1","extFieldVal":4}'
  '{"fieldVal":2,"polyVec":"1_1_1","extFieldVal":4}'
)

i=0
for body in "${BODIES[@]}"; do
  i=$((i+1))
  curl -s -w "  [user $i: HTTP %{http_code}, %{time_total}s]\n" \
    -X POST "$URL/wasm" \
    -H "Content-Type: application/json" \
    -d "$body" &
done
wait

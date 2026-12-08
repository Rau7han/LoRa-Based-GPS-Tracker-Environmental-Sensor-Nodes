#!/usr/bin/env bash
set -euo pipefail
here="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
bin="$(mktemp)"
trap 'rm -f "$bin"' EXIT
c++ -std=c++11 -Wall -Wextra -Werror "$here/test_line_buffer.cpp" -o "$bin"
"$bin"
python3 "$here/check_pinmap.py"
echo 'Host tests PASS (not a physical board test)'

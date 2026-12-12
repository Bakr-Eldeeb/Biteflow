#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
if command -v cmake >/dev/null; then
  cmake -S backend -B build
  cmake --build build -j2
  ctest --test-dir build --output-on-failure
else
  mkdir -p build/vendor
  tar -xzf backend/vendor/crow.tar.gz -C build/vendor
  tar -xzf backend/vendor/asio.tar.gz -C build/vendor
  unzip -oq backend/vendor/sqlite.zip -d build/vendor
  sqlite=build/vendor/sqlite-amalgamation-3550000
  gcc -O2 -c "$sqlite/sqlite3.c" -o build/sqlite.o
  g++ -std=c++17 -O0 -pthread -DASIO_STANDALONE -DCROW_DISABLE_STATIC_DIR "-DBF_DB_DIR=\"$PWD/database\"" -I"$sqlite" -Ibuild/vendor/Crow-1.3.5/include -Ibuild/vendor/asio-asio-1-30-2/asio/include backend/main.cpp build/sqlite.o -lcrypto -ldl -lm -o build/biteflow
  g++ -std=c++17 -pthread backend/tests.cpp -o build/pattern_tests
  build/pattern_tests
fi

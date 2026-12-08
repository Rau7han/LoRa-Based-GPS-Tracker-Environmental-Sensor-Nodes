# Repository preparation checks

Checked on 2026-12-08 while preparing the standalone private repository.

- Local dashboard: all 12 Node.js tests passed.
- Customized frontend: production build passed after a clean `npm ci` dependency installation.
- Mesh protocol C++ host test: passed.
- Command identifier C++ host test: passed using the installed ArduinoJson headers. This was a native host check, not an MCU flash or 32-bit target test.
- Current frontend patch regenerated against recorded upstream revision `b168d6e40a5336f28dccfaa360d07309f4b8f85f`; includes current working-tree edits.
- Local runtime databases, administrator credentials, actual Wi-Fi settings, binaries, diagnostic logs, caches and dependencies excluded.
- Text checked for known local Wi-Fi credentials and common GitHub token/private-key patterns; none found in the prepared tree. This is not a comprehensive independent security audit.
- Large CAD, PDFs, native archives and PNG previews configured for Git LFS.
- Original working project and existing multi-project repository left unchanged.

Build warnings: frontend includes large JavaScript chunks; Vite reported a runtime `styles.css` reference. Dependency installation reported deprecated upstream packages. These were not upgraded as part of packaging the tested project.

No boards were flashed and no live RF, GPS, charging or battery tests were performed during repository preparation. Existing hardware and field-test limitations remain documented in the root README.

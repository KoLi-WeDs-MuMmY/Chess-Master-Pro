# Verification performed

- All JS files pass `node --check`.
- Engine smoke tests: 20 legal opening moves, FEN round-trips, 30 random playouts with make/undo.
- All 12 bundled puzzles validated: every SAN solution is legal and reaches the intended position.
- The 37-move sample review line validates end-to-end.
- Web app served locally over HTTP 200 at `/index.html`.
- Rust engine source is dependency-free (Cargo build/test configured in CI).
- Android wrapper includes Gradle wrapper, Kotlin sources, manifest, resources, WebView assets, JNI facade, and C wrapper.

<div align="center">

<img width="1200" height="475" alt="GHBanner" src="https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6" />

  <h1>Built with AI Studio</h2>

  <p>The fastest path from prompt to production with Gemini.</p>

  <a href="https://aistudio.google.com/apps">Start building</a>

</div>

---

# Chess Master

A polished chess training app that teaches tactics, openings, tricks, tips and endgames — built for club players aiming at **2000+ Elo**.

> **Stack:** Kotlin native shell + WebView UI (HTML/CSS/JS) + Rust engine (JNI/WASM) + optional Gemini API coaching. Distinct layouts for 9:16 portrait phones and 16:9 landscape screens.

## Highlights

- **Beautiful, animated UI** — forest/gold editorial design, ambient lighting, fluid screen transitions, piece animations, haptics and procedural WebAudio sound effects (no audio downloads).
- **Full chess engine** — legal moves, castling, en passant, promotion, SAN notation, check/checkmate/stalemate detection, alpha-beta search.
- **Practice**
  - Play vs AI (10 levels), local 2-player, or guided "Coach mode"
  - Clocks, undo, flip board, hints, resignation, evaluation bar, captured pieces
  - Tactics trainer with validated puzzles, themes, streaks and puzzle rating
  - Structured lessons for openings, tactics and endgames
- **AI Coach** — explain moves, suggest plans, study plans to 2000, openings, endgame checklists. Works offline; add a Gemini API key for deeper reasoning.
- **Game review** — accuracy ring, best/good/inaccurate/blunder counts, key moments, step-through board, written coach summary.
- **Gemini integration** — set your key in the app's Settings. Stored locally only. Falls back to the offline coach if no key or no network.
- **Rust engine** — faster native move generation/search compiled to WASM or used through JNI from Kotlin; JS engine is the fallback.
- **CI** — GitHub Actions build debug/release APKs, run engine smoke tests, Rust clippy/tests, and deploy a web preview.

## Project structure

```
chess-master/
├── web/                    # Standalone web app (also bundled into the APK)
│   ├── index.html
│   ├── css/styles.css      # design system + 9:16 / 16:9 responsive layouts
│   └── js/
│       ├── engine.js       # chess rules, move gen, SAN, evaluation, search
│       ├── ai.js           # difficulty scaling + coach (offline/Gemini)
│       ├── audio.js        # procedural sounds
│       ├── data.js         # lessons, tips, puzzles, review content
│       └── app.js          # UI controller
├── android/                # Kotlin Android shell (Gradle, WebView, JNI facade)
│   └── app/src/main/assets/web/  # copy of web/ bundled in the APK
├── rust-engine/            # Rust chess engine + C ABI for JNI/WASM
├── design/                 # design tokens & Stitch prompts
└── .github/workflows/      # Android CI, web tests, Pages preview
```

## Run locally (web)

No build step — open `web/index.html` in a browser, or serve it:

```bash
cd web
python3 -m http.server 8080
```

## Build the Android APK

CI does this automatically and uploads the APKs as artifacts. Locally with JDK 17 + Android SDK:

```bash
cd android
./gradlew assembleDebug
# APK: app/build/outputs/apk/debug/app-debug.apk
```

## Build the Rust engine

```bash
cd rust-engine
cargo build --release
cargo test
# WASM (optional): rustup target add wasm32-unknown-unknown && cargo build --release --target wasm32-unknown-unknown
```

## Google Stitch design direction

`design/stitch-prompt.md` contains ready-to-paste prompts for Google Stitch (Google Labs' AI UI generator) that reproduce this app's visual direction — deep forest + antique gold, editorial typography, tactile board, and distinct portrait/landscape layouts. The prompts let you regenerate or iterate on screens there while keeping the same tokens and structure.

## Notes

- Gemini calls go directly from the device to Google's API when a key is set. Google AI Studio injects `GEMINI_API_KEY` from its Secrets panel at build time (see `.env.example` in the Pro repo); otherwise use the in-app Settings screen. Never commit your real key.
- The Rust engine is optional by design. CI cross-compiles it for all four Android ABIs and links it into `libchessmaster_jni.so`; if that library is missing (for example in a plain local debug build), the WebView silently falls back to the pure-JS engine.

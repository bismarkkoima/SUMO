# SUMO

A heavyweight scientific calculator with a chunky dot-matrix screen. It runs in any browser, installs to the home screen and works offline.

- Textbook input: fractions, roots, powers, logs, integrals, derivatives, sums and products
- Exact answers (fractions, surds, multiples of pi), with S<=>D to switch to decimals
- SOLVE and CALC, nine memories, history and undo
- Modes: equations, function table, statistics and regression, Base-N
- 18 physical constants and 20 unit conversions

## Run

No build step. Serve the folder and open it:

    python3 -m http.server 8000

## Android

`android/` wraps the same files in an app that needs no internet permission. Open it in Android Studio, or with the Android SDK installed:

    cd android && ./gradlew assembleRelease

The APK lands in `android/app/build/outputs/apk/release/`. To sign it, create `android/keystore.properties` (never commit it):

    storeFile=/path/to/sumo-release.jks
    storePassword=...
    keyAlias=sumo
    keyPassword=...

## Files

- `engine.js`: the maths
- `screen.js`: the dot-matrix display and textbook layout
- `app.js`: keys, editing and modes
- `engine.test.js`: maths checks, run with `node engine.test.js`
- `fonts/`: Archivo, under the SIL Open Font License

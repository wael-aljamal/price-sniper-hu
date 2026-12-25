# Price Sniper HU — Android scaffold and PWA

## Current status

This is an **unbuilt Tauri 2 Android scaffold**, not a verified APK. It points to the adjacent `price-sniper-hu` web application; both folders must be kept as siblings. The PWA frontend is shared directly, so changes to that folder are picked up by a subsequent native build.

```text
parent/
  price-sniper-hu/             # frontend, data and icons
  price-sniper-hu-android/
    src-tauri/tauri.conf.json
```

The config paths `../../price-sniper-hu` and `../../price-sniper-hu/icon-512.png` resolve relative to `src-tauri/`. Copy both sibling folders together when moving the project.

The Rust project registers experimental GVH and UPC lookup commands, SQL migrations and an Android barcode-scanner plugin. **The web frontend does not yet call those native APIs, use the native scanner, or store data in SQLite.** It currently uses the browser camera library, browser network requests and `localStorage`. Integrating and testing native calls, permissions, scanner and SQLite is outstanding.

## PWA

On Android Chrome, an HTTPS-hosted copy can offer **Install app** or **Add to Home screen**. An actual device installation and camera scan have not been verified in this environment. After an initial successful online load and service-worker installation, the app shell, snapshot catalog and store data can reload offline. Live lookups, the camera-scanner and Leaflet libraries, map tiles, Photon search and external links require network access. The local web manifest includes 192px, 512px and maskable PNG icons.

## Native Android build — not yet verified

A build machine needs Rust, Cargo, the Tauri 2 CLI, Java/JDK with `JAVA_HOME`, Android Studio's SDK Platform, Platform-Tools, Build-Tools and Command-line Tools, an accepted SDK license, and an installed Android NDK. Set `ANDROID_HOME` to the Android SDK and `NDK_HOME` to the exact NDK version installed. See the [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/) for the current platform-specific steps. The following is a **Bash example** for Linux or macOS; Windows users should adapt environment-variable syntax to their shell.

```bash
cargo install tauri-cli --version '^2.0'
rustup target add aarch64-linux-android
export JAVA_HOME='/path/to/jdk'
export ANDROID_HOME='/path/to/Android/Sdk'
export NDK_HOME="$ANDROID_HOME/ndk/<installed-ndk-version>"
cd price-sniper-hu-android
cargo tauri android init
cargo tauri android build --apk --target aarch64
```

The generated Android project and APK path depend on the build configuration. This scaffold has not been built in the current environment because the Android SDK and NDK are unavailable. A release APK may need signing; validate the generated artifact, installation, network behavior, and camera permissions on a real device or emulator before release.

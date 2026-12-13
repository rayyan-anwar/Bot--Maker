# Cross-platform applications and visual themes

## Delivery architecture

BotForge keeps one authenticated API and one shared product model. Platform clients must never contain provider keys, admin secrets or independent authorization logic.

| Target | Client and delivery | Shared capabilities | Status in this change |
|---|---|---|---|
| Android | Responsive installable PWA now; Capacitor Android shell and signed AAB in the native milestone | Bots, chat, uploads, billing, theme preference | PWA theme system implemented; native project/build/device QA pending |
| iOS/iPadOS | Safari PWA now; Capacitor iOS shell, Xcode signing and App Store package in native milestone | Same API and account data | PWA theme system implemented; native project/build/device QA pending |
| Windows/macOS/Linux | Browser/PWA now; Tauri desktop shell and signed platform packages in native milestone | Same API, keyboard/mouse and responsive layout | PWA theme system implemented; native project/build/signing pending |
| Wear OS/watchOS | Companion app, not a miniature full dashboard | Notifications, glanceable task status, quick approve/open-on-phone actions | Product specification only; native app and hardware QA pending |
| Smart glasses | Paired-phone companion with explicit camera/voice handoff | User-initiated capture, transcription/response relay, glanceable response | Product specification only; no glasses integration or hardware claim |

## Shared theme system

The web/PWA client now has a persistent appearance selector in the bottom safe area. It is loaded by all main application pages and stores the preference locally. The System option follows the OS appearance preference.

Available presets:
- System
- Dark
- Light
- Midnight
- Ocean
- Forest
- Sunset
- Lavender
- Graphite
- Paper
- Rose

Themes use shared CSS custom properties for background, surfaces, text, borders, accent and danger states. Native clients should map these same semantic tokens to Android Material 3 color schemes, iOS semantic colors and Tauri/web CSS variables. Do not hard-code a separate palette per screen.

## Platform UX rules

### Android and iOS
- Touch targets should be at least 44–48 CSS px, with safe-area insets respected.
- Support portrait and landscape, dynamic text size, keyboard avoidance, screen readers and reduced motion.
- Keep auth, billing, user data and API responses out of offline caches.
- Native shells use OS secure storage for session material; never localStorage for native bearer credentials.
- Camera, microphone, notifications and file access are permission-gated and user-initiated.

### Desktop
- Preserve responsive web layouts and add keyboard shortcuts only where discoverable.
- Support mouse, keyboard, window resizing, high-DPI screens and OS theme preference.
- Sign and notarize installers where required. Updates must be signed.

### Smartwatch
- Show short task summaries, status and notification actions only.
- Open the paired phone for complex chat, account changes, uploads, billing or sensitive approvals.
- No continuous microphone or camera capture.

### Smart glasses
- Use a paired phone as the network/authentication relay unless a specific supported glasses SDK proves otherwise.
- Camera/microphone activation must be explicit, visible and stoppable.
- Display concise captions/cards; route long answers to the phone.
- No always-on capture, hidden recording or background surveillance.

## Native build gates

A PWA is not a native app. Each native target is complete only after:
1. Native project is checked in with pinned toolchain/dependency versions.
2. Debug and release builds succeed on the target OS.
3. Auth/session lifecycle, API compatibility and secure storage are tested.
4. Core user journeys and accessibility are tested on real devices.
5. Store/signing/privacy requirements are met.
6. Release artifact and test report are attached to the release evidence.

## Remaining external requirements

- Android: Android SDK, signing key controlled by the owner, Play Console account if publishing, physical-device test.
- iOS/watchOS: macOS + Xcode, Apple signing and developer account, physical iPhone/Apple Watch test.
- Desktop: target OS build runners; Windows signing certificate and macOS signing/notarization for public distribution.
- Smart glasses: exact device model, supported SDK and developer access; no generic implementation can honestly claim compatibility.
- All targets: deployed HTTPS API, test accounts and approved provider credentials for end-to-end AI tests.

No paid accounts, signing keys, devices, credentials or infrastructure are assumed or provisioned by this repository change.

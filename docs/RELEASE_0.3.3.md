# KYNEX 0.3.3 • iPhone and Android demo

> **Acesso atual:** [KYNEX 0.4 no navegador](https://kynex-04.snowypause64.chatgpt.site/). Consulte [PWA 0.4](PWA_0.4.md) para o fluxo atual, limites e validação. As instruções e resultados abaixo registram a versão anterior; não exigem Expo Go para testar a PWA.

Base 3390cae, SDK 58. The release adds phone-only Codespaces setup to the existing local Expo Go demonstration. Distribution and standalone iOS sign-in remain outside this change. See the [phone instructions archived at the 0.4 baseline](https://github.com/Rickk-mpeg/Kynex/blob/e6b86194e518350da8c91e080ae80387a5fd2816/README.md) and [previous data and feature report](MASTER_0.3.2.md).

## Changes

- The prior configuration listed only Android. The Expo project now targets both platforms, keeps the Android package, and declares an iPhone bundle ID. Native camera and photo messages are in Brazilian Portuguese. Microphone recording stays disabled. Expo Go uses its host application's permission prompts.
- The previous anonymous startup could not satisfy the [physical iOS account check](https://docs.expo.dev/troubleshooting/expo-go-sign-in-required/). The new launcher checks the CLI session and uses interactive Expo login when needed. The user must confirm that the account matches on the phone. Credentials are handled by Expo CLI. The launcher does not collect them.
- The Node helper selects a free Metro port and requests live Expo Go URLs over loopback. It prints the HTTPS Expo launcher pages for both platforms after discovering a tunnel. The pages use the SDK 58 CLI loading and redirect handlers. If a future CLI changes these routes, the ordinary Expo Go session and terminal output remain available.
- Android notification channels and channel IDs stay Android-only. The shared timer, local alerts and sound policy remain in place. The main scroll view uses automatic keyboard insets on iOS. The demo label comes from the package version.
- No dependency version, database schema, XP balance, stored plan or training rule changes. The previous database remains at version 6. No remote sync, public port setting, paid build, TestFlight deployment, social or GPS feature was added.

## Verification on Linux with Node 24

| Check | Result |
|---|---|
| npm test | 119 Node tests and 27 Android preset tests passed |
| npm run test:ios | 27 iOS preset tests passed across seven suites, using mocked native APIs |
| npm run typecheck and npm run lint | Passed after changing the test fixture loader for the configured parser |
| npm ls --all and offline Expo install --check | Passed locally. Offline compatibility checks have limited coverage |
| Expo export --platform all | One 6.1 MB Hermes bundle per platform |
| Prebuild without installation in an isolated copy | Both native projects generated. Inspected iOS camera and gallery permission strings, absent microphone permission and Android microphone removal |
| Local Metro with simulated HTTPS proxy | Both platform URLs, Expo Go buttons, 307 redirects and SDK 58 development manifests verified |
| Launcher with simulated CLI | Initial login and returning session both produced the expected links |
| Actual Codespaces tunnel with matching Expo credentials | Not executed. Requires a signed-in user |
| Physical iPhone and Android, native compilation and installation | Not executed |

**APPROVED WITH RESERVATIONS for demo testing only.** Before distribution, test both real phones, the same-device browser handoff, long forms and keyboard dismissal, camera, photo cropping, silent and locked-screen alerts, SQLite recovery and a non-demo native build. A successful JavaScript export does not validate those device behaviors.

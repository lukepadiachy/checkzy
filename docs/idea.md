# Checkzy: idea

> Check where your money goes.
> Drop in your bank statement and see where your money actually went, which
> debit orders and subscriptions are quietly draining you, and how this payday
> compares to the last one.

Designs (v1, 19 screens, clickable): https://claude.ai/artifact/Puqq3QEdhCRSu9jnSgFBQk

Status: **idea, for review.** Architecture and tech decisions come after this is agreed.
Date: 2026-12-14

---

## 1. The problem

- South African banking apps show transactions, but they give little real
  insight. Categories are generic, there's no view across all your banks, and
  nothing spots money you're leaking.
- Debit orders and subscriptions pile up: gym, streaming, insurance add-ons,
  "free trial" conversions, data bundles, and bank fees. People find them months
  later, if ever.
- Linking your bank login to third-party apps feels risky, and many people
  won't do it.
- Most South Africans are paid monthly, around the 25th. Budgeting should run
  **payday to payday**, not calendar month to calendar month.

## 2. Who it's for

1. **Me first:** a Capitec user who wants to understand their own spending. Build
   the thing I'd actually use.
2. Then: South Africans with one or more bank accounts (Capitec, FNB, Absa,
   Standard Bank, Nedbank, TymeBank, Discovery) who won't hand over bank
   logins.

## 3. Existing products (research, Dec 2026)

| Product | How it gets data | Notes |
|---|---|---|
| **22seven** (Old Mutual) | Links bank logins | Supports 120+ institutions. Requires handing over credentials. |
| **Vault22** | Links accounts | Similar model to 22seven |
| **mooola** | **Statement import, processed on device** | **Closest competitor.** Privacy-first, supports Capitec. Small and new, with 0 Capterra reviews. |
| **Moza**, **Money Tracker SA** | Mostly manual entry | Generic trackers |
| **Discovery Bank Financial Analyser** | Built into the bank | Discovery clients only |
| **Standard Bank Budget Manager** | Built into the bank | Standard Bank clients only |
| **Capitec app** | Built into the bank | Shows spending, but only within Capitec |

**Takeaway:** statement-import budgeting already exists (mooola), so "just
categorise my statement" is not enough on its own. Checkzy has to win on what
comes after the import (section 4).

## 4. What makes it different

1. **Subscription and debit-order hunter (the headline feature).** It detects
   recurring charges automatically, shows the monthly and yearly total, flags
   new ones, price increases, duplicates, and charges you may have forgotten
   (seen months ago and still running). Example: "You're paying R1,240/month
   across 9 debit orders. 2 increased this year."
2. **Payday-to-payday view.** Budget cycles start on *your* payday, with "days
   until payday" and a "safe to spend per day" figure.
3. **Built for South Africa.** It knows local merchants (Checkers, Woolies,
   Takealot, Uber Eats, Mr D, Vodacom/MTN airtime and data, Eskom/prepaid
   electricity, SASSA, SARS, medical aid, and bank fees). It breaks out bank
   fees on their own: "Capitec charged you R87 in fees this quarter".
4. **Several banks in one view.** Combine statements from different banks into
   one picture.
5. **Private by design.** Statements are processed on your own device. No bank
   login, and no server ever sees your transactions in the MVP.
6. **Plain-language insights.** A short monthly summary, for example "Takeaways
   are up 38% vs last payday cycle, mostly Uber Eats on weekends", plus the
   option to ask questions like "how much did I spend on petrol in October?"

## 5. MVP scope (version 1)

**In**
- Import a **Capitec personal PDF statement**. Personal Capitec accounts only
  give you a PDF; CSV/OFX export is for business accounts.
- Auto-categorise transactions using South African merchant rules plus on-device
  embedding matching (section 7). You can correct a category, and it remembers
  your corrections.
- Subscription and debit-order detection plus a recurring-charges list.
- A payday-cycle dashboard: income, spending by category, top merchants, and
  fees.
- Data stays on the device, with export and backup to a file.

**Out (later)**
- Other banks: FNB, Absa, Standard Bank, Nedbank, TymeBank, Discovery.
- AI monthly summaries and "ask your money" (v1.1, once categorising works).
- Budgets and goals, alerts and notifications.
- Encrypted sync across devices.
- Sharing a household budget with a partner.

## 6. Platform: Android app first, with the same code as a web app

**Decision: write it once as a React web app and ship it to Android with
Capacitor from day one.** Bitrise builds the Android app. The same code also
deploys as an installable web app (PWA) for laptops and, later, iPhone.

Why this and not a pure PWA:
- **We test on Android and build with Bitrise.** Bitrise is a CI service for
  mobile apps, so building a real Android app (AAB/APK) through it makes sense.
  Capacitor puts our web app inside a native Android shell.
- **On-device AI needs native access (see section 7).** Google's best on-device
  LLM runtime, LiteRT-LM, has a **stable Kotlin API on Android**. Its browser
  version is newer, and WebGPU inside Android WebViews is unreliable. Capacitor
  lets us call the native runtime from a small plugin.
- **A native shell fixes the PWA gaps.** "Share to Checkzy" straight from the
  Capitec app works, storage is durable with no browser eviction, and
  notifications are reliable.
- **No rewrite.** The UI, parser and rules are all web code and are shared by
  Android, the web and a future iPhone build.
  *Rejected:* a pure PWA. That was the earlier pick, but with Bitrise and native
  AI it would hold us back. *Rejected:* React Native or Kotlin-only. That's more
  native code to maintain, and there'd be no web or laptop version.

### Tooling (initial pick; full architecture comes later)

| Piece | Pick | Why | Rejected |
|---|---|---|---|
| UI | **React + TypeScript on Vite** (single-page app) | Everything runs on the device, so no server rendering is needed. Fast builds and the largest ecosystem. | Next.js: its server features go unused. SvelteKit: fine, but React has a bigger ecosystem. |
| Native shell | **Capacitor** (Android first, iOS later) | Wraps the web app and allows small native plugins for AI, sharing and files | Cordova: outdated. Tauri Mobile: less mature on Android. |
| Web / laptop build | **vite-plugin-pwa** (Workbox) | The same code as an installable, offline-capable web app | A hand-written service worker |
| Local database | **SQLite via the Capacitor SQLite plugin** on Android, **IndexedDB via Dexie.js** on the web, behind one repository interface | SQLite is durable and fast on the phone, and Dexie is the standard choice in the browser | localStorage |
| PDF reading | **pdf.js** (Mozilla), run on the device | Pulls text out of Capitec statements without uploading anything | Server-side parsing breaks the privacy promise |
| CI/CD | **Bitrise** → Google Play internal testing track (pipeline in section 9) | Signed Android builds on every merge, delivered straight to the test phones | Manual builds |
| Dev machine | **Mac mini (M4, 16 GB)**, all on the command line | The Android SDK tools, emulator, JDK and Node are already installed. No Android Studio needed (section 8). Also runs the local LLM for prompt work (section 7). | Android Studio as the daily driver: about 10 GB of IDE for things the CLI already does |

**For later, if we ship as a PWA on iPhone:** iOS doesn't allow sharing a file
into a PWA, data in Safari tabs can be wiped after about 7 days of inactivity,
and notifications only work once the app is installed to the home screen. A
Capacitor iOS build avoids all three, which is another reason to choose
Capacitor.

## 7. AI: on the device, small, and only where it helps

**Principle:** transactions never leave the phone. AI runs **on the device**,
and the app must stay fully useful **without** AI: rules first, AI second.

### What the AI does

| Feature | How | Why AI |
|---|---|---|
| **Categorising unknown merchants** | Rules and the South African merchant list handle most transactions. Anything left over (e.g. "POS PURCHASE KWIKSPAR GRAAF") goes to a small embedding model, which matches it to the closest known merchant or category. Only if confidence is still low does the LLM classify it, returning structured JSON. | Raw bank descriptions are messy. Rules alone plateau, and AI covers the long tail. |
| **Monthly summary** | The LLM gets *pre-computed numbers* (totals, changes, top merchants), not raw transactions, and writes 3 to 5 plain-language bullets | Turns the numbers into a story without the AI doing the maths, so it can't make the figures up |
| **"Ask your money"** | The LLM turns a question ("petrol in October?") into a *query over local data*. The app runs the query, and the LLM phrases the answer. | Natural-language search where the answer comes from real data, not the model's memory |
| **Subscription explanations** | The LLM writes a short note on why a charge looks recurring or new, from the detector's output | Builds trust in the headline feature |

### Runtime and model research (Dec 2026)

| Option | What it is | Fit for Checkzy |
|---|---|---|
| **LiteRT-LM** (Google, open source; successor to MediaPipe LLM Inference) | On-device LLM runtime for Android/iOS/web/desktop. **Kotlin Android API is stable.** Runs Gemma models with GPU acceleration. The JS/web API is newer. | **Pick for Android.** This is the "lite-rm" you meant. A small Capacitor plugin wraps the Kotlin API. |
| **WebLLM** | WebGPU-only engine in the browser with an OpenAI-style API | Good for the web/laptop build. Unreliable in Android WebViews. |
| **Transformers.js** | ONNX models in the browser (WebGPU with a WASM fallback). Good for **embeddings** and classification, not just chat. | **Pick for the embedding step on all platforms.** Small and runs anywhere. |
| **Chrome Prompt API (Gemini Nano)** | An LLM built into the browser, with nothing to download | A nice bonus on desktop Chrome. Android/WebView availability is unconfirmed, so we can't depend on it. |
| **MediaPipe LLM Inference** | Older Google API, **now maintenance-only** | Avoid. Google says to migrate to LiteRT-LM. |

**Models (start with this shortlist, then test on our own labelled transactions):**
- **Gemma 4 E2B** with LiteRT-LM is the **default LLM**: Google's recommended
  model for LiteRT-LM and strong among small models in 2026. The download is
  about 2.6 GB, so it's an **optional, Wi-Fi-only download**. Mobile data is
  expensive in South Africa.
- **Gemma 3 1B** is the **fallback for budget phones** (around 4 GB RAM), which
  are common among Capitec's customers.
- **EmbeddingGemma** (or a small sentence-embedding model via Transformers.js)
  does the merchant-matching step. It's tens to a few hundred MB and fast, and
  it does most of the AI work.
- *Also worth trying:* Phi-4-mini and Qwen3 1.7B. They rank well in general,
  but the licences and RAM needs must be checked.

**Rejected:** a cloud LLM API. It's easy, but it breaks the "your statements
never leave your phone" promise and adds POPIA work. It could be reconsidered
later as an opt-in that sends only aggregated, anonymised summaries.

### Using the Mac mini for AI development

- Run the same Gemma models locally on the Mac mini (via Ollama or LM Studio).
  Use them to **design prompts and build a test set**: a CSV of a few hundred of
  *my own* redacted transactions with correct categories.
- A small evaluation script scores each model and prompt for accuracy against
  that set *before* anything ships to the phone. Target: **at least 90%
  correct after rules + embeddings + LLM.**
- Bitrise runs the parser and rules tests on every build. LLM evaluations run
  locally on the Mac mini, since CI machines don't need multi-GB models.

### On-device AI on Android: how it ships in the app

- **Runtime:** LiteRT-LM's **Kotlin API** (stable on Android), wrapped in a
  small Capacitor plugin (`checkzy-ai`) with three calls: `embed(text)`,
  `classify(description, categories)` returning JSON, and
  `summarise(numbers)`. The React code never talks to the model directly.
- **Acceleration:** uses the phone's GPU when available and falls back to CPU.
  The plugin reports the device's capability so the app can choose Gemma 4 E2B,
  Gemma 3 1B, or embeddings only.
- **Delivering the models:** they are **not bundled** in the app, because Play
  limits the base app size and a 2.6 GB model would bloat every install. They
  are downloaded on demand from Settings, on Wi-Fi only, with a checksum check,
  and stored in the app's private storage. *To evaluate:* Google Play's on-device
  AI delivery ("AI packs") instead of our own download, if it suits a
  side-loaded and internal-testing workflow.
- **Embeddings first:** EmbeddingGemma also runs through LiteRT-LM, so a single
  runtime serves both the embedding and LLM steps on Android. The web/laptop
  build uses Transformers.js for embeddings and has the LLM features off by
  default.
- **Test on a real phone:** the Android emulator on a Mac has no realistic GPU
  path for LiteRT-LM, so AI speed and memory are measured on the physical
  Android test phone only.

## 8. Developer setup: command line only, no Android Studio

Android Studio is just a big IDE on top of tools this Mac mini **already has**.
Capacitor builds with Gradle, which the project brings itself through
`./gradlew`, and everything else is a CLI.

**Already installed (checked 2026-12-14, Mac mini M4, 16 GB):**

| Tool | Status |
|---|---|
| Android command-line tools (`sdkmanager`, `avdmanager`) via Homebrew, `ANDROID_HOME` set | ✅ |
| `platform-tools` (`adb`), `build-tools` 37.0.0, platforms `android-36` and `android-37` | ✅ |
| Emulator binary plus the `android-37` Google Play arm64 system image | ✅ (no virtual device created yet, and `emulator` isn't on PATH) |
| JDK: Zulu 17 (current `JAVA_HOME`) and OpenJDK 21 | ✅ Capacitor's current Android toolchain wants **JDK 21**, so switch `JAVA_HOME` for this project |
| Node 22 + npm | ✅ |
| Ollama / LM Studio, scrcpy, Maestro, Bitrise CLI | ❌ to install |

**One-time setup:**

```bash
# PATH for the emulator, and JDK 21 for this project
export PATH="$ANDROID_HOME/emulator:$PATH"
export JAVA_HOME="$(/usr/libexec/java_home -v 21 -F 2>/dev/null || echo /opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home)"

# Virtual phone (only for UI work; AI is tested on the real phone)
avdmanager create avd -n checkzy -d pixel_8 \
  -k "system-images;android-37.0;google_apis_playstore;arm64-v8a"

# Extras
brew install ollama scrcpy          # local LLM + mirror the real phone on the Mac screen
curl -fsSL "https://get.maestro.mobile.dev" | bash   # end-to-end UI tests (YAML flows)
```

**Daily loop, all from the terminal:**

```bash
npm run dev                                  # UI in the browser, fastest iteration
emulator -avd checkzy &                      # or plug in the Android phone
adb devices                                  # phone over USB, or `adb pair` for wireless
npx cap run android -l --external            # build, install and live-reload on the phone/emulator
scrcpy                                       # see and control the phone from the Mac
adb logcat | grep -i checkzy                 # native logs
# WebView debugging: chrome://inspect in desktop Chrome
maestro test e2e/                            # UI flows: import statement → dashboard
ollama run gemma3:1b                         # prompt work on the Mac (also test the Gemma 4 E2B equivalent)
```

When Android Studio is worth opening: only for occasional native debugging or
memory/GPU profiling of the AI plugin. It's optional, not part of the workflow.

## 9. CI/CD: Bitrise pipeline

Lives at `bitrise.yml` in the repo root once code exists.

- **`pr` workflow** runs on every pull request: install, lint, unit tests
  (parser, rules, subscription detector), web build, and a debug APK that test
  devices can install from the Bitrise build page.
- **`release` workflow** runs on every merge to `main`: tests, then a signed
  **AAB** to Google Play's **internal testing** track, which reaches the
  Android test phone through the Play Store.
- LLM evaluations stay on the Mac mini (section 7). CI never downloads multi-GB
  models.

```yaml
format_version: "13"
default_step_lib_source: https://github.com/bitrise-io/bitrise-steplib.git
project_type: other   # web app wrapped with Capacitor

app:
  envs:
    - PROJECT_LOCATION: android
    - MODULE: app
    - NODE_VERSION: "22"

meta:
  bitrise.io:
    stack: ubuntu-noble-24.04-bitrise-2025-android   # confirm the current Android stack ID in Bitrise
    machine_type_id: standard

trigger_map:
  - pull_request_source_branch: "*"
    workflow: pr
  - push_branch: main
    workflow: release

step_bundles:
  setup:
    steps:
      - git-clone@8: {}
      - set-java-version@1:
          inputs:
            - set_java_version: "21"
      - script@1:
          title: Use Node 22
          inputs:
            - content: |-
                set -euxo pipefail
                # Bitrise stacks ship asdf; pin the Node version from .nvmrc / NODE_VERSION
                asdf install nodejs "$NODE_VERSION" || true
                asdf global nodejs "$NODE_VERSION" || true
                node -v
      - restore-npm-cache@2: {}
      - npm@1:
          inputs:
            - command: ci
      - save-npm-cache@1: {}
  web-checks:
    steps:
      - script@1:
          title: Lint, unit tests, web build, Capacitor sync
          inputs:
            - content: |-
                set -euxo pipefail
                npm run lint
                npm run test -- --run          # parser, rules, subscription detector (Vitest)
                npm run build                  # Vite → dist/
                npx cap sync android           # copy web build + plugins into android/
      - install-missing-android-tools@3:
          inputs:
            - gradlew_path: $PROJECT_LOCATION/gradlew
      - android-unit-test@1:
          inputs:
            - project_location: $PROJECT_LOCATION
            - module: $MODULE

workflows:
  pr:
    steps:
      - bundle::setup: {}
      - bundle::web-checks: {}
      - android-build@1:
          inputs:
            - project_location: $PROJECT_LOCATION
            - module: $MODULE
            - variant: debug
            - build_type: apk
      - deploy-to-bitrise-io@2: {}      # installable debug APK on the build page

  release:
    steps:
      - bundle::setup: {}
      - bundle::web-checks: {}
      - change-android-versioncode-and-versionname@1:
          inputs:
            - build_gradle_path: $PROJECT_LOCATION/$MODULE/build.gradle
            - new_version_code: $BITRISE_BUILD_NUMBER
      - android-build@1:
          inputs:
            - project_location: $PROJECT_LOCATION
            - module: $MODULE
            - variant: release
            - build_type: aab
      - sign-apk@1: {}                  # keystore uploaded under Bitrise → Code signing
      - google-play-deploy@3:
          inputs:
            - service_account_json_key_path: $BITRISEIO_GOOGLE_PLAY_SERVICE_ACCOUNT_URL
            - package_name: za.co.checkzy.app
            - track: internal
            - status: completed
      - deploy-to-bitrise-io@2: {}
```

Secrets live in Bitrise (never in the repo): the upload keystore and its
passwords (Code signing tab) and the Google Play service-account JSON (a file
env var). Before the first run, confirm the stack ID and step versions in the
Bitrise workflow editor; Bitrise updates both regularly.

## 10. Privacy and legal

- **POPIA:** bank statements are personal information. Keeping processing on
  the device in the MVP avoids storing anyone's financial data on our servers.
- No bank credentials, ever, in the MVP.
- AI runs on the device (section 7). If a cloud option is ever added, it's opt-in
  and sends only aggregated or anonymised summaries, never raw statements.
- This is not financial advice. Add a disclaimer and avoid anything that looks
  like regulated advice (FSCA).

## 11. Risks

- **Statement formats change.** Bank PDF layouts change without warning, so the
  parser needs good tests built on real (redacted) statements.
- **Competition.** mooola already offers statement import on the device, and
  the banks keep improving their built-in tools. Mitigation: lead with the
  subscription hunter and payday view, which are the features people share.
- **Manual import is friction.** Users have to remember to import each month.
  Later options are a monthly reminder or making the import as quick as
  possible.
- **Categorisation accuracy.** Bad categories kill trust fast, so make
  corrections easy and learn from them.
- **On-device AI is heavy on cheap phones.** It needs RAM, a multi-GB download
  and battery. Mitigation: the app works fully without the LLM, the model
  download is optional and Wi-Fi only, there's a Gemma 3 1B fallback, and the
  light embedding model does most of the work.

## 12. How we'll know it works

- I use it on my own Capitec statements for 2 payday cycles and find at least
  one forgotten charge, or one real surprise in my spending.
- At least 90% of transactions are auto-categorised correctly after the merchant
  rules plus my corrections.
- 5 to 10 friends or family try it and come back for the next payday.

## 13. Name

| Name | .com | .co.za | App conflicts found | Verdict |
|---|---|---|---|---|
| **Checkzy** (chosen) | **taken** | **available** (also checkzy.io) | No app with this name. *Checksy* is a shared-lists app (iOS), which is similar-sounding but in a different category. | **Chosen.** Register checkzy.co.za now, since the market is South Africa. Find out what's on checkzy.com, as it may be parked and for sale. |
| Randbook | available | available | None found | Neutral backup |
| Savyy | **taken** | available | Many "Savvy"/"Savy"/"Sav" finance apps (Australia, UAE, Colombia, Lithuania) | Avoid: confusing and a trademark risk |
| Leaklens / Debitlens | taken | available | Not checked | Fallback only |
| Randsense, Randwise, Tjommie, Zaka, Tjekit | taken | taken | n/a | Not available |

Before committing: check a trademark search at CIPC (South Africa's company and
trademark register), check app store names, and check social handles.
`.app` availability couldn't be checked from the terminal.

## 14. Decisions

1. **Name: Checkzy.** It's your choice and it's short. "Check" fits the product:
   check your statement, check your debit orders. checkzy.co.za and checkzy.io
   are free, and there's no app with this exact name. Launch on **checkzy.co.za**.
   The .com is taken, which doesn't matter much for a South African product.
   Before launch, run a CIPC trademark search and check App Store names, because
   "Checksy" (a lists app) sounds similar.
   *Rejected:* Savyy. It's crowded with "Savvy" finance apps. Randbook is the
   neutral backup.
2. **Audience: me first, built to public quality.** I'm the first user, on real
   Capitec statements, but on-device privacy and clean UX are built in from day
   one. Opening it to friends and family then needs no rewrite.
   *Rejected:* public launch first. There would be too many banks to support
   before the core value is proven.
3. **Model: a free core with a paid tier later.** Import, categorising and the
   subscription hunter stay free, because they're what gets people in. Later,
   AI insights, multi-bank merging and encrypted sync could be paid. Those
   features cost money to run and are worth paying for.
   *Rejected:* fully open source with no revenue path. It's fine for a portfolio
   project but caps it as a product.
4. **Headline feature: the subscription and debit-order hunter.** It gives a
   concrete "you found R X a month" moment on the first import. That's what
   people screenshot and share, and mooola doesn't lead with it. The payday-cycle
   budget is the reason to come back each month, so it's the second feature.
   *Rejected:* leading with the budget. Budgets need weeks of use before they
   pay off, so they're a weak first impression.

## 15. Sources (research, Dec 2026)

- On-device AI: [LiteRT-LM overview](https://developers.google.com/edge/litert-lm/overview) ·
  [Blazing fast on-device GenAI with LiteRT-LM](https://developers.googleblog.com/en/blazing-fast-on-device-genai-with-litert-lm/) ·
  [MediaPipe LLM Inference (maintenance-only)](https://developers.google.com/edge/mediapipe/solutions/genai/llm_inference/web_js) ·
  [LLMs in the browser: WebLLM / Transformers.js / Prompt API](https://pinggy.io/blog/run_llm_in_browser_webgpu/) ·
  [Best small language models 2026](https://resources.rework.com/tools/ai-data-infra/best-small-language-models-2026) ·
  [Best on-device mobile models 2026](https://www.ertas.ai/blog/best-models-on-device-mobile-ai-2026)
- PWA / iOS: [firt.dev iOS PWA compatibility](https://firt.dev/notes/pwa-ios/) ·
  [MagicBell: PWA iOS limitations](https://www.magicbell.com/blog/pwa-ios-limitations-safari-support-complete-guide) ·
  [PWA in 2026: what works on iOS](https://hashnode.com/posts/pwa-in-2026-what-actually-works-on-ios-and-when-to-build-one/69e2511f68ec71a923d9d71d)
- Competitors: [mooola](https://play.google.com/store/apps/details?id=com.mooola) ·
  [22seven](https://apple.co/2YcCbXG) ·
  [Capitec: track your spending](https://www.capitecbank.co.za/help-centre/how-to/how-to-track-your-spending/)
- Capitec statements: [Accounter: Capitec statement to CSV](https://accounter.co.za/tools/bank-statement-to-csv/capitec)


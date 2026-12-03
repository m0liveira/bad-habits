<a id="readme-top"></a>

<!-- PROJECT SHIELDS -->
[![CI][ci-shield]][ci-url]
[![Release][release-shield]][release-url]
[![Issues][issues-shield]][issues-url]
[![MIT License][license-shield]][license-url]

<!-- PROJECT LOGO -->
<br />
<div align="center">
  <a href="https://github.com/m0liveira/bad-habits">
    <img src="design-system/bad-habits/logo/logo.svg" alt="Bad Habits logo" width="96" height="96">
  </a>

  <h3 align="center">Bad Habits</h3>

  <p align="center">
    Big goals, one small step at a time. A calm, fully offline habit app for Android.
    <br />
    <a href="docs/superpowers/specs/2026-11-26-bad-habits-design.md"><strong>Read the design »</strong></a>
    <br />
    <br />
    <a href="https://github.com/m0liveira/bad-habits/releases/latest/download/bad-habits.apk">Download the APK</a>
    &middot;
    <a href="https://m0liveira.github.io/bad-habits/">Website</a>
    &middot;
    <a href="https://github.com/m0liveira/bad-habits/issues/new?labels=bug">Report Bug</a>
    &middot;
    <a href="https://github.com/m0liveira/bad-habits/issues/new?labels=enhancement">Request Feature</a>
  </p>
</div>

<!-- TABLE OF CONTENTS -->
<details>
  <summary>Table of Contents</summary>
  <ol>
    <li>
      <a href="#about-the-project">About The Project</a>
      <ul>
        <li><a href="#built-with">Built With</a></li>
      </ul>
    </li>
    <li>
      <a href="#getting-started">Getting Started</a>
      <ul>
        <li><a href="#install-the-app">Install the app</a></li>
        <li><a href="#prerequisites">Prerequisites</a></li>
        <li><a href="#development-setup">Development setup</a></li>
      </ul>
    </li>
    <li><a href="#usage">Usage</a></li>
    <li><a href="#architecture">Architecture</a></li>
    <li><a href="#repository-layout">Repository layout</a></li>
    <li><a href="#builds-and-releases">Builds and releases</a></li>
    <li><a href="#roadmap">Roadmap</a></li>
    <li><a href="#contributing">Contributing</a></li>
    <li><a href="#license">License</a></li>
    <li><a href="#contact">Contact</a></li>
    <li><a href="#acknowledgments">Acknowledgments</a></li>
  </ol>
</details>

<!-- ABOUT THE PROJECT -->
## About The Project

<p align="center">
  <img src="bad-habits-web/public/screens/today-light.webp" alt="Today: every habit in one calm list" width="200">
  &nbsp;
  <img src="bad-habits-web/public/screens/detail.webp" alt="A habit's page with its why and staircase" width="200">
  &nbsp;
  <img src="bad-habits-web/public/screens/finish.webp" alt="The finish: you climbed every step" width="200">
  &nbsp;
  <img src="bad-habits-web/public/screens/recap-1.webp" alt="The year in review" width="200">
</p>

Bad Habits helps you reach a goal **gradually**, using the methods from James Clear's *Atomic Habits*: start small, track visibly, never miss twice, make it obvious, make it satisfying, and keep your personal "why" in front of you when you are most likely to give up.

* **Three kinds of habit:** build up (raise a goal level by level), cut down (lower a limit step by step) and fixed target.
* **Forgiving by design:** one missed day is just a day. Build-up and cut-down habits move through gradual levels, and you choose when to level up.
* **Your why, in view:** every habit keeps the reason you started on its page.
* **Yours, offline:** no account and no network. Your data stays on your phone, and backups are files you own.
* **Moments that matter:** a staircase of your levels, a Finish screen when you reach the top, and a year in review.

It is the author's daily tool and a portfolio piece: a tested domain core, a typed data layer with migrations, a token-driven design system and CI.

<p align="right">(<a href="#readme-top">back to top</a>)</p>

### Built With

* [![Expo][Expo-shield]][Expo-url] Expo SDK 58 and React Native
* [![TypeScript][TypeScript-shield]][TypeScript-url] TypeScript, strict
* [![SQLite][SQLite-shield]][SQLite-url] SQLite through expo-sqlite and Drizzle ORM
* Zustand for state, Expo Router for navigation, Reanimated for motion
* [![Jest][Jest-shield]][Jest-url] Jest and React Native Testing Library (2,600+ tests)
* The website: [![Vite][Vite-shield]][Vite-url] Vite, TypeScript and GSAP ScrollTrigger

<p align="right">(<a href="#readme-top">back to top</a>)</p>

<!-- GETTING STARTED -->
## Getting Started

### Install the app

Android only for now.

1. Download [`bad-habits.apk`](https://github.com/m0liveira/bad-habits/releases/latest/download/bad-habits.apk) from the latest release on your phone.
2. Open it. If Android asks, allow installs from your browser or files app (you can switch that off again afterwards).
3. Tap Install, then open Bad Habits and add your first habit.

### Prerequisites

* Node.js 22 and npm
* For device builds: an [Expo](https://expo.dev) account and the EAS CLI (`npx eas-cli`)
* Python 3, only for the design token contrast check

### Development setup

1. Clone the repo
   ```sh
   git clone https://github.com/m0liveira/bad-habits.git
   ```
2. Install the app's packages (all app commands run in `bad-habits/`)
   ```sh
   cd bad-habits
   npm install
   ```
3. Start the dev server and open it in Expo Go or a development build
   ```sh
   npm start
   ```

<p align="right">(<a href="#readme-top">back to top</a>)</p>

<!-- USAGE EXAMPLES -->
## Usage

From `bad-habits/`:

```sh
npm start                      # Expo dev server (Expo Go or a dev client)
npm test                       # jest
npx jest path/to/file.test.ts -t "name of test"   # one file / one test
npm run typecheck              # tsc --noEmit
npm run lint                   # eslint
npm run format:check           # prettier (npm run format to fix)
npm run db:generate            # drizzle-kit: create a migration after a schema change
```

From the repo root: `python design-system/bad-habits/contrast.py` (WCAG contrast check of the design tokens).

The website lives in `bad-habits-web/` (see [its README](bad-habits-web/README.md)): `npm run dev`, `npm test` and `npm run build` there. It will be at https://m0liveira.github.io/bad-habits/ once GitHub Pages is enabled; `.github/workflows/pages.yml` deploys it.

<p align="right">(<a href="#readme-top">back to top</a>)</p>

<!-- ARCHITECTURE -->
## Architecture

All habit state is recomputed from history.

* The pure TypeScript **domain engine** (`src/domain`: periods, ladders, judging, progression, streaks, `evaluate()`) turns a habit's revisions and logs into a `HabitState`.
* The **data** layer (`src/data`, SQLite via expo-sqlite and Drizzle) stores only habits, revisions, reminders, logs, decisions and settings, behind a `Repository`.
* The **state** layer (`src/state`, Zustand) loads bundles, writes through the repository and exposes memoized `evaluate()` results.
* **Features** (`src/features`) and the thin Expo Router files in `bad-habits/app/` render them with the design tokens (`src/theme`, `src/ui`) and strings from `src/i18n`.
* Reminders and notification actions live in `src/notifications`; backups in `src/backup`.

<p align="right">(<a href="#readme-top">back to top</a>)</p>

## Repository layout

```
bad-habits/        the Expo app (package.json, app/, src/, test/, configs); run npm commands here
bad-habits-web/    the landing page (Vite, own package.json); run its npm commands there
design-system/     design tokens, MASTER.md, contrast.py, logo/
docs/              spec, plan, device verification checklists
.github/workflows/ CI and the Pages deploy (pages.yml)
```

<p align="right">(<a href="#readme-top">back to top</a>)</p>

## Builds and releases

Profiles are in `bad-habits/eas.json`. From `bad-habits/`:

```sh
npx eas-cli login
npx eas-cli build --profile development --platform android   # dev client, then: npx expo start --dev-client
npx eas-cli build --profile preview --platform android       # installable APK
```

iOS runs in Expo Go (`npm start`, scan the QR code). The `production` profile is a placeholder for a later store phase. The application id is `dev.badhabits.app` (`android.package` and `ios.bundleIdentifier` in `app.json`).

**Release step:** bump `version` and `versionCode` in `app.json`, build the preview APK, and attach it to the GitHub release named exactly `bad-habits.apk`. The website's Download button links to `releases/latest/download/bad-habits.apk`.

<p align="right">(<a href="#readme-top">back to top</a>)</p>

<!-- ROADMAP -->
## Roadmap

- [x] Gradual engine: build up, cut down and fixed habits with forgiving miss rules
- [x] Reminders with Done actions from the notification
- [x] Backups, restore and Delete all
- [x] Share a habit by link or QR code
- [x] Year in review
- [x] Logo, splash and onboarding
- [x] First release (v1.0.0, Android APK)
- [x] Landing page
- [ ] App store release
- [ ] iOS build

See the [open issues](https://github.com/m0liveira/bad-habits/issues) for proposed features and known issues.

<p align="right">(<a href="#readme-top">back to top</a>)</p>

<!-- CONTRIBUTING -->
## Contributing

Bad Habits is a personal project, but suggestions are welcome. Open an issue with the tag "enhancement", or:

1. Fork the Project
2. Create your Feature Branch (`git checkout -b feat/amazing-feature`)
3. Run the checks in `bad-habits/` (`npm run typecheck && npm run lint && npm run format:check && npm test`)
4. Commit your Changes and push the branch
5. Open a Pull Request

Device checks that need a phone live in [docs/verification](docs/verification/README.md).

<p align="right">(<a href="#readme-top">back to top</a>)</p>

<!-- LICENSE -->
## License

Distributed under the MIT License. See [`LICENSE`](LICENSE) for more information.

<p align="right">(<a href="#readme-top">back to top</a>)</p>

<!-- CONTACT -->
## Contact

Mateus Oliveira - [@m0liveira](https://github.com/m0liveira)

Project Link: [https://github.com/m0liveira/bad-habits](https://github.com/m0liveira/bad-habits)

<p align="right">(<a href="#readme-top">back to top</a>)</p>

<!-- ACKNOWLEDGMENTS -->
## Acknowledgments

* James Clear, [*Atomic Habits*](https://jamesclear.com/atomic-habits), for the ideas the app is built on
* [Lucide](https://lucide.dev) for the icons
* [Lora](https://fonts.google.com/specimen/Lora) by Cyreal for the serif type
* [Best-README-Template](https://github.com/othneildrew/Best-README-Template) for this README's layout
* [Img Shields](https://shields.io) for the badges

Docs: [Design spec](docs/superpowers/specs/2026-11-26-bad-habits-design.md) · [Phase 1 plan](docs/superpowers/plans/2026-11-26-bad-habits-phase-1.md) · [Design system](design-system/bad-habits/MASTER.md) · [Verification checklists](docs/verification/README.md)

<p align="right">(<a href="#readme-top">back to top</a>)</p>

<!-- MARKDOWN LINKS & IMAGES -->
[ci-shield]: https://img.shields.io/github/actions/workflow/status/m0liveira/bad-habits/ci.yml?branch=main&style=for-the-badge&label=CI
[ci-url]: https://github.com/m0liveira/bad-habits/actions/workflows/ci.yml
[release-shield]: https://img.shields.io/github/v/release/m0liveira/bad-habits?style=for-the-badge
[release-url]: https://github.com/m0liveira/bad-habits/releases/latest
[issues-shield]: https://img.shields.io/github/issues/m0liveira/bad-habits.svg?style=for-the-badge
[issues-url]: https://github.com/m0liveira/bad-habits/issues
[license-shield]: https://img.shields.io/github/license/m0liveira/bad-habits.svg?style=for-the-badge
[license-url]: https://github.com/m0liveira/bad-habits/blob/main/LICENSE
[Expo-shield]: https://img.shields.io/badge/Expo-000020?style=for-the-badge&logo=expo&logoColor=white
[Expo-url]: https://expo.dev
[TypeScript-shield]: https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white
[TypeScript-url]: https://www.typescriptlang.org
[SQLite-shield]: https://img.shields.io/badge/SQLite-003B57?style=for-the-badge&logo=sqlite&logoColor=white
[SQLite-url]: https://www.sqlite.org
[Jest-shield]: https://img.shields.io/badge/Jest-C21325?style=for-the-badge&logo=jest&logoColor=white
[Jest-url]: https://jestjs.io
[Vite-shield]: https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white
[Vite-url]: https://vite.dev

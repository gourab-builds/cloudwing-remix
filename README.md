<div align="center">

<img src="cloudwing-mark.svg" alt="Cloudwing mark" width="92">

# Cloudwing · Hummingbird

**A first-person flight through a living cloud forest.**

[![Live demo](https://img.shields.io/badge/LIVE-Play%20Cloudwing-78b58c?style=for-the-badge)](https://cloudwing-remix-gourab.pages.dev/)
[![Source](https://img.shields.io/badge/GitHub-Source-183c31?style=for-the-badge&logo=github)](https://github.com/gourab-builds/cloudwing-remix)
[![Three.js](https://img.shields.io/badge/Three.js-0.188.0-1d3a30?style=for-the-badge&logo=three.js)](https://threejs.org/)
[![WebGL2](https://img.shields.io/badge/WebGL2%20%2B%20GLSL-Real--time%203D-9c9b4f?style=for-the-badge)](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API)
[![JavaScript](https://img.shields.io/badge/JavaScript-ES%20modules-efcf79?style=for-the-badge&logo=javascript)](https://developer.mozilla.org/en-US/docs/Web/JavaScript)
[![Python](https://img.shields.io/badge/Python-3%20local%20server-3776ab?style=for-the-badge&logo=python)](https://www.python.org/)
[![Cloudflare Pages](https://img.shields.io/badge/Cloudflare-Pages-f38020?style=for-the-badge&logo=cloudflare)](https://cloudwing-remix-gourab.pages.dev/)

**[Play Cloudwing live ↗](https://cloudwing-remix-gourab.pages.dev/)** · **[Original Hummingbird](https://claude.ai/artifact/KwWsnr8HjPZeU6MxgUhBpc)** · [Source repository](https://github.com/gourab-builds/cloudwing-remix) · [Quick start](#local-setup)

</div>

![Cloudwing interface and original Hummingbird title screen](local-docs/cloudwing-menu.png)

Cloudwing · Hummingbird is a creator-authorized remix of Zak Krevitt's original **Hummingbird** browser game. It retains the original worlds, artwork, rendering, sound and flight physics, with a dark green and gold Cloudwing interface and an optional faster mouse/trackpad look setting. The experience is free to play and runs in a modern WebGL2 browser.

## Experience

- Fly through four distinct times of day: morning pollination, noon frogs, sunset race, and night fireflies.
- Look and aim in first person; zip between flowers, drink nectar, race and explore.
- Discover feather rewards, collect progress locally, and adjust camera and sound preferences.
- Use mouse and trackpad, keyboard, or touch controls.
- Switch **Quick look** off to restore the original input response, or enable **Calm camera** for a gentler view.
- No account or application installation is required to play the hosted version. The local version also runs offline after download.

## Screenshots

![Real first-person cloud-forest gameplay captured in the browser](local-docs/cloudwing-flight.png)

*Above: actual first-person gameplay captured on the live site after the title screen fully disappeared.*

## Controls

| Action | Desktop / keyboard | Touch |
| --- | --- | --- |
| Look and aim | Mouse / trackpad or arrow keys | Drag |
| Zip / interact | Click or Space | Tap |
| Drink | Hold click or Space | Hold |
| Drift | W / A / S / D, R / F | On-screen interaction |
| Pause / resume | P or on-screen controls | Pause button |
| Camera preference | Calm camera / Quick look in menu or pause screen | Same controls |

Quick look increases direct mouse-look sensitivity by 15% and edge-look speed by 12%, with quicker smoothing. Keyboard, touch, targeting and flight speed are unchanged. Switch it off if you prefer the original behavior.

## Live demo

[Play Cloudwing · Hummingbird for free](https://cloudwing-remix-gourab.pages.dev/) on Cloudflare Pages.

## Local setup

| Requirement | Details |
| --- | --- |
| Browser | Current Chrome, Edge, Firefox or Safari with WebGL2 |
| Python | Python 3, for the simple local web server |
| Network | Needed to clone/download initially; local game assets are included |
| Build tools | None required — no npm install, transpiler or backend |

### 1. Get a copy

[Download the ZIP](https://github.com/gourab-builds/cloudwing-remix/archive/refs/heads/main.zip) and extract it, or clone:

```sh
git clone https://github.com/gourab-builds/cloudwing-remix.git
cd cloudwing-remix
```

### 2. Run the local server

| Platform | Command |
| --- | --- |
| macOS | Double-click `START-MAC.command` or run `python3 -m http.server 8850 --bind 127.0.0.1` |
| Windows | `py -3 -m http.server 8850 --bind 127.0.0.1` |
| Linux | `python3 -m http.server 8850 --bind 127.0.0.1` |

Run the command inside the extracted project folder. Open [http://127.0.0.1:8850/](http://127.0.0.1:8850/) in your browser, and keep the terminal running. Press Ctrl+C to stop the server. Do not open `index.html` as a file URL.

See [Local setup and troubleshooting](LOCAL-SETUP.md).

## How it works

| Technology / files | Purpose |
| --- | --- |
| Three.js 0.188.0 / WebGL2 / GLSL | Original real-time scene and GPU renderer |
| `src/` | Original game modules; input preference adjustments in `input.js` and `main.js` |
| `assets/` | Original models, textures, world data and effects |
| `index.html` / `style.css` | Game entry and underlying UI |
| `cloudwing-skin.css` / `cloudwing-mark.svg` | Customized Cloudwing visual presentation |
| `START-MAC.command` / `LOCAL-SETUP.md` | Local and offline launch instructions |
| `LICENSES.txt` | Original third-party license notices and attribution |

The original game assets are preserved. The Cloudwing remix is a presentation and input-preference modification, not a claim to authorship of the original engine or artwork. Performance depends on the browser and graphics hardware.

## Release verification

The local release passed Chrome and WebKit loading, flight, and pause smoke tests; WebKit also passed the mobile menu check and live flight/pause checks. All 270 publicly served runtime files were compared byte-for-byte against the local deployment bundle, and the configured response headers were confirmed. The two screenshots above are distinct, actual menu and in-flight captures.

## Credits & permissions

- **Original Hummingbird game, worlds, engine and assets:** [Zak Krevitt](https://x.com/zak_krevitt) — [play the original artifact](https://claude.ai/artifact/KwWsnr8HjPZeU6MxgUhBpc). Written permission to publish this modified source and a free public demo was granted on 26 December 2026; original authorship and relevant license notices are preserved.
- **Original inspiration and foundational squirrel project:** [Daniel Zambrini](https://x.com/DanielZambrini) — [Squirrel View (MIT)](https://github.com/Zambrini/squirrel-view-opus-5-6). Thank you for sharing the work that inspired Hummingbird.
- **Cloudwing interface customization, optional Quick look and release packaging:** [Gourab Dandapat](https://github.com/gourab-builds).

See [LICENSES.txt](LICENSES.txt) for the original component notices. The permission for this modified public release does not replace those licenses or establish a new blanket open-source license for the original game. Please respect the original creators' rights and attribution.

<div align="center">

Made to explore. Take a moment to notice the world.

[More projects by Gourab](https://github.com/gourab-builds) · [X](https://x.com/GourabAlive)

</div>

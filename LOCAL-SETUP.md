# Cloudwing · Hummingbird — Local setup

The authorized Cloudwing remix includes its game engine, artwork, world data and resources. After downloading, it runs locally without a network connection. It preserves the original Hummingbird gameplay and offers the optional Quick look mouse/trackpad preference.

**Play online:** [https://cloudwing-remix-gourab.pages.dev/](https://cloudwing-remix-gourab.pages.dev/).

## Download

Clone `https://github.com/gourab-builds/cloudwing-remix.git` or select **Code → Download ZIP** on GitHub. Extract the ZIP; no package install or compilation is required.

## Launch

1. Install Python 3 from [python.org](https://www.python.org/downloads/) if necessary.
2. Open a terminal in the extracted/cloned folder.
3. On macOS or Linux, run:

```sh
python3 -m http.server 8850 --bind 127.0.0.1
```

On Windows, run:

```powershell
py -3 -m http.server 8850 --bind 127.0.0.1
```

macOS users can alternatively double-click `START-MAC.command`.

4. Open [http://127.0.0.1:8850/](http://127.0.0.1:8850/) in a modern WebGL2-capable browser. Keep the server running during play. Ctrl+C stops it.

## Troubleshooting

- **File URL or blank screen:** use the local HTTP server, not `file://`.
- **Port occupied:** use a different unused port in the command and URL.
- **WebGL error or slow rendering:** update your browser, enable supported hardware acceleration, and close heavy tabs.
- **Mouse look feels too fast:** toggle Quick look off in the menu or pause screen. Calm camera also reduces movement.
- **No sound:** enable Sound and interact with the game; browsers may require a user gesture to play audio.

Original game: [Zak Krevitt](https://x.com/zak_krevitt) · Inspiration: [Daniel Zambrini](https://github.com/Zambrini/squirrel-view-opus-5-6) · Remix interface: [Gourab Dandapat](https://github.com/gourab-builds). See [README](README.md) and [LICENSES](LICENSES.txt).

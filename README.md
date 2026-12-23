# Tiny Isles

You wash up on a tropical island with nothing. Explore, climb, glide, fish, cook, dig, and rebuild what the old islanders left behind. Then mend the raft and sail to three more islands.

![Standing on the beach by the campfire, next to a ruined hut](screenshot.png)

## Download (Windows)

1. Download **[Tiny-Isles-Setup.exe](https://github.com/george-coroi/tiny-isles/releases/latest/download/Tiny-Isles-Setup.exe)**.
2. Double-click it. The game installs in a few seconds and starts by itself.
3. Next time, use the **Tiny Isles** icon on your Desktop or in the Start menu.

Your browser or Windows may warn you about the file. That is because the game is home-made and not signed (signing costs money). If you are happy to run it, choose **Keep** in the browser, and **More info**, then **Run anyway** in Windows.

You need 64-bit Windows 10 or 11. The game saves itself on your own computer. To remove it, use Settings, Apps; your save is kept.

## Controls

| Key | What it does |
|---|---|
| WASD, Shift, Space | Move, sprint, jump (again in the air to glide) |
| Left click | Use what is in your hand |
| F or right click | Pick up, open, use |
| 1 to 0, or mouse wheel | Change what you are holding |
| X | Swap it with your off-hand. A torch there lights the way |
| R | Inventory |
| Q and E, or drag with the right button | Turn the view |
| V, middle click | Zoom, look ahead |
| F11, H, M | Full screen, show or hide the controls, sound |

## Run it from the code

You need [Node.js](https://nodejs.org). Run `node tools/serve.mjs`, then open http://localhost:8123/. `node tools/check-all.mjs` runs the tests.

Made with [three.js](https://threejs.org) and [Electron](https://www.electronjs.org). Sounds are public domain: see [sounds/CREDITS.txt](sounds/CREDITS.txt).

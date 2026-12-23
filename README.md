# Tiny Isles

You wash up on a tropical island with nothing. Explore, climb, glide, fish, cook, dig, and rebuild what the old islanders left behind. Then mend the raft and sail to three more islands.

![Standing on the beach by the campfire, next to a ruined hut](screenshot.png)

## Download (Windows)

1. Get **Tiny-Isles.zip** from the [latest release](https://github.com/george-coroi/tiny-isles/releases/latest).
2. Right-click the zip and choose **Extract All**. The game will not run from inside the zip.
3. Open the new folder and double-click **Tiny Isles**.

Windows may say it "protected your PC". That is because the game is home-made and not signed (signing costs money). If you are happy to run it, choose **More info**, then **Run anyway**.

You need 64-bit Windows 10 or 11. Nothing is installed, and the game saves itself on your own computer.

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

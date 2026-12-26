# Pinball Maker

**[日本語の README](README.md)**

Build **your own pinball game** in the browser and export it as **a single HTML file**.
Exported games run on phones and desktops — just open the file. No install, no server.
Games can look **3D** or **flat (2D)**, with six music tracks and three sets of sound effects to choose from.

Copyright © 2026 FUJIYAMA2236 — [MIT License](LICENSE)

## Getting started

1. Open `public/index.html` (Chrome / Edge / Safari / Firefox)
2. Pick a **template**
3. Drag **parts** from the left panel onto the table; move, reshape or delete them
4. Try it with **▶ Test play**
5. Check the look (3D or flat, camera tilt…) with **Look**
6. **Export HTML** when you're done

Your work is autosaved in the browser. Use **Save** to keep a `.pinball.json` file you can take elsewhere.

## Languages

- **Editor**: 日本語, English, 简体中文 and 繁體中文. Switch with the globe at the top right. The first time, it follows your browser language; your choice is remembered.
- **Exported games**: choose **Auto (the player's browser language)**, or one of the four languages under *Game language* in the table settings. In test play, "Auto" uses the editor's current language.

## Samples

| File | What it is |
|---|---|
| `public/samples/galaxy-drive.html` | A finished sample game — open it and play |
| `public/samples/galaxy-drive.pinball.json` | Its project file — open it in the editor to remix |
| `public/samples/standard.html` / `.pinball.json` | The "Standard" template, exported as-is |

## Editor controls

| Action | How |
|---|---|
| Place a part | Drag it from the left panel (click to add it in the middle) |
| Move | Drag the part (hold `Alt` to move without snapping) |
| Reshape / resize / rotate | Drag the white **●■◆** handles of the selected part |
| Fine-tune | Right panel (color, points, strength…). With nothing selected: table settings |
| Symmetry | `M` or "Mirror copy" — the pink dotted line is the mirror axis |
| Move / reshape straight | Hold `Shift` while dragging (moving or handles; flipper and hole directions snap to 45°) |
| Box select | Drag on empty space; `Shift` (or `Ctrl`)+click to add/remove |
| Edit several at once | Select several parts to change the settings they share (color, points…) in the right panel ("mixed" marks values that differ) |
| Pick an overlapped part | Click the same spot again |
| Menu | Right-click (long-press on touch) |
| Zoom / pan | Wheel or pinch; `Space`+drag or right-drag |
| Switch Edit / Look | The buttons below the table, or `V` |
| Look around in 3D | Drag on empty space (wheel to zoom, `Space`+drag to pan) |
| Delete / duplicate | `Delete`, `Ctrl+D` |
| Undo / redo | `Ctrl+Z`, `Ctrl+Y` |
| Copy / paste | `Ctrl+C`, `Ctrl+V` |
| Test play | `Ctrl+Enter` (switch between phone and desktop view) |

## Parts

| Part | What it does |
|---|---|
| Wall / Curved wall | Walls the ball bounces off. Drag the ends (and the ◆ for curves) |
| Post | A small round rubber post |
| One-way gate | Lets the ball through in the arrow direction only |
| Bumper | Kicks the ball away hard |
| Slingshot | Triangular kicker; the white rubber side kicks |
| Target | Lights up when hit; light a whole group for a bonus |
| Drop target | Drops when hit; knock down a group for a bonus, then it resets |
| Rollover | Lights up when rolled over; light a group to raise the **multiplier** (up to ×5) |
| Kickout hole | Catches the ball and shoots it out along the arrow |
| Flipper | Player-controlled paddle. **Shape (left-/right-hand)** and **button (Left/Right)** are set separately, so an upper flipper can move with the opposite button (marked L / R in the editor) |
| Plunger | Where the ball comes out (one per table) |
| Text / Decoration light | Visual only (no collision) |

**Look (3D / flat)**: "Look" below the table shows it exactly as it appears in the exported game; you can select and move parts there, too. Choose 3D or flat, the *camera tilt* (0 = straight down; slightly reduced on tall phone screens so the table stays large) and the *part height* (walls, curves, posts, bumpers and slingshots also have their own *Height*). The look never changes how the ball moves. Projects made with earlier versions open flat; switch them to 3D with one click. 3D uses WebGL2; on devices without it, or when it runs slowly, the game lowers the quality or shows the flat view automatically.

**Sound**: pick the music and the sound effects in the *Sound* tab of the table settings; each choice plays right away. Music: none, Neon, Arcade, Rock'n'roll, Jazz, Space or Festival — it builds up as the multiplier rises. Effects: Modern, Classic (bells) or Retro. Projects made with earlier versions open without music. Players can set the music and effects volume separately on the pause screen.

**Background image**: choose one in the table settings or drop an image file onto the window. By default it is shown only *inside the frame* (the area enclosed by walls, curves and flippers is detected automatically) and anything outside is trimmed. Use *Adjust by dragging on the table* to move/zoom it, and *Image opacity* to make parts stand out. *Color behind the image* sets what shows through a faded image or the margins of "Whole image" ("None" keeps the background gradient).

**Ball save**: a ball lost right after launch comes back once. The default is 2 seconds (change it under *Rules*).

**Nudge & TILT**: players can nudge the table (flick up, shake the phone, or `X` / `.` / `↑`). Nudge too often and you get WARNING → DANGER → **TILT**: flippers stop, no points, and the ball is lost.

## Playing an exported game

| | Phone | Desktop |
|---|---|---|
| Left flipper | Tap the left half | `Z` / `←` / left `Shift` |
| Right flipper | Tap the right half | `/` / `→` / right `Shift` |
| Launch | Hold, then release (longer = stronger) | Hold and release `Space` / `Enter` / `↓` |
| Nudge | Flick up / shake the phone | `X` (up-left) / `.` (up-right) / `↑` (up) |
| Pause | ❚❚ at the top right | `P` / `Esc` |

On iPhone, allow "Motion & Orientation access" at the start to nudge by shaking (flicking works either way).

The desktop keys above are the defaults. In the editor, *Keyboard controls (PC)* in the table settings lets you assign up to four keys per action (click "+ Key", then press the key). Pause is always `P` / `Esc`.

## Sharing your game

- Put the exported `.html` on the web (Cloudflare Pages, Netlify Drop, etc.) and anyone can play from the URL
- You can also send the file to a phone and open it in the browser
- Exported HTML can be opened again in the editor with "Open" for further editing

## Safety

- Neither the editor nor exported games send your work or input anywhere. Exported HTML forbids all network access through a Content Security Policy
- Project files are checked item by item when opened (unknown items dropped, numbers limited to a valid range, only embedded image data accepted)
- Test play runs in a frame that is isolated from the editor

## License & rights

- **Copyright**: © 2026 FUJIYAMA2236
- **License**: [MIT](LICENSE) — use, modify, redistribute and use commercially, as long as the copyright notice and license text are kept
- **Your games**: tables you make (layout, text, images) are yours. You may publish, share or sell exported games. The engine inside the HTML is MIT-licensed and its notice is added automatically — please keep it
- **Background images**: only use images you have the right to use
- **Third-party code/assets**: none bundled. See [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md)
  - Text uses fonts already installed on the viewer's device (referenced by name only; no font files are distributed)
  - Music and sound effects were made for this project and are synthesized at run time with the Web Audio API
  - The scripts in `tools/` use only Node.js built-in modules (they are not needed to run the tool)

## Files

```
public/                  The whole tool (only the contents of this folder go on the web)
  index.html             The editor (open this)
  css/editor.css         Editor styles
  js/engine.js           Game engine (physics, 3D / flat rendering, touch input, sound)
  js/editor.js           Editor (parts, look preview, inspector, export)
  js/templates.js        Templates and sample data
  js/i18n-zh.js          Chinese text for the editor (Simplified / Traditional)
  samples/               Sample games and projects
  404.html, _headers     "Page not found" page and security headers for web hosting
tools/build-samples.js   Rebuilds public/samples/ (node tools/build-samples.js)
tools/build-single.js    Bundles the editor into one HTML file (node tools/build-single.js → dist/pinball-maker.html)
tests/                   Automated tests (node tests/run.js; uses Edge or Chrome)
docs/, CLAUDE.md         Specification, history and development notes (Japanese)
LICENSE                  MIT License
THIRD-PARTY-NOTICES.md   Notes on third-party code and assets (none bundled)
```

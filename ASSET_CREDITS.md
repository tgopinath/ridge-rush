# Asset credits

## Third-party assets in the project

| Asset (project file) | Original file | Source | Creator | Licence | Attribution | Usage |
| --- | --- | --- | --- | --- | --- | --- |
| `assets/audio/sfx/crash-boom.ogg` | `explosion.ogg` | [100 CC0 SFX](https://opengameart.org/content/100-cc0-sfx) on OpenGameArt | rubberduck | CC0 1.0 | Not required (credited anyway) | Crash |
| `assets/audio/sfx/crash-crunch.ogg` | `metal_04.ogg` | same pack | rubberduck | CC0 1.0 | Not required | Crash (metal crunch layer) |
| `assets/audio/sfx/clank.ogg` | `metal_02.ogg` | same pack | rubberduck | CC0 1.0 | Not required | Chassis scraping the ground |
| `assets/audio/sfx/land-hard.ogg` | `slam_02.ogg` | same pack | rubberduck | CC0 1.0 | Not required | Hard landing |
| `assets/audio/sfx/land-soft.ogg` | `slam_04.ogg` | same pack | rubberduck | CC0 1.0 | Not required | Soft landing |
| `assets/audio/sfx/spring.ogg` | `spring_03.ogg` | same pack | rubberduck | CC0 1.0 | Not required | Suspension spring on landing |
| `assets/audio/sfx/click.ogg` | `switch_01.ogg` | same pack | rubberduck | CC0 1.0 | Not required | UI button click |
| Baloo 2 font | — | Google Fonts | Ek Type | SIL OFL 1.1 | Not required in-app | HUD and in-world text (loaded from fonts.googleapis.com) |

Pack download: `https://opengameart.org/sites/default/files/100-CC0-SFX_0.zip` (2.9 MB, 100 OGG files, downloaded 2026-12-02). Only the 7 files above are in the repo. The clips were picked by file name and duration and have not been listened to by a person yet, so some may need swapping.

## Original assets (made for this project)

- **All artwork** (jeep, wheels, driver rig and 5 expressions, pickups, terrain, plants, sun, birds, clouds, particles) is drawn in code in `apps/web/src/game/textures.ts`.
- **Synthesised audio** in `apps/web/src/game/audio.ts`: engine (idle → rev, follows RPM and throttle), intake, skid, nitro hiss and whoosh, wind, birdsong, coins (pitch by coin type), gem, checkpoint chime, jump, damage warning beep, flip / new-record / game-over jingles, plus two procedural music tracks ("drive" and "menu").
- Every CC0 clip also has a synthesised fallback, used if a browser can't decode OGG.

## Sources tried that didn't work for automated download (2026-12-02)

| Site | Result | Page to use by hand |
| --- | --- | --- |
| Kenney | HTTP 403 for scripted requests | https://kenney.nl/assets/impact-sounds, https://kenney.nl/assets/interface-sounds, https://kenney.nl/assets/music-jingles (all CC0) |
| Pixabay sound effects | HTTP 403 | https://pixabay.com/sound-effects/ (Pixabay licence) |
| Mixkit, Freesound | Pages load, but downloads need a browser session or an account | https://mixkit.co/free-sound-effects/, https://freesound.org/ (check each file's licence; prefer CC0) |
| itch.io, CraftPix, GameArt2D | Not tried: art packs weren't needed, since all art is original | — |

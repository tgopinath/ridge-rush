# Asset manifest

## Audio files (`assets/audio/sfx/`, CC0, OGG Vorbis 48 kHz, mono)

| File | Duration | Size | Played when |
| --- | --- | --- | --- |
| `crash-boom.ogg` | 0.56 s | 25 KB | Driver's head hits the ground |
| `crash-crunch.ogg` | 1.00 s | 34 KB | Same moment, metal layer |
| `clank.ogg` | 0.29 s | 16 KB | Chassis or roll cage scrapes the ground (with sparks) |
| `land-hard.ogg` | 0.64 s | 28 KB | Landing after a long jump |
| `land-soft.ogg` | 0.30 s | 17 KB | Landing after a short hop |
| `spring.ogg` | 0.50 s | 27 KB | Suspension rebound on bigger landings |
| `click.ogg` | 0.23 s | 12 KB | Any HUD/menu button |

## Generated textures (`apps/web/src/game/textures.ts`)

Drawn at boot, mostly at 2× and displayed at 0.5 scale. No image files.

| Key | Category | Size (px) | Frames / animation | Usage |
| --- | --- | --- | --- | --- |
| `jeep-body` | vehicles | 300 × 168 | 1; vibrates with revs | Shaded body, roll cage, seat, bonnet scoop, stripe, bull bar, lights, spare wheel, mud |
| `wheel` | vehicles | 96 × 96 | rotated by physics | Lugged tyre, 5-spoke rim |
| `steering` | vehicles | 24 × 44 | 1 | Steering wheel |
| `driver-body` | characters | 60 × 70 | lean, breathe, squash | Jacket torso |
| `driver-arm` | characters | 58 × 24 | aims at the wheel, raises in the air, waves on a record | Arm and hand |
| `head-calm` / `head-grit` / `head-wow` / `head-happy` / `head-dizzy` | characters | 68 × 66 each | swapped per situation (5 expressions) | Helmet, goggles, face |
| `star` | characters | 24 × 24 | orbit the head | Dizzy stars after a crash |
| `coin-bronze` / `coin-silver` / `coin-gold` | collectibles | 64 × 64 | spin | Coins worth 5 / 25 / 100 |
| `gem` | collectibles | 64 × 64 | bob, shimmer | Rare collectible |
| `rockfall`, `pothole`, `warn-rock`, `warn-pothole` | hazards | drawn in `textures.ts` | static | Road hazards and the warning triangles before them |
| `puff`, `dot`, `sparkle`, `ring`, `speedline`, `skid` | particles | 32², 16², 24², 80², 90×4, 28×7 | particle systems / pooled decals | Dust, smoke, flames, sparks, pickup bursts, gem flash, nitro speed lines, skid marks |
| `tree`, `pine`, `bush`, `rock`, `flowers`, `tuft` | terrain | 120×160, 80×160, 84×50, 60×40, 36×32, 28×22 | wind sway (not rocks) | Roadside plants |
| `sign` | terrain | 80 × 100 | 1 | Distance marker every 100 m |
| `sun` | backgrounds | 256 × 256 | glow pulse | Sun with halo |
| `bird-up` / `bird-down` | backgrounds | 18 × 12 | 2-frame wing flap | Occasional flock |
| `cloud` | backgrounds | 540 × 270 | drift | Parallax clouds |
| `hills-far`, `hills-near` | backgrounds | 1024×300, 1024×260 | tileable | Parallax hills |

## Phase 4 generated textures

| Key pattern | Category | Notes |
| --- | --- | --- |
| `veh-<vehicle>-<paint>-<skin>-<sticker>` | vehicles | One per vehicle look, drawn on demand at 2× in `vehicleArt.ts` from the vehicle's own geometry (15 families) |
| `wheel-<rim>-<tyre>` | vehicles | 4 rims × 3 tyres, drawn at radius 48 and scaled per vehicle |
| `driver-body-<helmet>-<jacket>`, `driver-arm-…`, `head-<mood>-…` | characters | Driver rig per helmet/jacket, 5 expressions each |
| `cactus`, `desert-bush`, `bones` | worlds | Desert decorations |
| `snow-pine`, `snowman`, `ice-rock`, `snow-bush`, `flake` | worlds | Snow decorations and snowfall particle |
| `moon-rock`, `flag`, `antenna`, `earth` | worlds | Moon decorations and Earth in the sky |

Menu previews are drawn into canvases from these same textures (`vehiclePreview`), so the Garage shows exactly what you drive.

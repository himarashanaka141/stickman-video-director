# In this town: 3D story-video toolkit

Turns a short script into a finished 1080x1920, 60 fps story video: voice, word-synced captions, 3D scenes, sound and loudness.
Three.js draws the pictures in a headless browser, GSAP eases the cameras, Python makes the sound.

## Set up

```bash
bash setup.sh
```

Chromium with Playwright and ffmpeg must already be installed. They are in Claude cloud sessions.

## Make a video

```bash
cp -r stories/demo stories/my-story       # 1. start from the demo, then write script.txt and keywords.txt
python3 audio/voice.py my-story           # 2. voice + exact word times + captions (uses ElevenLabs credits)
python3 audio/align.py my-story           #    or: your own recording saved as stories/my-story/voice.mp3
                                          # 3. write story.js (shots) and sound.py (effects), using the times in words.json
node render/still.mjs my-story work/look "30,200,400"          # 4. look at single frames
node render/still.mjs my-story work/pv 0-1200:4 --scale 0.12   #    or a quick low-quality run
python3 render/sheet.py work/sheet.jpg work/pv/*.jpg --cols 20
python3 audio/mix.py my-story             # 5. voice + music + effects
node render/video.mjs my-story            # 6. the full video (about 1.7 frames a second on 4 cores: 80 s of video takes about 50 min)
python3 render/check.py my-story          # 7. size, length, unplanned jumps, black frames, loudness
```

`video.mjs` keeps finished frames, so a stopped render carries on. After changing one shot, redraw only its frames with `--from 600 --to 780`.

The ElevenLabs key is never stored in this folder. In a Claude cloud session it is saved as a network secret for `api.elevenlabs.io`; anywhere else, set `ELEVENLABS_API_KEY`.
`python3 audio/voice.py --credits` shows what is left. `voice.json` in a story folder can change the voice, model or settings. `speed` (1.1 is 10% faster) and `pitch` (in semitones) go there too; after changing them run `python3 audio/voice.py my-story --retune`, which uses no credits and keeps the captions in sync.

Put a licensed track at `stories/my-story/music.mp3` (or `music.mp3` in this folder for every story) and it is looped to length. Without one, a simple original tune is made.
Voices, music and videos are ignored by git.

## What is in the box

| File | What it does |
| --- | --- |
| `engine/core.js` | Lights with soft shadows, sky, depth of field, contact shading, bloom, colour grade, and the moods: `day golden sunset night storm snow room roomNight frozen` |
| `engine/character.js` | `makeChar({...})`: block people with bending arms, walking, sitting, blinking and talking. Hands keep out of the head and chest |
| `engine/face.js` | Painted faces: `neutral soft happy laugh smileClosed sad cry happyCry shock scared angry determined worry smirk bored sleep awe`, and any mix of two |
| `engine/geo.js` | Bevelled shapes, fabrics (`plaid stripes pin dots stars`), metal, glow, hair locks |
| `engine/world.js` | Town square, houses, trees, lamps, clock tower, snow, rooms, furniture, cake, gifts, lanterns, balloons, doors |
| `engine/fx.js` | Rain, snow, petals, confetti, sparkles, bursts, embers, fire, water ribbons, drops, dust, light beams, steam |
| `engine/mg.js` | Motion graphics: pill, big word, stamp, counter, meter, bars, arrow, badge, ring, speed lines, captions, end card |
| `engine/main.js` | Loads a story, runs its shots, draws frame N |
| `upload-template.txt` | Titles, tags and captions to fill in for YouTube, Facebook and TikTok |
| `audio/sfx.py` | About 50 effects made from noise and sine waves, so they need no licence |

### Characters

```js
const dad = makeChar({ size: 1.12, skin: "#d99a6c", eyes: "#8a5a34", hair: { style: "side", color: "#3a2118" }, moustache: true,
  top: { kind: "waistcoat", color: "#e07b2a", pattern: "plaid" }, bow: "#1f9c86", pants: "#4a4468", shoes: "#6b3f28" });
dad.at(x, y, z, yaw).face("worry", { to: "happy", k: 0.5, look: [0.4, 0], talk: 0.8 }).pose({ L: V(0.4, 1.1, 0.3), head: [0.1, 0, 0], walk: [t * 8] });
```

- Hair: `spiky messy short side part bob long ponytail pigtails bun curly bald`, or `hair: null`. Tops: `jacket hoodie waistcoat cardigan coat dress apron shirt tee`.
- Extras: `scarf bow tie glasses beard moustache crown beanie hat backpack freckles old girl shorts`, and `emblem: ["bolt" | "star" | "heart" | "16", colour]`.
- Children: `size: 0.8, head: 1.14`.
- `L` and `R` are wrist positions in the character's own space (metres): +x is their left, +z is in front. `dad.local(worldPoint)` turns a world point into one.
- `dad.wp("L")` is where the left hand is in the world. Use it in a shot's `late` function, which runs after everyone is posed.

### Living water
`const W = k.makeWater()` gives a river with a face. In a shot call `W.begin()` first and `W.end()` last. In between: `W.body(t, points, radii)`, `W.head(t, pos, yaw, pitch, { size, smile, angry, lid, squint, look })`, `W.arm(t, points, radii)`, `W.coil(t, from, around, radius)`, `W.splash(t, start, pos)`, `W.sheet(t, x, z, r)` for wet ground.

### Shots

```js
shot("hook", 0, 2.2, { set: "town", mood: "day", focus: me, pull: 1.2,
  cam: [[0, V(-0.9, 1.15, 3.1), V(0, 1.18, 0), 40], [1, V(0.75, 1.35, 4.3), V(0.1, 1.2, 0), 42, "power2.out"]] },
  (t, u, s) => { /* t = second of the video, u = 0..1 through the shot, s = seconds since the shot began */ });
```

- Camera keys are `[0..1, position, target, fov, GSAP ease, roll]`. The camera swings on an arc between them. `pull` above 1 steps back.
- `moodB` blends to a second mood during the shot. `flash: 0.8` opens it with a flash. `focus` is a character, a point or a function. `range` and `blur` set the background blur.
- Shots must join up exactly and end at the story's `duration`; the loader reports any gap.
- In a `frozen` shot, `me.keepColour()` and, after drawing them, `fx.keepColour()` keep people, fire and water in colour while the world turns grey.
- `extra: true` makes a shot outside the video, for look tests and thumbnails: `node render/still.mjs my-story work/thumb 6000 --only thumb --scale 1`.

## House style

- The first line starts "In this town..." and states the rule. The last line is "Follow, so you don't miss the next town.", over the THE NEXT TOWN card.
- First-person narrator without a name. 60 to 80 seconds. A strong first 3 seconds, a twist before about 20 seconds, a warm family ending.
- No fade in from black, no parts of bodies passing through each other, no back-of-head shots, no counting-days montages.
- Bright worlds with real light and shadow, blurred backgrounds, low bloom in bright scenes, eased cameras, 3 to 5 big motion-graphics moments.
- Original characters only.

### Toy style (fast "In this town" videos)

- `makeChar({ toy: true, ... })` gives a chunky toy body with a simple face. `k.suburb()` is a real street, `k.frontYard({ wall, door })` a house and garden facing the camera. Add `live: true` for windows that light up, doors that open and snow: `g.power(0..1)`, `g.house.open(0..1)`, `g.snowy(true)`.
- The first line is impossible, but said as if it were normal. The first frame already shows it.
- A new shot about every second, never longer than two. Each shot shows the word being said.
- The ending hides in the first line, so people watch again.
- One caption word at a time: give the entries in caps.json `"one": 1`. Add `"y": 893` to move a word up when it would cover a face.

### Night anime style (emotional, lamp-lit stories)
- `makeChar({ anime: true, girl: true, skin, eyes, hair: { style: "split" | "wolf" | "long" | "neat", color, tip }, top: { kind: "bomber" | "sweater" | "pyjama", color, ... } })` gives a block body with a soft round head, strand hair, anime eyes and stitched clothes. All the normal faces and poses work.
- Sets come from `k.anime`: `bedroom({ wall, panel, floor })`, `bookShelf()`, `lamp()`, `rug()`, `fairyLights()`, `polaroid(seed)`, `painting(w, h, seed)`, `woodFloor()`, `plaster(colour)`, `wood(colour)`.
- Light: one warm lamp (`stage.glows[0]`) against dark blue. Add your own moods with `k.MOODS.name = {...}`, and lower `stage.fx.sat` to about 0.84.
- Captions: give a word `col` in `caps.json` to colour it for the person who is speaking.
- `python3 audio/night_music.py stories/<story>/music.mp3` makes a slow, original piano piece.

## Thumbnail (one for every video)

- Add an `extra: true` shot called `thumb` to the story, with its words in the story's `mg` function, and draw it at full size with the command in "Shots". Save it as `out/<story>_thumbnail.jpg` (1080x1920, under 2 MB).
- One big face with a clear feeling, one strange thing, and two to four huge words at the top. Keep faces and words out of the bottom fifth, where the app puts the title.
- Nothing may cross a face or an eye. Look at it at 330 pixels wide: it must still read at a glance.
- Do not give away the ending. For a series, use the same layout and a PART pill.

## Story rules

1. **The first line is impossible, said like it's normal.** One short rule that starts "In this town…". The viewer has to know what happens next.
2. **A new shot about every second.** Aim for 1.0 to 1.3 seconds on average, and never hold a shot past 2 seconds without a new action, angle or label. Quiet emotional shots are the only exception.
3. **The ending is hidden in the first line.** The last scene must give a word from the first line a second meaning, so people watch again. Write the ending first, then the first line.

Check before recording: read only the first line and the last scene. If the ending is a surprise but the clue was there all along, it is ready.

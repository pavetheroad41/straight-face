# Straight Face

A webcam party game: **don't blink, don't laugh, stay cool.** Your webcam is the referee. The [Presage SmartSpectra SDK](https://smartspectra.presagetech.com/docs) reads your blinks, facial expressions and pulse from ordinary video.

| Round | Signal | You lose points when… |
|---|---|---|
| Get comfortable (20 s) | Pulse | – (measures your resting pulse) |
| Staring contest (up to 30 s) | Blinking | you blink |
| Keep a straight face (45 s) | Expressions (HAPPY score) | you laugh at the prompts, 3 laughs and you're out |
| Stay cool (whole game) | Pulse | your pulse rises more than 8 bpm above your resting pulse |

## Run it

Requires Windows x64, macOS (Apple Silicon) or Linux x64/arm64, Node.js 22.12+ and a webcam.

1. Get a free API key from the Presage Developer Admin Portal (see the [SmartSpectra docs](https://smartspectra.presagetech.com/docs)).
2. Install and configure:
   ```bash
   npm install
   cp .env.example .env   # then paste your key into SMARTSPECTRA_API_KEY
   npm start
   ```
   The first `npm start` downloads the Electron binary.

No key or no camera? Pick **Practice with keyboard**: `B` blinks, hold `H` to laugh, `↑`/`↓` changes your pulse.

## Camera consent and data handling

- **Consent:** the game explains what it reads before the camera turns on, and the camera starts only after you press "I agree, play with camera". It stops when the game ends or you quit.
- **Processing:** video frames are processed on your computer by the SmartSpectra SDK. The game does not record, save or upload video.
- **Storage:** nothing is stored. Readings and scores live in memory for the current game and are gone when it ends or the app closes. There is no account, database or analytics.
- **Sharing:** the game itself sends nothing anywhere. The SDK contacts Presage's servers to validate the API key.
- **SDK telemetry:** the SmartSpectra SDK can send session summaries and device-readiness reports to Presage (no raw video or measured vitals). The game turns this **off by default**; you can opt in with the checkbox on the start screen.
- **Retention and deletion:** nothing is kept, so there is nothing to delete.
- **AI services:** none.
- **Not a medical device:** readings drive a game only. They are not medical measurements and must not be used for health decisions.

## Tuning

Thresholds live in `DEFAULTS` in [src/game.js](src/game.js): round lengths, the laugh threshold (`laughOn`, HAPPY confidence 0–100) and the pulse margin (`coolMarginBpm`). Pulse is a 12-second average, so it is used for the slow "stay cool" score, while blinks and expressions drive the fast rounds.

## How it works

- `main.cjs`: Electron main process; binds the SDK's IPC bridge and allows only camera access.
- `src/signals/camera.js`: SmartSpectra renderer SDK → `{ pulse, happy, blink }` snapshots.
- `src/signals/keyboard.js`: the same snapshots from the keyboard.
- `src/game.js`: pure game logic and scoring (tested with `npm test`).
- `src/renderer.js`: UI and the game loop.

## License

Game code: MIT. The SmartSpectra SDK is licensed separately by Presage Technologies; see its license in `node_modules/@smartspectra/node-sdk/LICENSE`.

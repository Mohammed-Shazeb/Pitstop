# PitStop explainer

88-second motion-graphics film. 1920×1080, 30 fps, 2640 frames.

Timing and on-screen copy live in `src/timing.ts`.

## Render

From `E:\PitStop\explainer`:

```bash
npm run still
npm run render
npm run render:clean
npm run captions
```

Picture-preview outputs, because Sound is not connected:

- `out/pitstop-explainer-picture.mp4` — captions burned in
- `out/pitstop-explainer-clean-picture.mp4` — no burned-in captions
- `out/pitstop-explainer-draft.srt` — draft caption timing
- `out/poster.png` — $118 decision frame

Capture the sample again with the PitStop preview running:

```bash
npm run capture
```

The capture script uses the workspace Playwright install and `PITSTOP_URL` (default `http://localhost:4173/`).

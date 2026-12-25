import { Composition } from 'remotion';
import { PitStopFilm } from './PitStopFilm';
import { DURATION, FPS, HEIGHT, WIDTH } from './timing';

export function RemotionRoot() {
  return (
    <>
      <Composition
        id="PitStopFilm"
        component={PitStopFilm}
        durationInFrames={DURATION}
        fps={FPS}
        width={WIDTH}
        height={HEIGHT}
        defaultProps={{ captions: true }}
      />
      <Composition
        id="PitStopFilmClean"
        component={PitStopFilm}
        durationInFrames={DURATION}
        fps={FPS}
        width={WIDTH}
        height={HEIGHT}
        defaultProps={{ captions: false }}
      />
    </>
  );
}

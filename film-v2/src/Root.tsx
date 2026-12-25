import React from 'react';
import { Composition } from 'remotion';
import { PitStopFilm } from './PitStopFilm';

export const RemotionRoot: React.FC = () => (
  <>
    <Composition
      id="PitStopV2"
      component={PitStopFilm}
      durationInFrames={2700}
      fps={30}
      width={1920}
      height={1080}
      defaultProps={{ withCaptions: true }}
    />
    <Composition
      id="PitStopV2Clean"
      component={PitStopFilm}
      durationInFrames={2700}
      fps={30}
      width={1920}
      height={1080}
      defaultProps={{ withCaptions: false }}
    />
  </>
);

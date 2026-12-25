import React from 'react';
import { Composition } from 'remotion';
import { PitStop118 } from './PitStop118';

export const RemotionRoot: React.FC = () => (
  <>
    <Composition
      id="PitStop118"
      component={PitStop118}
      durationInFrames={2640}
      fps={30}
      width={1920}
      height={1080}
      defaultProps={{ withCaptions: true }}
    />
    <Composition
      id="PitStop118Clean"
      component={PitStop118}
      durationInFrames={2640}
      fps={30}
      width={1920}
      height={1080}
      defaultProps={{ withCaptions: false }}
    />
  </>
);

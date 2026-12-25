import React, { useEffect, useState } from 'react';
import {
  AbsoluteFill,
  Audio,
  Sequence,
  continueRender,
  delayRender,
  staticFile,
  useCurrentFrame,
} from 'remotion';
import timelineRaw from './timeline.json';
import { TimelineData } from './theme';
import { KineticCaptions } from './components';
import { Scene01Hook, Scene02Reveal, Scene03Parallel, Scene04Tradeoff } from './scenes/ScenesA';
import { Scene05Intervention, Scene06Takeover, Scene07Payoff, Scene08Arch, Scene09Finale } from './scenes/ScenesB';

const timeline = timelineRaw as TimelineData;

const FONT_SPECS = [
  { family: 'Instrument Sans', file: 'assets/fonts/InstrumentSans.ttf', weight: '400 700' },
  { family: 'Instrument Serif', file: 'assets/fonts/InstrumentSerif-Regular.ttf', weight: '400' },
  { family: 'IBM Plex Mono', file: 'assets/fonts/IBMPlexMono-Regular.ttf', weight: '400' },
  { family: 'IBM Plex Mono', file: 'assets/fonts/IBMPlexMono-Medium.ttf', weight: '500 700' },
];

export const PitStopFilm: React.FC<{ withCaptions?: boolean }> = ({ withCaptions = true }) => {
  const frame = useCurrentFrame();
  const [fontHandle] = useState(() => delayRender('Load PitStop fonts'));
  const currentSec = frame / timeline.fps;

  useEffect(() => {
    let active = true;
    Promise.all(
      FONT_SPECS.map(async (spec) => {
        const ff = new FontFace(spec.family, `url('${staticFile(spec.file)}')`, {
          weight: spec.weight,
          style: 'normal',
        });
        await ff.load();
        document.fonts.add(ff);
      }),
    )
      .catch(() => {})
      .finally(() => {
        if (active) continueRender(fontHandle);
      });
    return () => {
      active = false;
    };
  }, [fontHandle]);

  const scenes = timeline.scenes;
  const activeScene = scenes.find(
    (s) => frame >= s.scene_start_frame && frame < s.scene_end_frame,
  ) ?? scenes[scenes.length - 1];

  const isDarkScene = ['b01', 'b04', 'b06', 'b08'].includes(activeScene.id);

  const renderScene = (id: string, dur: number) => {
    switch (id) {
      case 'b01': return <Scene01Hook dur={dur} />;
      case 'b02': return <Scene02Reveal dur={dur} />;
      case 'b03': return <Scene03Parallel dur={dur} />;
      case 'b04': return <Scene04Tradeoff dur={dur} />;
      case 'b05': return <Scene05Intervention dur={dur} />;
      case 'b06': return <Scene06Takeover dur={dur} />;
      case 'b07': return <Scene07Payoff dur={dur} />;
      case 'b08': return <Scene08Arch dur={dur} />;
      default: return <Scene09Finale dur={dur} />;
    }
  };

  return (
    <AbsoluteFill style={{ backgroundColor: '#111210' }}>
      <Audio src={staticFile('assets/master_audio.wav')} />
      {scenes.map((sc) => {
        const dur = sc.scene_end_frame - sc.scene_start_frame;
        return (
          <Sequence key={sc.id} from={sc.scene_start_frame} durationInFrames={dur}>
            {renderScene(sc.id, dur)}
          </Sequence>
        );
      })}
      {withCaptions && (
        <KineticCaptions
          words={activeScene.words}
          currentTimeSec={currentSec}
          dark={isDarkScene}
        />
      )}
    </AbsoluteFill>
  );
};

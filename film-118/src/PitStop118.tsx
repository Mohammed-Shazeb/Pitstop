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
import { Timeline118 } from './theme';
import { EditorialCaption } from './components';
import { Shot01Order, Shot02ParallelBoard, Shot03Results, Shot04Alert } from './scenes/Shots1to4';
import { Shot05Takeover, Shot06Receipt, Shot07RejectCompare, Shot08TeamSummary, Shot09EndCard } from './scenes/Shots5to9';

const timeline = timelineRaw as Timeline118;

const FONT_SPECS = [
  { family: 'Instrument Sans', file: 'assets/fonts/InstrumentSans.ttf', weight: '400 700' },
  { family: 'Instrument Serif', file: 'assets/fonts/InstrumentSerif-Regular.ttf', weight: '400' },
  { family: 'IBM Plex Mono', file: 'assets/fonts/IBMPlexMono-Regular.ttf', weight: '400' },
  { family: 'IBM Plex Mono', file: 'assets/fonts/IBMPlexMono-Medium.ttf', weight: '500 700' },
];

export const PitStop118: React.FC<{ withCaptions?: boolean }> = ({ withCaptions = true }) => {
  const frame = useCurrentFrame();
  const [handle] = useState(() => delayRender('Load PitStop 118 fonts'));
  const currentSec = frame / timeline.fps;

  useEffect(() => {
    let active = true;
    Promise.all(
      FONT_SPECS.map(async (s) => {
        const ff = new FontFace(s.family, `url('${staticFile(s.file)}')`, { weight: s.weight, style: 'normal' });
        await ff.load();
        document.fonts.add(ff);
      }),
    )
      .catch(() => {})
      .finally(() => {
        if (active) continueRender(handle);
      });
    return () => { active = false; };
  }, [handle]);

  const renderShot = (id: string, dur: number) => {
    switch (id) {
      case 's01': return <Shot01Order dur={dur} />;
      case 's02': return <Shot02ParallelBoard dur={dur} />;
      case 's03': return <Shot03Results dur={dur} />;
      case 's04': return <Shot04Alert dur={dur} />;
      case 's05': return <Shot05Takeover dur={dur} />;
      case 's06': return <Shot06Receipt dur={dur} />;
      case 's07': return <Shot07RejectCompare dur={dur} />;
      case 's08': return <Shot08TeamSummary dur={dur} />;
      default: return <Shot09EndCard dur={dur} />;
    }
  };

  return (
    <AbsoluteFill style={{ backgroundColor: '#F5F5F0' }}>
      <Audio src={staticFile('assets/master_audio.wav')} />
      {timeline.scenes.map((sc) => {
        const dur = sc.scene_end_frame - sc.scene_start_frame;
        return (
          <Sequence key={sc.id} from={sc.scene_start_frame} durationInFrames={dur}>
            {renderShot(sc.id, dur)}
          </Sequence>
        );
      })}
      {withCaptions && <EditorialCaption captions={timeline.captions} currentSec={currentSec} />}
    </AbsoluteFill>
  );
};

import { continueRender, delayRender, staticFile } from 'remotion';

let started = false;

export function loadBrandFonts() {
  if (started || typeof document === 'undefined') return;
  started = true;
  const handle = delayRender('brand-fonts');
  const faces = [
    new FontFace('Instrument Sans', `url(${staticFile('fonts/InstrumentSans.ttf')})`),
    new FontFace('Instrument Serif', `url(${staticFile('fonts/InstrumentSerif-Regular.ttf')})`),
    new FontFace('IBM Plex Mono', `url(${staticFile('fonts/IBMPlexMono-Medium.ttf')})`, { weight: '500' }),
  ];
  Promise.all(faces.map((face) => face.load()))
    .then((loaded) => {
      loaded.forEach((face) => document.fonts.add(face));
      continueRender(handle);
    })
    .catch((error) => {
      continueRender(handle);
      throw error;
    });
}

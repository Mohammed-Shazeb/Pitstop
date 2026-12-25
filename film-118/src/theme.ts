export const C = {
  ivory: '#F5F5F0',
  surface: '#FFFFFF',
  subtle: '#ECEDE7',
  border: '#DDDFD7',
  borderStrong: '#C7CAC0',
  ink: '#141414',
  dark: '#111210',
  muted: '#656760',
  cobalt: '#244BFF',
  cobaltSoft: '#E9EEFF',
  vermilion: '#FF4D24',
  vermilionSoft: '#FFF0EA',
  vermilionBorder: '#FFD6CC',
  green: '#14804A',
  greenSoft: '#E9F5EE',
  greenBorder: '#B8DFC8',
  amber: '#B77509',
  amberSoft: '#FEF6E7',
};

export const FONT = {
  sans: "'Instrument Sans', system-ui, sans-serif",
  serif: "'Instrument Serif', Georgia, serif",
  mono: "'IBM Plex Mono', monospace",
};

export interface CaptionCue {
  start: number;
  end: number;
  text: string;
}

export interface SceneMeta {
  id: string;
  vo_start: number;
  vo_end: number;
  scene_start: number;
  scene_end: number;
  scene_start_frame: number;
  scene_end_frame: number;
  duration: number;
  text: string;
}

export interface Timeline118 {
  fps: number;
  duration: number;
  total_frames: number;
  scenes: SceneMeta[];
  captions: CaptionCue[];
}

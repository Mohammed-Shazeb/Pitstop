export const C = {
  ivory: '#F5F5F0',
  surface: '#FFFFFF',
  subtle: '#ECEDE7',
  border: '#DDDFD7',
  borderStrong: '#C7CAC0',
  ink: '#141414',
  dark: '#111210',
  darkCard: '#1A1C18',
  darkLine: '#2B2E28',
  muted: '#656760',
  mutedLight: '#9FA39A',
  cobalt: '#244BFF',
  cobaltSoft: '#E9EEFF',
  vermilion: '#FF4D24',
  vermilionSoft: '#FFF0EA',
  vermilionBorder: '#FFD6CC',
  emerald: '#14804A',
  emeraldSoft: '#E9F5EE',
  emeraldBright: '#22C572',
  amber: '#B77509',
  amberSoft: '#FEF6E7',
  amberBright: '#F5B041',
  northstar: '#132238',
  paperline: '#174432',
  stockroom: '#1E201E',
  mustard: '#C89B2B',
};

export const FONT = {
  sans: "'Instrument Sans', system-ui, sans-serif",
  serif: "'Instrument Serif', Georgia, serif",
  mono: "'IBM Plex Mono', monospace",
};

export interface WordTiming {
  text: string;
  start: number;
  end: number;
}

export interface SceneMeta {
  id: string;
  text: string;
  vo_start: number;
  vo_end: number;
  duration: number;
  scene_start: number;
  scene_end: number;
  scene_start_frame: number;
  scene_end_frame: number;
  words: WordTiming[];
}

export interface TimelineData {
  project: string;
  fps: number;
  duration: number;
  total_frames: number;
  voice: string;
  scenes: SceneMeta[];
}

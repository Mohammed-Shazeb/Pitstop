export const FPS = 30;
export const WIDTH = 1920;
export const HEIGHT = 1080;
export const DURATION = 2640;

export const COLORS = {
  canvas: '#F5F5F0',
  ink: '#141414',
  muted: '#656760',
  line: '#DDDFD7',
  card: '#FFFFFF',
  cobalt: '#244BFF',
  vermilion: '#FF4D24',
  green: '#14804A',
  wash: '#FFF0EA',
};

export const SCENES = {
  deadline: { from: 0, duration: 300 },
  quotes: { from: 300, duration: 420 },
  decision: { from: 720, duration: 480 },
  plan: { from: 1200, duration: 480 },
  reject: { from: 1680, duration: 390 },
  why: { from: 2070, duration: 300 },
  end: { from: 2370, duration: 270 },
} as const;

export const COPY = {
  units: '100 units',
  due: 'Due Thursday',
  usual: 'Usual supplier',
  out: 'Out of stock',
  question: 'Would you approve $118 in shipping to get this order by Thursday?',
  northstar: { name: 'Northstar', line: '$142 · Friday', note: 'Misses Thursday' },
  stockroom: { name: 'Stockroom', line: '50 units · Thursday', note: '$40 delivered' },
  paperline: { name: 'Paperline', line: '50 units', note: '$118 express shipping' },
  limit: '$100 shipping limit',
  fee: '$118 express fee',
  over: '$18 over',
  paperlineReceipt: { qty: '50 units', merch: '$40', ship: '$118', total: '$158' },
  stockroomReceipt: { qty: '50 units', total: '$40' },
  split: '100 units · Thursday · $198',
  single: '$310 single-supplier quote',
  savings: '$112 potential savings',
  approveCol: '$198 split',
  rejectCol: '$310 bundle',
  callouts: ['Compare suppliers', 'Approve exceptions', 'See the trade-off'] as const,
  endMark: 'PITSTOP',
  endLine: 'Human approval for AI browser agents',
  endCta: 'Try the interactive demo',
  endBuilt: 'Built with Convex + Anchor Browser',
};

export type Caption = { from: number; duration: number; text: string };

/** Draft timing against the storyboard. Retimed after voiceover exists. */
export const CAPTIONS: Caption[] = [
  { from: 8, duration: 78, text: 'Your customer needs a hundred units by Thursday.' },
  { from: 90, duration: 70, text: 'Your usual supplier is out.' },
  { from: 168, duration: 120, text: 'Now someone has to find the stock and check what it’ll cost.' },
  { from: 308, duration: 90, text: 'PitStop brings three supplier checks into one board.' },
  { from: 406, duration: 78, text: 'Northstar arrives Friday.' },
  { from: 492, duration: 84, text: 'Stockroom can cover half the order.' },
  { from: 584, duration: 128, text: 'Paperline has the other half, but Thursday shipping costs $118.' },
  { from: 728, duration: 96, text: 'That’s $18 over your shipping limit.' },
  { from: 832, duration: 100, text: 'PitStop shows where a person can step in.' },
  { from: 940, duration: 120, text: 'Open the checkout and review the express option.' },
  { from: 1068, duration: 124, text: 'Decide whether to approve it and hand the task back.' },
  { from: 1208, duration: 130, text: 'With express approved, both suppliers cover the order by Thursday.' },
  { from: 1346, duration: 110, text: 'The split costs $198.' },
  { from: 1464, duration: 200, text: 'That’s $112 below the single-supplier quote in this example.' },
  { from: 1688, duration: 150, text: 'If you reject express, the sample offers the $310 fallback.' },
  { from: 1848, duration: 200, text: 'Either way, the team sees cost and delivery before anything is ordered.' },
  { from: 2078, duration: 140, text: 'Fewer supplier tabs to chase.' },
  { from: 2226, duration: 130, text: 'A clear point to step in, and a decision you can explain.' },
  { from: 2378, duration: 90, text: 'PitStop. See what the agents find, make the call,' },
  { from: 2472, duration: 72, text: 'and see how it changes the plan.' },
];

/** Capture-space centers, in CSS pixels, from public/captures/report.json. */
export const CURSORS = {
  takeTheWheel: { x: 1378, y: 456 },
  standard: { x: 731, y: 643 },
  express: { x: 731, y: 587 },
  confirm: { x: 1417, y: 697 },
} as const;

export const VOICE_SCRIPT = [
  {
    id: '01-deadline',
    start: '00:00:00,000',
    text: 'Your customer needs a hundred units by Thursday. Your usual supplier is out. Now someone has to find the stock and check what it’ll cost.',
  },
  {
    id: '02-quotes',
    start: '00:00:10,000',
    text: 'PitStop brings three supplier checks into one board. Northstar arrives Friday. Stockroom can cover half the order. Paperline has the other half, but Thursday shipping costs a hundred and eighteen dollars.',
  },
  {
    id: '03-decision',
    start: '00:00:24,000',
    text: 'That’s eighteen dollars over your shipping limit. PitStop shows where a person can step in. Open the checkout, review the express option, and decide whether to approve it and hand the task back.',
  },
  {
    id: '04-plan',
    start: '00:00:40,000',
    text: 'With express approved, Paperline and Stockroom can cover the full order by Thursday. The split costs a hundred and ninety-eight dollars. That’s a hundred and twelve below the single-supplier quote in this example.',
  },
  {
    id: '05-reject',
    start: '00:00:56,000',
    text: 'If you reject express shipping, the sample offers the three-hundred-and-ten-dollar fallback. Either way, your team sees the cost and delivery date before anything gets ordered.',
  },
  {
    id: '06-why',
    start: '00:01:09,000',
    text: 'For a small team, that means fewer supplier tabs to chase, a clear point to step in, and a decision you can explain to whoever owns the budget.',
  },
  {
    id: '07-end',
    start: '00:01:19,000',
    text: 'PitStop. See what the agents find, make the call, and see how it changes the plan.',
  },
];

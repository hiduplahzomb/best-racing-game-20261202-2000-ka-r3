// Neon Harbour GP — every number the game and its screens quote lives here.
export const GAME_TITLE = 'Neon Harbour GP';
export const TRACK_NAME = 'Dock 7 Circuit';
export const TOTAL_LAPS = 3;
export const CAR_COUNT = 6;
export const TOP_SPEED_KMH = 312;
export const CHECKPOINTS_PER_LAP = 8;
export const BOOST_PAD_COUNT = 3;
export const CORNER_COUNT = 14;
// World scale: 1 pixel = 0.5 metres. The Dock 7 centreline measures about
// 4736 px, which is 2.4 km. TRACK_LENGTH_KM is filled in by track.js.
export const METRES_PER_PIXEL = 0.5;
export const TRACK_HALF_WIDTH = 92;
export const COUNTDOWN_MS = 3000;
export const BOOST_MAX = 100;
export const BOOST_DRAIN_PER_SECOND = 55;
export const BOOST_REGEN_PER_SECOND = 7;
export const BOOST_TOP_SPEED_BONUS = 58;

// The six cars. The player is VOLT-7. Top speeds differ so the field races
// differently: the pink rival is fastest on straights, the amber one brakes
// latest into corners, the green one is the most consistent.
export const CARS = [
  { name: 'VOLT-7', driver: 'YOU', colour: '#ff2e63', dark: '#8f0f33', topSpeed: 312, accel: 96, grip: 1.0, skill: 1.0, player: true },
  { name: 'MAGENTA', driver: 'Rae Voss', colour: '#e040fb', dark: '#6d1a80', topSpeed: 306, accel: 92, grip: 0.99, skill: 0.97, player: false },
  { name: 'CYAN', driver: 'Iko Tan', colour: '#00e5ff', dark: '#0a6d80', topSpeed: 301, accel: 94, grip: 1.02, skill: 0.96, player: false },
  { name: 'AMBER', driver: 'Dara Quinn', colour: '#ffb300', dark: '#7a5200', topSpeed: 298, accel: 90, grip: 0.98, skill: 0.95, player: false },
  { name: 'LIME', driver: 'Bo Marek', colour: '#76ff03', dark: '#3d7a00', topSpeed: 292, accel: 88, grip: 1.0, skill: 0.93, player: false },
  { name: 'GHOST', driver: 'Nia Sol', colour: '#e8edf5', dark: '#5a6472', topSpeed: 284, accel: 86, grip: 1.03, skill: 0.91, player: false },
];

export function formatTime(ms) {
  if (ms == null || !isFinite(ms)) return '—';
  const total = Math.max(0, ms);
  const m = Math.floor(total / 60000);
  const s = Math.floor((total % 60000) / 1000);
  const milli = Math.floor(total % 1000);
  return m + ':' + String(s).padStart(2, '0') + '.' + String(milli).padStart(3, '0');
}

export function formatGap(ms) {
  if (ms == null || !isFinite(ms)) return 'LEADER';
  return (ms >= 0 ? '+' : '-') + (Math.abs(ms) / 1000).toFixed(3);
}

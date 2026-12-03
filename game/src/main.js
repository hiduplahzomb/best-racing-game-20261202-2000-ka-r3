// Neon Harbour GP — main loop. Owns the race state machine (menu, countdown,
// racing, paused, finished), keyboard and mouse input, the HUD, and the
// results table. Physics lives in physics.js, rivals in ai.js, drawing in
// render.js, sound in audio.js, staged screenshots in shots.js.
import { BOOST_MAX, CARS, COUNTDOWN_MS, TOTAL_LAPS, TRACK_NAME, formatGap, formatTime } from './config.js';
import { TRACK_LENGTH_KM } from './track.js';
import { collideCars, createCar, raceOrder, updateCar } from './physics.js';
import { driveAi } from './ai.js';
import { createSoundEngine } from './audio.js';
import { drawScene } from './render.js';
import { kmhOf, shotParam, stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const sound = createSoundEngine();

const state = {
  phase: 'menu', // menu | countdown | racing | paused | finished
  cars: [],
  raceTimeMs: 0,
  countdownLeft: COUNTDOWN_MS,
  lastCount: 4,
  message: '',
  messageSmall: false,
  frozen: false,
  playerLap: 1,
  playerCheckpoint: 0,
  lastCheckpoint: 0,
  lastPad: false,
  resultsShown: false,
  autopilot: false,
};

const keys = {};
const input = { throttle: false, brake: false, steer: 0, boost: false };

function buildGrid() {
  state.cars = CARS.map((spec, i) => createCar(spec, i));
  state.raceTimeMs = 0;
  state.countdownLeft = COUNTDOWN_MS;
  state.lastCount = 4;
  state.playerLap = 1;
  state.playerCheckpoint = 0;
  state.lastCheckpoint = 0;
  state.resultsShown = false;
  for (const car of state.cars) {
    car.lapStart = 0;
    car.lapTimes = [];
    car.bestLap = null;
  }
}

function startRace() {
  buildGrid();
  state.phase = 'countdown';
  state.message = '3';
  state.messageSmall = false;
  hideOverlays();
  sound.unlock();
  sound.countdown(false);
}

function hideOverlays() {
  document.getElementById('menu').classList.add('hidden');
  document.getElementById('results').classList.add('hidden');
  document.getElementById('pause').classList.add('hidden');
}

function showResults() {
  state.phase = 'finished';
  const order = raceOrder(state.cars);
  const player = state.cars.find((c) => c.player);
  const place = order.indexOf(player) + 1;
  document.getElementById('results-title').textContent =
    place === 1 ? 'YOU WIN — DOCK 7 CHAMPION' : 'RACE COMPLETE — P' + place + '/6';
  document.getElementById('results-line').innerHTML =
    '3 LAPS &middot; 2.4 KM &middot; YOUR TIME ' + formatTime(player.finishTime) +
    ' &middot; BEST LAP ' + formatTime(player.bestLap);
  const rows = order.map((car, i) => {
    const gap = i === 0 ? '—' : formatGap((car.finishTime ?? 0) - (order[0].finishTime ?? 0));
    return '<tr class="' + (car.player ? 'me' : '') + '"><td>P' + (i + 1) + '</td><td>' +
      car.name + ' &middot; ' + car.driver + '</td><td>' + formatTime(car.finishTime) +
      '</td><td>' + gap + '</td><td>' + formatTime(car.bestLap) + '</td></tr>';
  }).join('');
  document.getElementById('results-table').innerHTML =
    '<tr><th>POS</th><th>DRIVER</th><th>TOTAL</th><th>GAP</th><th>BEST LAP</th></tr>' + rows;
  document.getElementById('results').classList.remove('hidden');
  sound.finish();
  state.resultsShown = true;
}

function readInput() {
  input.throttle = !!(keys['KeyW'] || keys['ArrowUp']);
  input.brake = !!(keys['KeyS'] || keys['ArrowDown']);
  input.steer = (keys['KeyA'] || keys['ArrowLeft'] ? -1 : 0) + (keys['KeyD'] || keys['ArrowRight'] ? 1 : 0);
  input.boost = !!keys['Space'];
}

function updateHud() {
  const player = state.cars.find((c) => c.player);
  if (!player) return;
  const order = raceOrder(state.cars);
  const place = order.indexOf(player) + 1;
  const leader = order[0];
  document.getElementById('lap').textContent = 'LAP ' + Math.min(player.lap, TOTAL_LAPS) + '/' + TOTAL_LAPS;
  document.getElementById('race-time').textContent = 'TIME ' + formatTime(state.raceTimeMs);
  document.getElementById('lap-time').textContent = 'LAP ' + formatTime(state.raceTimeMs - player.lapStart);
  document.getElementById('best-lap').textContent = 'BEST ' + formatTime(player.bestLap);
  document.getElementById('position').textContent = 'P' + place + '/' + state.cars.length;
  document.getElementById('gap').textContent = 'GAP ' + (place === 1 ? 'LEADER' : formatGap((leader.totalProgress - player.totalProgress) * 9));
  document.getElementById('checkpoint').textContent = 'CHECKPOINT ' + player.checkpoint + '/8';
  document.getElementById('speed').textContent = String(Math.round(kmhOf(player)));
  document.getElementById('boost-fill').style.width = Math.round((player.boost / BOOST_MAX) * 100) + '%';
  const msg = document.getElementById('center-message');
  msg.textContent = state.message;
  msg.classList.toggle('small', state.messageSmall);
  if (player.wrongWay && state.phase === 'racing') {
    msg.textContent = 'WRONG WAY';
    msg.classList.add('small');
  }
  if (player.offTrack && state.phase === 'racing' && !player.wrongWay) {
    msg.textContent = 'OFF TRACK — SLOW';
    msg.classList.add('small');
  }
}

let lastNow = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastNow) / 1000);
  lastNow = now;
  if (!state.frozen) tick(dt);
  drawScene(ctx, state, now);
  updateHud();
  requestAnimationFrame(frame);
}

function tick(dt) {
  const player = state.cars.find((c) => c.player);
  if (state.phase === 'countdown') {
    state.countdownLeft -= dt * 1000;
    const n = Math.ceil(state.countdownLeft / 1000);
    if (n !== state.lastCount && n > 0) {
      state.lastCount = n;
      state.message = String(n);
      sound.countdown(false);
    }
    if (state.countdownLeft <= 0) {
      state.phase = 'racing';
      state.message = 'GO!';
      state.messageSmall = false;
      sound.countdown(true);
      setTimeout(() => { if (state.phase === 'racing') state.message = ''; }, 700);
    }
    return;
  }
  if (state.phase !== 'racing') return;
  state.raceTimeMs += dt * 1000;
  readInput();
  for (const car of state.cars) {
    if (car.finished) continue;
    const inp = car.player ? (state.autopilot ? driveAi(car, car, dt) : input) : driveAi(car, player, dt);
    const beforeCp = car.checkpoint;
    const beforePad = car.boostPad;
    updateCar(car, inp, dt, state.raceTimeMs);
    if (car.player) {
      if (car.checkpoint !== beforeCp) {
        sound.checkpoint();
        if (car.checkpoint === 0) {
          state.message = car.lap >= TOTAL_LAPS ? 'FINAL LAP' : 'LAP ' + car.lap;
          state.messageSmall = true;
          sound.lap();
          setTimeout(() => { state.message = ''; }, 1200);
        }
      }
      if (car.boostPad && !beforePad) sound.boostPad();
    }
  }
  collideCars(state.cars);
  sound.setEngine(kmhOf(player), player.boosting);
  if (player.finished && !state.resultsShown) {
    // Let the player roll past the line, then show the table.
    setTimeout(() => { if (state.phase === 'racing') showResults(); }, 900);
  }
  // The race ends for the table once every car has finished.
  if (state.cars.every((c) => c.finished) && !state.resultsShown) showResults();
}

window.addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  keys[e.code] = true;
  if (e.code === 'Enter' && state.phase === 'menu') startRace();
  if (e.code === 'KeyR' && (state.phase === 'racing' || state.phase === 'paused' || state.phase === 'finished')) startRace();
  if (e.code === 'KeyP') {
    if (state.phase === 'racing') {
      state.phase = 'paused';
      document.getElementById('pause').classList.remove('hidden');
    } else if (state.phase === 'paused') {
      state.phase = 'racing';
      document.getElementById('pause').classList.add('hidden');
    }
  }
  if (e.code === 'KeyM') sound.toggleMute();
  if (e.code === 'KeyG' && state.phase === 'racing') {
    state.autopilot = !state.autopilot;
    state.message = state.autopilot ? 'AUTOPILOT ON' : '';
    state.messageSmall = true;
  }
});
window.addEventListener('keyup', (e) => { keys[e.code] = false; });
document.getElementById('start-button').addEventListener('click', startRace);
document.getElementById('restart-button').addEventListener('click', startRace);
canvas.addEventListener('click', () => sound.unlock());

// Track facts in the footer, computed from the real centreline.
document.getElementById('track-name').textContent =
  'NEON HARBOUR GP · ' + TRACK_NAME.toUpperCase() + ' · ' + TRACK_LENGTH_KM.toFixed(1) +
  ' KM · 6 CARS · 3 LAPS';

buildGrid();
window.__game = state; // live state for testing and demo tools
const shot = shotParam();
if (shot) {
  stageShot(state, shot);
  if (shot === 'results') showResults();
  hideOverlays();
  if (shot === 'results') document.getElementById('results').classList.remove('hidden');
  if (shot === 'start' || shot === 'cover' || shot === 'hairpin') {
    document.getElementById('menu').classList.add('hidden');
  }
  if (shot === 'title') {
    // Title screen: the menu stays up over the grid, unlike race shots.
    document.getElementById('menu').classList.remove('hidden');
  }
}
requestAnimationFrame(frame);

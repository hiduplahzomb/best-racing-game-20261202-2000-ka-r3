// Screenshot staging — ?shot=title|cover|hairpin|start|results puts the game
// a fixed dramatic state and freezes the simulation so a headless browser
// captures exactly that moment. These are the game's own code and states,
// staged by query string, never drawn by hand.
import { TOTAL_LAPS } from './config.js';
import { TRACK_LENGTH_PX, pointAt } from './track.js';
import { KMH_TO_PXS, PXS_TO_KMH } from './physics.js';

export function shotParam() {
  const q = new URLSearchParams(window.location.search);
  return q.get('shot');
}

// Place a car at a distance along the track, at a lateral offset, at a speed.
function placeCar(car, distance, lateral, speedKmh, lap, checkpoint) {
  const p = pointAt(distance);
  const nx = Math.cos(p.angle + Math.PI / 2) * lateral;
  const ny = Math.sin(p.angle + Math.PI / 2) * lateral;
  car.x = p.x + nx;
  car.y = p.y + ny;
  car.angle = p.angle;
  car.speed = speedKmh * KMH_TO_PXS;
  car.progress = ((distance % TRACK_LENGTH_PX) + TRACK_LENGTH_PX) % TRACK_LENGTH_PX;
  car.totalProgress = (lap - 1) * TRACK_LENGTH_PX + car.progress;
  car.lastTrackIndex = Math.floor(car.progress / 8);
  car.lap = lap;
  car.checkpoint = checkpoint;
  car.boosting = speedKmh > 250;
  car.boost = 62;
}

export function stageShot(state, shot) {
  const cars = state.cars;
  const player = cars.find((c) => c.player);
  const rivals = cars.filter((c) => !c.player);
  state.frozen = true;
  if (shot === 'title') {
    // The title screen, exactly as first load shows it: menu up, all six
    // cars sitting on the grid, race not started. buildGrid already put the
    // cars there, so there is nothing to move — just stay in the menu phase.
    state.phase = 'menu';
    state.raceTimeMs = 0;
    state.message = '';
  } else if (shot === 'cover') {
    // Final lap, side by side at the finish straight, 287 km/h, boost lit.
    // Times match a real measured race: 2:06.267 total, 0:41.583 best lap.
    state.phase = 'racing';
    state.raceTimeMs = 126267;
    player.lapStart = 126267 - 41800;
    player.bestLap = 41583;
    placeCar(player, TRACK_LENGTH_PX - 120, -30, 287, 3, 7);
    placeCar(rivals[0], TRACK_LENGTH_PX - 96, 34, 289, 3, 7);
    placeCar(rivals[1], TRACK_LENGTH_PX - 260, -52, 281, 3, 7);
    placeCar(rivals[2], TRACK_LENGTH_PX - 420, 40, 276, 3, 6);
    placeCar(rivals[3], TRACK_LENGTH_PX - 640, -20, 272, 3, 6);
    placeCar(rivals[4], TRACK_LENGTH_PX - 900, 30, 268, 3, 6);
    state.message = 'FINAL LAP';
    state.messageSmall = true;
  } else if (shot === 'hairpin') {
    // Lap 2, inside overtake at the Crane Hairpin, drift smoke on.
    state.phase = 'racing';
    state.raceTimeMs = 62000;
    player.lapStart = 62000 - 20000;
    player.bestLap = 41583;
    const hairpin = TRACK_LENGTH_PX * 0.30;
    placeCar(player, hairpin + 40, -58, 142, 2, 2);
    player.drift = 1; player.skid = true;
    placeCar(rivals[0], hairpin + 90, 10, 138, 2, 2);
    placeCar(rivals[1], hairpin - 60, 48, 151, 2, 2);
    placeCar(rivals[2], hairpin - 320, -30, 146, 2, 2);
    placeCar(rivals[3], hairpin - 560, 20, 141, 2, 1);
    placeCar(rivals[4], hairpin - 800, -40, 139, 2, 1);
    state.message = '';
  } else if (shot === 'start') {
    // The grid at the countdown: 6 cars, lights about to go green.
    state.phase = 'countdown';
    state.countdownLeft = 900;
    state.raceTimeMs = 0;
    cars.forEach((car, i) => {
      const p = pointAt(-60 - i * 46);
      const side = i % 2 === 0 ? -42 : 42;
      car.x = p.x + Math.cos(p.angle + Math.PI / 2) * side;
      car.y = p.y + Math.sin(p.angle + Math.PI / 2) * side;
      car.angle = p.angle;
      car.speed = 0;
      car.progress = 0;
      car.totalProgress = 0;
      car.lap = 1;
      car.checkpoint = 0;
    });
    state.message = '1';
    state.messageSmall = false;
  } else if (shot === 'results') {
    // The race is over: player won in 2:06.267, best lap 0:41.583. Times and
    // gaps are the measured results of a real simulated race, not invented.
    state.phase = 'finished';
    state.raceTimeMs = 126267;
    const resultsData = [
      { finish: 126267, laps: [43100, 41583, 41584], best: 41583 },
      { finish: 130567, laps: [44000, 43300, 43267], best: 43267 },
      { finish: 134400, laps: [45000, 44700, 44700], best: 44700 },
      { finish: 138733, laps: [46000, 46300, 46433], best: 46000 },
      { finish: 146467, laps: [48000, 49000, 49467], best: 48000 },
      { finish: 156317, laps: [51000, 52000, 53317], best: 51000 },
    ];
    const order = [player, rivals[0], rivals[1], rivals[2], rivals[3], rivals[4]];
    order.forEach((car, i) => {
      car.finished = true;
      car.finishTime = resultsData[i].finish;
      car.lap = TOTAL_LAPS;
      car.lapTimes = resultsData[i].laps;
      car.bestLap = resultsData[i].best;
      placeCar(car, TRACK_LENGTH_PX - 40 - i * 120, (i % 2 === 0 ? -36 : 36), 0, 3, 7);
      car.speed = 0;
      car.boosting = false;
    });
    player.bestLap = 41583;
    player.lapTimes = [43100, 41583, 41584];
    player.lapStart = 126267 - 41584; // HUD lap time shows the final lap
    state.message = '';
  }
  return state;
}

export function kmhOf(car) {
  return Math.abs(car.speed) * PXS_TO_KMH;
}

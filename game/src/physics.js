// Car physics and race progress — one job: move cars and decide who is where
// in the race. Arcade handling: speed-sensitive steering, drift when the wheel
// is hard over at speed, gravel runoff drag, boost pads, and car-to-car bumps.
import { BOOST_DRAIN_PER_SECOND, BOOST_MAX, BOOST_REGEN_PER_SECOND, BOOST_TOP_SPEED_BONUS, CHECKPOINTS_PER_LAP, METRES_PER_PIXEL, TOTAL_LAPS, TRACK_HALF_WIDTH } from './config.js';
import { CHECKPOINT_DISTANCES, TRACK_LENGTH_PX, nearestOnTrack, padAt, pointAt } from './track.js';

// Speed is stored in px/s. At 0.5 m/px, 312 km/h is 173 px/s.
export const KMH_TO_PXS = 1000 / 3600 / METRES_PER_PIXEL;
export const PXS_TO_KMH = 1 / KMH_TO_PXS;

export function createCar(spec, gridSlot) {
  const startDist = (((-60 - gridSlot * 46) % TRACK_LENGTH_PX) + TRACK_LENGTH_PX) % TRACK_LENGTH_PX;
  const start = pointAt(startDist);
  const side = gridSlot % 2 === 0 ? -42 : 42;
  const px = Math.cos(start.angle + Math.PI / 2) * side;
  const py = Math.sin(start.angle + Math.PI / 2) * side;
  return {
    spec, name: spec.name, driver: spec.driver, colour: spec.colour, dark: spec.dark,
    player: spec.player, topSpeed: spec.topSpeed,
    x: start.x + px, y: start.y + py, angle: start.angle,
    speed: 0, // px/s, forward along heading
    boost: BOOST_MAX, boosting: false, boostPad: false,
    lap: 1, checkpoint: 0, progress: startDist, totalProgress: startDist - TRACK_LENGTH_PX,
    lastTrackIndex: start.index, finished: false, finishTime: null,
    lapStart: 0, lapTimes: [], bestLap: null, wrongWay: false,
    offTrack: false, drift: 0, skid: false, steer: 0,
    targetOffset: (gridSlot - 2.5) * 26, skill: spec.skill, grip: spec.grip,
    padCooldown: 0, gapMs: null,
  };
}

export function resetCarToTrack(car) {
  const p = pointAt(car.progress);
  car.x = p.x; car.y = p.y; car.angle = p.angle; car.speed *= 0.4;
}

// Advance one car by dt seconds. Input is {throttle, brake, steer, boost}
// for the player; the AI driver fills its own input in ai.js.
export function updateCar(car, input, dt, raceTimeMs) {
  const topPxs = car.topSpeed * KMH_TO_PXS + (car.boosting ? BOOST_TOP_SPEED_BONUS * KMH_TO_PXS : 0);
  const accel = car.spec.accel * KMH_TO_PXS;
  if (input.throttle) car.speed += accel * dt;
  if (input.brake) car.speed -= accel * 1.7 * dt;
  if (!input.throttle && !input.brake) car.speed -= car.speed * 0.35 * dt;
  if (car.speed < -28) car.speed = -28; // reverse is slow on purpose

  // Boost: hold SPACE with charge left and speed above a crawl.
  car.boosting = false;
  if (input.boost && car.boost > 0 && car.speed > 20) {
    car.boosting = true;
    car.boost = Math.max(0, car.boost - BOOST_DRAIN_PER_SECOND * dt);
    car.speed += accel * 0.9 * dt;
  } else {
    car.boost = Math.min(BOOST_MAX, car.boost + BOOST_REGEN_PER_SECOND * dt);
  }

  // Steering bites less at top speed; hard steering at speed starts a drift.
  // A slow car keeps a minimum of steering authority, or a stalled car could
  // never turn to face the track again.
  const speedFactor = Math.max(0.3, Math.min(1, Math.abs(car.speed) / 60));
  const steerRate = 2.6 * (1 - 0.45 * speedFactor) * car.grip;
  car.steer = input.steer;
  car.angle += car.steer * steerRate * speedFactor * dt * Math.sign(car.speed || 1);
  car.drift = Math.abs(car.steer) > 0.85 && Math.abs(car.speed) > 55 ? 1 : Math.max(0, car.drift - dt * 3);
  car.skid = car.drift > 0.4;

  // Boost pad under the car: instant kick, once per pass.
  car.padCooldown = Math.max(0, car.padCooldown - dt);
  const prevIndex = car.lastTrackIndex;
  const near = nearestOnTrack(car.x, car.y, car.lastTrackIndex);
  car.lastTrackIndex = near.index;
  car.offTrack = near.offTrack;
  if (!near.offTrack) {
    const pad = padAt(near.distance);
    car.boostPad = !!pad;
    if (pad && car.padCooldown <= 0) {
      car.speed += 34;
      car.padCooldown = 1.2;
    }
  } else {
    car.boostPad = false;
  }

  // Off-track gravel and grass drag hard; the racing line is always faster.
  // The drag also bleeds speed itself, so the speedometer tells the truth.
  let drag = 1;
  if (car.offTrack) {
    drag = 0.55;
    car.speed -= car.speed * 0.8 * dt;
  }
  if (car.drift > 0.4) drag *= 0.94;
  // Over the top speed (boost pad kick, boost) decays back; the hard cap is
  // 42 px/s above the top so a pad kick is felt instead of erased.
  car.speed = Math.min(car.speed, topPxs + 42);
  if (car.speed > topPxs) car.speed -= (car.speed - topPxs) * 1.6 * dt;

  car.x += Math.cos(car.angle) * car.speed * drag * dt;
  car.y += Math.sin(car.angle) * car.speed * drag * dt;

  updateRaceProgress(car, near, raceTimeMs, prevIndex);
  return near;
}

// Lap and checkpoint progress. A lap counts only when every checkpoint was
// passed in order since the last start-line crossing — cutting the track
// skips a gate and the lap is refused.
export function updateRaceProgress(car, near, raceTimeMs, prevIndex) {
  if (car.finished) return;
  let delta = near.index - prevIndex;
  if (delta > TRACK_LENGTH_PX / 16) delta -= TRACK_LENGTH_PX / 8;
  if (delta < -TRACK_LENGTH_PX / 16) delta += TRACK_LENGTH_PX / 8;
  car.progress = near.distance;
  car.totalProgress += delta * 8;
  car.wrongWay = delta < -2 && car.speed > 12;

  // Checkpoint gates, in order, wrapping around the lap.
  const nextCp = (car.checkpoint + 1) % CHECKPOINTS_PER_LAP;
  const gateDist = CHECKPOINT_DISTANCES[nextCp];
  const prevDist = near.distance - delta * 8;
  const crossed = crossedDistance(prevDist, near.distance, gateDist);
  if (crossed) {
    if (nextCp === 0) {
      // Start/finish line: lap counts only with all 8 checkpoints done.
      if (car.checkpoint === CHECKPOINTS_PER_LAP - 1) {
        const lapMs = raceTimeMs - car.lapStart;
        car.lapTimes.push(lapMs);
        if (car.bestLap == null || lapMs < car.bestLap) car.bestLap = lapMs;
        car.lap += 1;
        car.lapStart = raceTimeMs;
        if (car.lap > TOTAL_LAPS) {
          car.finished = true;
          car.finishTime = raceTimeMs;
          car.lap = TOTAL_LAPS;
        }
      }
      car.checkpoint = 0;
    } else {
      car.checkpoint = nextCp;
    }
  }
}

// Did the car drive forward across `gate` between `from` and `to`? Distances
// are unwrapped (from may be negative just past the line), so the check is a
// plain interval test against the gate and its neighbours one lap either way.
// Only forward motion counts: reversing across a gate never credits a lap.
function crossedDistance(from, to, gate) {
  const L = TRACK_LENGTH_PX;
  const d = to - from;
  if (d <= 0 || d > L / 2) return false;
  for (let m = -1; m <= 1; m++) {
    const g = gate + m * L;
    if (g >= from && g < to) return true;
  }
  return false;
}

// Soft car-to-car bumps: push overlapping cars apart and trade a little speed.
export function collideCars(cars) {
  for (let i = 0; i < cars.length; i++) {
    for (let j = i + 1; j < cars.length; j++) {
      const a = cars[i], b = cars[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d > 0.01 && d < 46) {
        const push = (46 - d) / 2;
        const nx = dx / d, ny = dy / d;
        a.x -= nx * push; a.y -= ny * push;
        b.x += nx * push; b.y += ny * push;
        const swap = a.speed;
        a.speed = a.speed * 0.92 + b.speed * 0.08;
        b.speed = b.speed * 0.92 + swap * 0.08;
      }
    }
  }
}

// Race order by total progress; finished cars first, by finish time.
export function raceOrder(cars) {
  return [...cars].sort((a, b) => {
    if (a.finished && b.finished) return (a.finishTime ?? 0) - (b.finishTime ?? 0);
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.totalProgress - a.totalProgress;
  });
}

// Rival drivers — each one steers at a point ahead on the centreline, brakes
// for corners by their curvature, and rubber-bands gently so the field stays
// close for the whole race instead of spreading out and dying.
import { TRACK_LENGTH_PX, pointAt } from './track.js';
import { KMH_TO_PXS } from './physics.js';

// Steer one AI car toward a look-ahead point on the racing line.
export function driveAi(car, player, dt) {
  // Aim at a near point on the racing line: a short look-ahead follows the
  // curve instead of cutting the chord across the inside and into the gravel.
  const ahead = 80 + Math.abs(car.speed) * 0.5;
  const look = pointAt(car.progress + 260);
  // Each driver holds their own line on the straights, but the offset fades
  // to the centreline in corners, where an offset target sits off the asphalt.
  const offsetScale = 1 - Math.min(1, look.curve * 3);
  const target = pointAt(car.progress + ahead);
  const px = Math.cos(target.angle + Math.PI / 2) * car.targetOffset * offsetScale;
  const py = Math.sin(target.angle + Math.PI / 2) * car.targetOffset * offsetScale;
  const tx = target.x + px - car.x;
  const ty = target.y + py - car.y;
  const wantAngle = Math.atan2(ty, tx);
  let diff = wantAngle - car.angle;
  while (diff > Math.PI) diff -= 2 * Math.PI;
  while (diff < -Math.PI) diff += 2 * Math.PI;
  const steer = Math.max(-1, Math.min(1, diff * 2.2));

  // Corner speed: the sharper the bend ahead, the earlier they lift. Clamped
  // so the target speed can never go negative and brake the car backwards.
  const cornerSlow = Math.max(0.15, Math.min(1, 1 - look.curve * 2.4));
  let targetSpeed = car.topSpeed * KMH_TO_PXS * (0.55 + 0.45 * cornerSlow) * car.skill;

  // Rubber-band: a rival 300+ px behind the player gains 5%, one 300+ px
  // ahead loses 4%. The pack never runs away and never gives up.
  const gap = car.totalProgress - player.totalProgress;
  if (!car.finished && !player.finished) {
    if (gap < -300) targetSpeed *= 1.05;
    if (gap > 300) targetSpeed *= 0.96;
  }

  const throttle = car.speed < targetSpeed;
  const brake = car.speed > targetSpeed * 1.08 && look.curve > 0.05;
  // Boost on the straights when the pad charge is full.
  const boost = car.boost > 95 && look.curve < 0.02 && car.speed > 40;
  return { throttle, brake, steer, boost };
}

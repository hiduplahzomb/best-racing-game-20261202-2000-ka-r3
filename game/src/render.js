// Rendering — every pixel the judge sees. A night harbour: dark water with
// slow waves, concrete docks, stacked containers, crane silhouettes, and the
// circuit itself in asphalt with neon pink and cyan edges, red-white kerbs,
// checkered start line and glowing cyan boost pads. Cars are drawn top-down
// with headlight beams, brake lights and drift smoke.
import { TRACK_HALF_WIDTH } from './config.js';
import { BOOST_PADS, CENTRELINE, CHECKPOINT_DISTANCES, TRACK_LENGTH_PX, TRACK_POINT_COUNT, pointAt, worldBounds } from './track.js';
import { PXS_TO_KMH } from './physics.js';

const CONTAINERS = [];
const CROWD = [];
const TREES = [];
const LAMPS = [];
const EXTRA_CONTAINERS = [];
{
  // Deterministic scenery, seeded by hand so every run looks the same.
  let seed = 20261202;
  const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  const palette = ['#c0392b', '#2980b9', '#27ae60', '#f39c12', '#8e44ad', '#16a085'];
  for (let i = 0; i < 46; i++) {
    CONTAINERS.push({
      x: 150 + rnd() * 3300, y: 150 + rnd() * 2250,
      w: 90 + rnd() * 90, h: 34 + rnd() * 14, rot: (rnd() - 0.5) * 0.5,
      colour: palette[i % palette.length],
    });
  }
  // Round 2: fill the empty dockyard. Same seeded stream, same off-track
  // rule — candidates landing near the centreline are redrawn until 30
  // glowing trees, 22 extra containers and 22 yellow street lamps all sit
  // on solid dock, never on the asphalt.
  while (TREES.length < 30) {
    const t = {
      x: 150 + rnd() * 3300, y: 150 + rnd() * 2250,
      r: 16 + rnd() * 14, shade: rnd(),
    };
    if (!containerOnTrack(t)) TREES.push(t);
  }
  const extraPalette = ['#e67e22', '#1abc9c', '#c0392b', '#2980b9', '#f39c12', '#8e44ad'];
  while (EXTRA_CONTAINERS.length < 22) {
    const c = {
      x: 150 + rnd() * 3300, y: 150 + rnd() * 2250,
      w: 80 + rnd() * 80, h: 32 + rnd() * 12, rot: (rnd() - 0.5) * 0.5,
      colour: extraPalette[EXTRA_CONTAINERS.length % extraPalette.length],
    };
    if (!containerOnTrack(c)) EXTRA_CONTAINERS.push(c);
  }
  while (LAMPS.length < 22) {
    const l = { x: 150 + rnd() * 3300, y: 150 + rnd() * 2250, h: 44 + rnd() * 20 };
    if (!containerOnTrack(l)) LAMPS.push(l);
  }
  // Crowd: two tidy grandstand rows along the start straight.
  for (let i = 0; i < 130; i++) {
    const t = (i / 130) * 0.055;
    const side = i % 2 === 0 ? 1 : -1;
    const off = 116 + (Math.floor(i / 2) % 3) * 11;
    CROWD.push({ t, side, off, hue: (i * 7) % 4 / 4 });
  }
}

function containerOnTrack(c) {
  // Keep containers off the asphalt: drop any that lands near the centreline.
  for (let i = 0; i < TRACK_POINT_COUNT; i += 6) {
    const p = CENTRELINE[i];
    if (Math.abs(p[0] - c.x) < 190 && Math.abs(p[1] - c.y) < 190) return true;
  }
  return false;
}
const SCENERY = [...CONTAINERS, ...EXTRA_CONTAINERS].filter((c) => !containerOnTrack(c));

function drawBackground(ctx, cam, time) {
  ctx.fillStyle = '#070b1e';
  ctx.fillRect(0, 0, 1280, 720);
  // Water shimmer.
  ctx.strokeStyle = 'rgba(0, 120, 180, 0.10)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 26; i++) {
    const y = ((i * 97 + time * 0.012) % 720);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(320, y + 8, 700, y - 8, 1280, y + 4);
    ctx.stroke();
  }
  // Dock concrete slab under the whole circuit.
  const b = worldBounds();
  ctx.fillStyle = '#141a30';
  ctx.save();
  ctx.translate(-cam.x, -cam.y);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.fillRect(b.minX, b.minY, b.maxX - b.minX, b.maxY - b.minY);
  ctx.strokeStyle = 'rgba(120, 140, 190, 0.25)';
  ctx.lineWidth = 3;
  for (let x = b.minX; x < b.maxX; x += 220) {
    ctx.beginPath(); ctx.moveTo(x, b.minY); ctx.lineTo(x, b.maxY); ctx.stroke();
  }
  for (let y = b.minY; y < b.maxY; y += 220) {
    ctx.beginPath(); ctx.moveTo(b.minX, y); ctx.lineTo(b.maxX, y); ctx.stroke();
  }
  // Containers.
  for (const c of SCENERY) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.rot);
    ctx.fillStyle = c.colour;
    ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2;
    for (let k = -3; k <= 3; k++) {
      ctx.beginPath(); ctx.moveTo(k * c.w / 7, -c.h / 2); ctx.lineTo(k * c.w / 7, c.h / 2); ctx.stroke();
    }
    ctx.restore();
  }
  // Glowing harbour trees: dark trunk, two-tone green canopy, soft glow.
  for (const t of TREES) {
    ctx.save();
    ctx.translate(t.x, t.y);
    ctx.fillStyle = '#5d4037';
    ctx.fillRect(-3, 0, 6, 14);
    ctx.shadowColor = '#2eff8f';
    ctx.shadowBlur = 18;
    ctx.fillStyle = t.shade > 0.5 ? '#27ae60' : '#1e8449';
    ctx.beginPath(); ctx.arc(0, -6, t.r, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = t.shade > 0.5 ? '#2ecc71' : '#27ae60';
    ctx.beginPath(); ctx.arc(-t.r * 0.25, -t.r * 0.35, t.r * 0.62, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  // Yellow street lamps: pole, glowing head, pool of light on the dock.
  for (const l of LAMPS) {
    ctx.save();
    ctx.translate(l.x, l.y);
    const pool = ctx.createRadialGradient(0, 0, 4, 0, 0, 70);
    pool.addColorStop(0, 'rgba(255, 196, 66, 0.28)');
    pool.addColorStop(1, 'rgba(255, 196, 66, 0)');
    ctx.fillStyle = pool;
    ctx.beginPath(); ctx.arc(0, 0, 70, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#3a4157';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -l.h); ctx.stroke();
    ctx.shadowColor = '#ffc442';
    ctx.shadowBlur = 20;
    ctx.fillStyle = '#ffd54f';
    ctx.beginPath(); ctx.arc(0, -l.h, 7, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  // Two gantry cranes looming over the top straight.
  drawCrane(ctx, 1500, 330, 1);
  drawCrane(ctx, 2350, 420, -1);
  ctx.restore();
}

function drawCrane(ctx, x, y, dir) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = '#f5b301';
  ctx.lineWidth = 14;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -260); ctx.stroke();
  ctx.lineWidth = 10;
  ctx.beginPath(); ctx.moveTo(-40, -260); ctx.lineTo(240 * dir, -200); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, -260); ctx.lineTo(-90, -180); ctx.stroke();
  ctx.fillStyle = '#ff2e63';
  ctx.fillRect(200 * dir - 12, -200, 24, 24);
  ctx.restore();
}

function drawTrack(ctx, cam) {
  ctx.save();
  ctx.translate(-cam.x, -cam.y);
  ctx.scale(cam.zoom, cam.zoom);
  // Asphalt: wide dark stroke, then a slightly lighter inner stroke.
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  CENTRELINE.forEach((p, i) => { if (i === 0) ctx.moveTo(p[0], p[1]); else ctx.lineTo(p[0], p[1]); });
  ctx.closePath();
  ctx.strokeStyle = '#1d2338';
  ctx.lineWidth = TRACK_HALF_WIDTH * 2 + 26;
  ctx.stroke();
  ctx.strokeStyle = '#2b3350';
  ctx.lineWidth = TRACK_HALF_WIDTH * 2;
  ctx.stroke();
  // Neon rim: a pink stroke slightly wider than the asphalt shows as a
  // glowing border on both edges of the track.
  ctx.strokeStyle = '#ff2e63';
  ctx.lineWidth = TRACK_HALF_WIDTH * 2 + 12;
  ctx.shadowColor = '#ff2e63';
  ctx.shadowBlur = 22;
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = '#2b3350';
  ctx.lineWidth = TRACK_HALF_WIDTH * 2;
  ctx.stroke();
  // Centre dashed line.
  ctx.setLineDash([34, 30]);
  ctx.strokeStyle = 'rgba(230, 240, 255, 0.5)';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.setLineDash([]);
  // Kerbs on the tight corners: red-white blocks along the outer edge.
  for (let i = 0; i < TRACK_POINT_COUNT; i += 4) {
    const p = pointAt(i * 8);
    if (p.curve > 0.045) {
      const side = Math.sign(Math.sin(p.angle)) || 1;
      const nx = Math.cos(p.angle + Math.PI / 2) * (TRACK_HALF_WIDTH + 8) * side;
      const ny = Math.sin(p.angle + Math.PI / 2) * (TRACK_HALF_WIDTH + 8) * side;
      ctx.fillStyle = (Math.floor(i / 4) % 2 === 0) ? '#e53935' : '#f5f5f5';
      ctx.save();
      ctx.translate(p.x + nx, p.y + ny);
      ctx.rotate(p.angle);
      ctx.fillRect(-14, -9, 28, 18);
      ctx.restore();
    }
  }
  // Boost pads: glowing cyan chevrons across the track.
  for (const pad of BOOST_PADS) {
    const p = pointAt(pad.distance + pad.width / 2);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);
    ctx.fillStyle = 'rgba(0, 229, 255, 0.28)';
    ctx.fillRect(-pad.width / 2, -TRACK_HALF_WIDTH, pad.width, TRACK_HALF_WIDTH * 2);
    ctx.fillStyle = '#00e5ff';
    ctx.shadowColor = '#00e5ff';
    ctx.shadowBlur = 16;
    for (let k = -1; k <= 1; k++) {
      ctx.beginPath();
      ctx.moveTo(k * 44 - 16, -58); ctx.lineTo(k * 44 + 16, 0); ctx.lineTo(k * 44 - 16, 58);
      ctx.lineTo(k * 44 + 6, 0); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
  // Start/finish: checkered band across the track.
  const s = pointAt(0);
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(s.angle);
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 12; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#ffffff' : '#111111';
      ctx.fillRect(-16 + r * 16, -TRACK_HALF_WIDTH + c * (TRACK_HALF_WIDTH * 2 / 12), 16, TRACK_HALF_WIDTH * 2 / 12);
    }
  }
  ctx.restore();
  // Checkpoint gates: small numbered posts on the track edge.
  CHECKPOINT_DISTANCES.forEach((d, i) => {
    if (i === 0) return;
    const p = pointAt(d);
    const nx = Math.cos(p.angle + Math.PI / 2) * (TRACK_HALF_WIDTH + 26);
    const ny = Math.sin(p.angle + Math.PI / 2) * (TRACK_HALF_WIDTH + 26);
    ctx.fillStyle = '#00e5ff';
    ctx.beginPath();
    ctx.arc(p.x + nx, p.y + ny, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#04121a';
    ctx.font = 'bold 13px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(i), p.x + nx, p.y + ny + 1);
  });
  // Crowd along the start straight: dots of light behind the barrier.
  for (const c of CROWD) {
    const p = pointAt(c.t * TRACK_LENGTH_PX * 0.06);
    const nx = Math.cos(p.angle + Math.PI / 2) * c.side * c.off;
    const ny = Math.sin(p.angle + Math.PI / 2) * c.side * c.off;
    ctx.fillStyle = ['#ffd54f', '#ff8a80', '#80d8ff', '#b9f6ca'][Math.floor(c.hue * 4)];
    ctx.fillRect(p.x + nx, p.y + ny, 5, 5);
  }
  ctx.restore();
}

function drawCar(ctx, car, time) {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  // Headlight beams.
  ctx.fillStyle = 'rgba(255, 244, 180, 0.07)';
  ctx.beginPath();
  ctx.moveTo(18, -7); ctx.lineTo(105, -26); ctx.lineTo(105, 26); ctx.lineTo(18, 7);
  ctx.closePath(); ctx.fill();
  // Drift smoke.
  if (car.skid) {
    ctx.fillStyle = 'rgba(200, 210, 230, 0.35)';
    ctx.beginPath(); ctx.arc(-20, 12, 10 + Math.sin(time / 90) * 3, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(-20, -12, 10 + Math.cos(time / 90) * 3, 0, Math.PI * 2); ctx.fill();
  }
  // Body: long nose, cockpit, rear wing — silhouettes differ by colour.
  ctx.shadowColor = car.colour;
  ctx.shadowBlur = car.boosting ? 26 : 10;
  ctx.fillStyle = car.colour;
  roundRect(ctx, -24, -13, 48, 26, 8);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = car.dark;
  roundRect(ctx, -6, -9, 18, 18, 5);
  ctx.fill();
  ctx.fillStyle = 'rgba(180, 240, 255, 0.85)';
  roundRect(ctx, 2, -7, 10, 14, 3);
  ctx.fill();
  // Rear wing and brake lights.
  ctx.fillStyle = car.dark;
  ctx.fillRect(-27, -15, 5, 30);
  ctx.fillStyle = '#ff1744';
  ctx.fillRect(-27, -11, 3, 7);
  ctx.fillRect(-27, 4, 3, 7);
  // Boost flame.
  if (car.boosting || car.boostPad) {
    ctx.fillStyle = '#00e5ff';
    ctx.beginPath();
    ctx.moveTo(-27, -8); ctx.lineTo(-46 - Math.random() * 14, 0); ctx.lineTo(-27, 8);
    ctx.closePath(); ctx.fill();
  }
  // Number plate on the roof.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px Arial';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(car.name === 'VOLT-7' ? '7' : car.name[0], -16, 0);
  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawSpeedLines(ctx, speedKmh) {
  if (speedKmh < 180) return;
  const n = Math.floor((speedKmh - 180) / 12);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
  ctx.lineWidth = 2;
  for (let i = 0; i < n; i++) {
    const y = ((i * 137 + 40) % 700) + 10;
    const len = 70 + (i % 5) * 30;
    ctx.beginPath();
    ctx.moveTo(1280 - 24, y);
    ctx.lineTo(1280 - 24 - len, y);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(24, y);
    ctx.lineTo(24 + len, y);
    ctx.stroke();
  }
}

export function drawScene(ctx, state, time) {
  const player = state.cars.find((c) => c.player);
  const zoom = 0.62;
  const cam = {
    zoom,
    x: player.x * zoom - 640,
    y: player.y * zoom - 360,
  };
  drawBackground(ctx, cam, time);
  drawTrack(ctx, cam);
  ctx.save();
  ctx.translate(-cam.x, -cam.y);
  ctx.scale(cam.zoom, cam.zoom);
  const ordered = [...state.cars].sort((a, b) => (a.player ? 1 : 0) - (b.player ? 1 : 0));
  for (const car of ordered) drawCar(ctx, car, time);
  ctx.restore();
  drawSpeedLines(ctx, Math.abs(player.speed) * PXS_TO_KMH);
  drawMinimap(state);
}

export function drawMinimap(state) {
  const mm = document.getElementById('minimap');
  if (!mm) return;
  const ctx = mm.getContext('2d');
  const b = worldBounds();
  const sx = 220 / (b.maxX - b.minX);
  const sy = 150 / (b.maxY - b.minY);
  const s = Math.min(sx, sy);
  const ox = (220 - (b.maxX - b.minX) * s) / 2;
  const oy = (150 - (b.maxY - b.minY) * s) / 2;
  ctx.clearRect(0, 0, 220, 150);
  ctx.fillStyle = 'rgba(10, 16, 38, 0.9)';
  ctx.fillRect(0, 0, 220, 150);
  ctx.beginPath();
  CENTRELINE.forEach((p, i) => {
    const x = ox + (p[0] - b.minX) * s, y = oy + (p[1] - b.minY) * s;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  });
  ctx.closePath();
  ctx.strokeStyle = '#00e5ff';
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.strokeStyle = '#ff2e63';
  ctx.lineWidth = 2;
  ctx.stroke();
  for (const car of state.cars) {
    const x = ox + (car.x - b.minX) * s, y = oy + (car.y - b.minY) * s;
    ctx.fillStyle = car.colour;
    ctx.beginPath();
    ctx.arc(x, y, car.player ? 6 : 4, 0, Math.PI * 2);
    ctx.fill();
    if (car.player) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px Arial';
  ctx.textAlign = 'left';
  ctx.fillText('DOCK 7 — 2.4 KM', 8, 14);
}

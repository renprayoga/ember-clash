// Renderer: canvas 2D, all art drawn procedurally — no images, no fonts
// loaded over the network. One draw per frame, straight from world state.
// Each scene element has its own small paint helper so the file reads
// like a list of layers: sky, sun, volcanoes, lava, floor, torches,
// embers, fighters, projectiles, particles, floaters, HUD, banners.
import { ARENA, MAX_HP, MAX_METER, MOVES, PROJECTILES, VIEW } from './config.js';
import { STATE } from './fighter.js';
import { PHASE } from './world.js';

export const SCREEN = {
  TITLE: 'title',
  PLAY: 'play',
  PAUSED: 'paused',
  OVER: 'over',
};

let buttons = []; // menu buttons drawn this frame (for click hit-testing)
export function menuButtons() { return buttons; }

/** Rounded rectangle path (fill or stroke afterwards). */
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** A full circle path (fill or stroke afterwards). */
function circle(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
}

function paintSky(ctx) {
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  sky.addColorStop(0, '#1b0f2e');
  sky.addColorStop(0.45, '#5b1f3d');
  sky.addColorStop(0.75, '#b34a1f');
  sky.addColorStop(1, '#e8761e');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}

function paintSun(ctx) {
  const halo = ctx.createRadialGradient(640, 300, 10, 640, 300, 180);
  halo.addColorStop(0, 'rgba(255,214,120,0.95)');
  halo.addColorStop(0.4, 'rgba(255,140,60,0.55)');
  halo.addColorStop(1, 'rgba(255,120,40,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(380, 40, 520, 520);
  ctx.fillStyle = '#ffd678';
  circle(ctx, 640, 300, 52);
  ctx.fill();
}

function paintVolcanoes(ctx) {
  ctx.fillStyle = '#2a1230';
  ctx.beginPath();
  ctx.moveTo(0, 470);
  ctx.lineTo(180, 470);
  ctx.lineTo(300, 300);
  ctx.lineTo(360, 300);
  ctx.lineTo(420, 380);
  ctx.lineTo(520, 470);
  ctx.lineTo(760, 470);
  ctx.lineTo(880, 330);
  ctx.lineTo(940, 330);
  ctx.lineTo(1000, 400);
  ctx.lineTo(1120, 470);
  ctx.lineTo(1280, 470);
  ctx.lineTo(1280, 800);
  ctx.lineTo(0, 800);
  ctx.closePath();
  ctx.fill();
  // Glowing craters on the two peaks.
  ctx.fillStyle = '#ff5a1f';
  ctx.beginPath();
  ctx.moveTo(300, 300);
  ctx.lineTo(360, 300);
  ctx.lineTo(345, 340);
  ctx.lineTo(315, 340);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(880, 330);
  ctx.lineTo(940, 330);
  ctx.lineTo(925, 365);
  ctx.lineTo(895, 365);
  ctx.closePath();
  ctx.fill();
}

function paintLavaAndFloor(ctx) {
  const lava = ctx.createLinearGradient(0, ARENA.floorY + 90, 0, VIEW.height);
  lava.addColorStop(0, '#ff7a1a');
  lava.addColorStop(1, '#7a1500');
  ctx.fillStyle = lava;
  ctx.fillRect(0, ARENA.floorY + 96, VIEW.width, VIEW.height - ARENA.floorY - 96);
  // Arena floor: dark basalt slabs with a lit top edge.
  ctx.fillStyle = '#3a2a33';
  ctx.fillRect(0, ARENA.floorY, VIEW.width, 96);
  ctx.fillStyle = '#4a3640';
  ctx.fillRect(0, ARENA.floorY, VIEW.width, 6);
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 2;
  for (let x = 120; x < VIEW.width; x += 160) {
    ctx.beginPath();
    ctx.moveTo(x, ARENA.floorY + 8);
    ctx.lineTo(x - 24, ARENA.floorY + 96);
    ctx.stroke();
  }
}

function paintTorches(ctx, time) {
  for (const tx of [110, 1170]) {
    ctx.fillStyle = '#2b1a12';
    ctx.fillRect(tx - 4, ARENA.floorY - 64, 8, 64);
    const fl = 1 + Math.sin(time * 9 + tx) * 0.18;
    ctx.fillStyle = '#ff9a2a';
    ctx.beginPath();
    ctx.ellipse(tx, ARENA.floorY - 78, 12 * fl, 20 * fl, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe27a';
    ctx.beginPath();
    ctx.ellipse(tx, ARENA.floorY - 74, 6 * fl, 11 * fl, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function paintEmbers(ctx, world) {
  for (const e of world.embers) {
    ctx.globalAlpha = e.a;
    ctx.fillStyle = '#ffb347';
    ctx.fillRect(e.x, e.y, e.s, e.s);
  }
  ctx.globalAlpha = 1;
}

function drawArena(ctx, world, time) {
  paintSky(ctx);
  paintSun(ctx);
  paintVolcanoes(ctx);
  paintLavaAndFloor(ctx);
  paintTorches(ctx, time);
  paintEmbers(ctx, world);
}

/**
 * Work out the pose for one fighter from its state: where the hips,
 * shoulders and head sit, how far the limbs reach, whether it leans
 * or crouches. The painter below just draws what the pose says.
 */
function poseOf(f, time) {
  const d = f.def;
  const h = d.height;
  const crouch = f.blocking ? 14 : 0;
  const bob = f.state === STATE.IDLE ? Math.sin(time * 3 + f.x) * 2 : 0;
  const attacking = f.state === STATE.ATTACK && f.move;
  const isPunch = attacking && (f.move === MOVES[d.punch] || f.move === MOVES[d.special]);
  const isKick = attacking && f.move === MOVES[d.kick];
  // Limb extension ramps in during startup and eases out after the hit.
  let ext = 0;
  if (attacking) {
    const ramp = (f.moveFrame - f.move.startup + 1) / 2;
    const held = f.moveFrame < f.move.startup + f.move.active ? 1 : 0.4;
    ext = Math.min(1, Math.max(0, ramp)) * held;
  }
  let swing = 0;
  if (f.state === STATE.WALK) swing = Math.sin(f.walkPhase) * 16;
  if (f.state === STATE.JUMP) swing = 22;
  return {
    hipY: -h * 0.52 + crouch,
    shoulderY: -h * 0.82 + crouch + bob,
    headY: -h * 0.92 + crouch + bob,
    lean: f.state === STATE.HIT ? -0.22 : f.state === STATE.WALK ? 0.08 : 0,
    isPunch, isKick, ext, swing,
    kickReach: isKick ? ext * 58 : 0,
    kickLift: isKick ? ext * 26 : 0,
  };
}

/**
 * Procedural fighter: a chunky stylised duellist whose pose follows its
 * state. The attack reach is real: while a punch, kick or special is in
 * its active frames the limb extends toward the opponent.
 */
function drawFighter(ctx, f, time) {
  const d = f.def;
  const flash = f.flash > 0;
  const pose = poseOf(f, time);
  ctx.save();
  ctx.translate(f.x, f.y);
  if (f.state === STATE.DOWN || f.state === STATE.KO) {
    // Fallen: rotate the whole body flat onto the floor.
    ctx.translate(0, -14);
    ctx.rotate(f.facing * -Math.PI / 2 * 0.94);
    ctx.translate(0, 14);
  }
  ctx.scale(f.facing, 1);
  ctx.rotate(pose.lean);
  const { hipY, shoulderY, headY } = pose;
  ctx.lineCap = 'round';
  // Legs: walk swing, jump tuck, kick extension.
  ctx.strokeStyle = d.dark;
  ctx.lineWidth = 13;
  ctx.beginPath();
  ctx.moveTo(0, hipY);
  ctx.lineTo(-10 + pose.swing * 0.5, 0);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, hipY);
  ctx.lineTo(12 - pose.swing * 0.5 + pose.kickReach, -pose.kickLift);
  ctx.stroke();
  // Torso.
  ctx.fillStyle = flash ? '#ffffff' : d.cloth;
  rr(ctx, -17, shoulderY, 34, hipY - shoulderY + 6, 9);
  ctx.fill();
  ctx.fillStyle = flash ? '#ffffff' : d.accent;
  ctx.fillRect(-17, shoulderY + 12, 34, 5);
  // Back arm (guard).
  ctx.strokeStyle = flash ? '#ffffff' : d.skin;
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.moveTo(-4, shoulderY + 8);
  ctx.lineTo(-22, shoulderY + 26);
  ctx.stroke();
  // Front arm: punch / special reach, block guard, win raise.
  let armX = 20;
  let armY = shoulderY + 24;
  if (f.state === STATE.WIN) {
    armX = 6;
    armY = shoulderY - 42;
  } else if (f.blocking) {
    armX = 24;
    armY = shoulderY + 12;
  } else if (pose.isPunch) {
    armX = 16 + f.move.range * 0.72 * pose.ext;
    armY = shoulderY + 16;
  }
  ctx.beginPath();
  ctx.moveTo(6, shoulderY + 8);
  ctx.lineTo(armX, armY);
  ctx.stroke();
  if (pose.isPunch && pose.ext > 0.6) {
    ctx.fillStyle = d.id === 'kira' ? '#ff9a2a' : '#d8c49a';
    circle(ctx, armX + 6, armY, 10);
    ctx.fill();
  }
  // Head + bandana, tail fluttering.
  ctx.fillStyle = flash ? '#ffffff' : d.skin;
  circle(ctx, 4, headY, 15);
  ctx.fill();
  ctx.fillStyle = d.accent;
  ctx.fillRect(-12, headY - 13, 32, 6);
  ctx.beginPath();
  ctx.moveTo(-12, headY - 10);
  ctx.lineTo(-26, headY - 2 + Math.sin(time * 5) * 3);
  ctx.lineTo(-24, headY + 4);
  ctx.lineTo(-10, headY - 6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#1a1a1a';
  circle(ctx, 12, headY - 2, 2.4);
  ctx.fill();
  // Blocking shield shimmer.
  if (f.blocking) {
    ctx.strokeStyle = 'rgba(159,216,255,0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(26, shoulderY + 6, 34, -1.1, 1.1);
    ctx.stroke();
  }
  ctx.restore();
  // Name tag under the fighter (readable in screenshots).
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  rr(ctx, f.x - 42, f.y + 8, 84, 20, 9);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(d.name, f.x, f.y + 22);
  // Combo counter.
  if (f.combo >= 2) {
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 26px sans-serif';
    ctx.textAlign = f.facing === 1 ? 'left' : 'right';
    ctx.fillText(`${f.combo} HIT!`, f.x + (f.facing === 1 ? 60 : -60), f.y - f.def.height - 26);
  }
}

function drawProjectile(ctx, p) {
  const kind = PROJECTILES[p.kind];
  const glow = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, p.r + 14);
  glow.addColorStop(0, '#fff6c9');
  glow.addColorStop(0.35, kind.color);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  circle(ctx, p.x, p.y, p.r + 14);
  ctx.fill();
  ctx.fillStyle = kind.color;
  circle(ctx, p.x, p.y, p.r * 0.62);
  ctx.fill();
}

function drawParticles(ctx, world) {
  for (const p of world.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.max);
    ctx.fillStyle = p.color;
    circle(ctx, p.x, p.y, p.size);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawFloaters(ctx, world) {
  ctx.textAlign = 'center';
  for (const f of world.floaters) {
    ctx.globalAlpha = Math.max(0, f.life / f.max);
    ctx.fillStyle = f.color;
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
}

/** A filled bar with a dark frame: health, meter, anything with a fraction. */
function bar(ctx, x, y, w, h, frac, fill, empty, flip) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  rr(ctx, x - 3, y - 3, w + 6, h + 6, 6);
  ctx.fill();
  ctx.fillStyle = empty;
  rr(ctx, x, y, w, h, 4);
  ctx.fill();
  const fw = Math.max(0, Math.min(1, frac)) * w;
  ctx.fillStyle = fill;
  if (flip) {
    rr(ctx, x + w - fw, y, fw, h, 4);
    ctx.fill();
  } else {
    rr(ctx, x, y, fw, h, 4);
    ctx.fill();
  }
}

function paintHealth(ctx, world) {
  const [a, b] = world.fighters;
  // Bars drain from the middle outwards; red when critical.
  bar(ctx, 60, 36, 480, 26, a.hp / MAX_HP, a.hp <= 25 ? '#ff2e2e' : '#ffb02e', '#3a2020', false);
  bar(ctx, 740, 36, 480, 26, b.hp / MAX_HP, b.hp <= 25 ? '#ff2e2e' : '#ffb02e', '#3a2020', true);
  // Low-health pulse around the bar.
  if (a.hp <= 25 || b.hp <= 25) {
    ctx.strokeStyle = `rgba(255,46,46,${0.5 + 0.4 * Math.sin(world.time * 8)})`;
    ctx.lineWidth = 3;
    if (a.hp <= 25) {
      rr(ctx, 57, 33, 486, 32, 6);
      ctx.stroke();
    }
    if (b.hp <= 25) {
      rr(ctx, 737, 33, 486, 32, 6);
      ctx.stroke();
    }
  }
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 22px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(a.def.name, 60, 28);
  ctx.textAlign = 'right';
  ctx.fillText(b.def.name, 1220, 28);
}

function paintPips(ctx, world) {
  const [a, b] = world.fighters;
  for (let i = 0; i < 2; i += 1) {
    ctx.fillStyle = i < a.wins ? '#ffd23e' : 'rgba(255,255,255,0.25)';
    circle(ctx, 84 + i * 26, 82, 9);
    ctx.fill();
    ctx.fillStyle = i < b.wins ? '#ffd23e' : 'rgba(255,255,255,0.25)';
    circle(ctx, 1196 - i * 26, 82, 9);
    ctx.fill();
  }
}

function paintMeters(ctx, world) {
  const [a, b] = world.fighters;
  bar(ctx, 60, 96, 300, 10, a.meter / MAX_METER, '#37c8ff', '#12303f', false);
  bar(ctx, 920, 96, 300, 10, b.meter / MAX_METER, '#37c8ff', '#12303f', true);
  ctx.fillStyle = '#bfe9ff';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('METER — H / M = JURUS', 60, 122);
  ctx.textAlign = 'right';
  ctx.fillText('METER — H / M = JURUS', 1220, 122);
}

function paintTimer(ctx, world) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  circle(ctx, 640, 62, 36);
  ctx.fill();
  ctx.strokeStyle = '#ffd23e';
  ctx.lineWidth = 3;
  circle(ctx, 640, 62, 36);
  ctx.stroke();
  ctx.fillStyle = world.timer <= 10 ? '#ff5a5a' : '#fff';
  ctx.font = 'bold 34px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(Math.ceil(world.timer)), 640, 74);
  ctx.font = 'bold 13px sans-serif';
  ctx.fillStyle = '#ffd23e';
  ctx.fillText(`ROUND ${world.round}`, 640, 116);
}

function drawHud(ctx, world) {
  paintHealth(ctx, world);
  paintPips(ctx, world);
  paintMeters(ctx, world);
  paintTimer(ctx, world);
}

/** A big centre-screen announcement: ROUND 1, FIGHT!, K.O.! */
function banner(ctx, main, sub, big) {
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(0, 250, VIEW.width, big ? 170 : 130);
  ctx.fillStyle = '#ffd23e';
  const size = big ? 84 : 64;
  ctx.font = `bold ${size}px sans-serif`;
  ctx.shadowColor = '#000';
  ctx.shadowBlur = 18;
  const mainY = big ? 350 : 330;
  ctx.fillText(main, 640, mainY);
  ctx.shadowBlur = 0;
  if (!sub) return;
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 24px sans-serif';
  const subY = big ? 398 : 372;
  ctx.fillText(sub, 640, subY);
}

function drawTitle(ctx, world, showHelp) {
  buttons = [];
  ctx.fillStyle = 'rgba(10,4,20,0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 96px sans-serif';
  ctx.shadowColor = '#ff5a1f';
  ctx.shadowBlur = 30;
  ctx.fillText('EMBER CLASH', 640, 190);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText('Duel Dua Petarung Api — di kawah gunung berapi', 640, 232);
  // Fighter portraits: the real fighters, standing on the floor at 1.35x.
  // Scale about each fighter's own feet so the portrait stays planted.
  const [a, b] = world.fighters;
  const portraitA = { ...a, x: 250, y: ARENA.floorY, state: STATE.IDLE, facing: 1 };
  const portraitB = { ...b, x: 1030, y: ARENA.floorY, state: STATE.IDLE, facing: -1 };
  for (const [portrait, px] of [[portraitA, 250], [portraitB, 1030]]) {
    ctx.save();
    ctx.translate(px, ARENA.floorY);
    ctx.scale(1.35, 1.35);
    ctx.translate(-px, -ARENA.floorY);
    drawFighter(ctx, portrait, world.time);
    ctx.restore();
  }
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('KIRA — Sang Pedang Bara', 250, 700);
  ctx.fillText('BARA — Tinju Batu', 1030, 700);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '15px sans-serif';
  ctx.fillText('Cepat • Kombo • Fireball', 250, 726);
  ctx.fillText('Berat • Jangkauan • Rock Toss', 1030, 726);
  // Menu buttons.
  const defs = [
    { id: '2p', label: '1 — DUA PEMAIN', sub: 'P1: WASD + F G H   •   P2: Panah + K L M' },
    { id: 'cpu', label: '2 — LAWAN CPU', sub: 'Kamu main KIRA, BARA dikendalikan AI' },
    { id: 'help', label: 'CARA MAIN', sub: 'Pukul • Tendang • Block • Jurus (meter 50)' },
  ];
  let y = 470;
  if (showHelp) {
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    rr(ctx, 290, 440, 700, 210, 14);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 18px sans-serif';
    const lines = [
      'P1 KIRA:  A/D gerak • W lompat • S block • F pukul • G tendang • H Fireball',
      'P2 BARA:  ←/→ gerak • ↑ lompat • ↓ block • K pukul • L tendang • M Rock Toss',
      'Block menahan semua damage kecuali chip 1. Meter terisi saat menyerang — jurus butuh 50.',
      'Menang 2 ronde dulu. Timer 60 detik; kalau habis, HP tertinggi menang ronde itu.',
      'P = jeda • M = bisu • Enter = mulai / rematch',
    ];
    lines.forEach((line, i) => ctx.fillText(line, 640, 478 + i * 32));
  }
  for (const d of defs) {
    const rect = { x: 440, y, w: 400, h: 52, id: d.id };
    buttons.push(rect);
    ctx.fillStyle = '#e8491d';
    rr(ctx, rect.x, rect.y, rect.w, rect.h, 10);
    ctx.fill();
    ctx.strokeStyle = '#ffd23e';
    ctx.lineWidth = 2;
    rr(ctx, rect.x, rect.y, rect.w, rect.h, 10);
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText(d.label, 640, rect.y + 24);
    ctx.fillStyle = '#ffe9b0';
    ctx.font = '14px sans-serif';
    ctx.fillText(d.sub, 640, rect.y + 43);
    y += 64;
  }
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '15px sans-serif';
  ctx.fillText('Keyboard + mouse • Tanpa jaringan • © Ember Clash, karya orisinal', 640, 770);
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  return {
    draw(world, screen, time) {
      ctx.save();
      if (world.shake > 0) {
        ctx.translate((Math.random() - 0.5) * world.shake, (Math.random() - 0.5) * world.shake);
      }
      drawArena(ctx, world, time);
      if (screen === SCREEN.TITLE) {
        drawTitle(ctx, world, world.showHelp);
      } else {
        for (const p of world.projectiles) drawProjectile(ctx, p);
        for (const f of world.fighters) drawFighter(ctx, f, time);
        drawParticles(ctx, world);
        drawFloaters(ctx, world);
        drawHud(ctx, world);
        if (world.phase === PHASE.INTRO) banner(ctx, world.banner, world.subBanner, false);
        else if (world.phase === PHASE.FIGHT && world.phaseTime < 0.7) banner(ctx, 'FIGHT!', '', false);
        else if (world.phase === PHASE.ROUND_END) banner(ctx, world.banner, world.subBanner, false);
        else if (world.phase === PHASE.MATCH_END) banner(ctx, world.banner, world.subBanner, true);
        if (screen === SCREEN.PAUSED) {
          ctx.fillStyle = 'rgba(0,0,0,0.6)';
          ctx.fillRect(0, 0, VIEW.width, VIEW.height);
          banner(ctx, 'JEDA', 'Tekan P untuk lanjut', false);
        }
        if (world.phase === PHASE.MATCH_END) {
          ctx.textAlign = 'center';
          ctx.fillStyle = '#fff';
          ctx.font = 'bold 22px sans-serif';
          ctx.fillText('Tekan ENTER untuk rematch', 640, 470);
        }
      }
      ctx.restore();
    },
  };
}

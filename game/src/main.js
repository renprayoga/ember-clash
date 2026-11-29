// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps, and the renderer paints what is there.
//
// ?seed=N fixes the fight's randomness. ?shot=clash|special|lowhp|ko (with
// &seed=N) stages that scene instead of running the loop, paints it twice
// and sets window.__shotReady for a screenshot.
import { STEP, VIEW, KO_SLOWMO_SCALE, KO_SLOWMO_SECONDS } from './config.js';
import { createRandom } from './random.js';
import { createInput } from './input.js';
import { makePilot, pilotInput } from './fighter.js';
import { makeWorld, startMatch, stepWorld, EVENT, PHASE } from './world.js';
import { createRenderer, SCREEN, menuButtons } from './render.js';
import { stageShot } from './shots.js';
import { createAudio } from './audio.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam)
  ? seedParam
  : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const renderer = createRenderer(canvas);
const audio = createAudio();

function runShot(name) {
  const { world, screen } = stageShot(name, seed);
  let painted = 0;
  function paint() {
    renderer.draw(world, screen, 4.2);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  const world = makeWorld(seed, '2p');
  const ai = makePilot(createRandom(seed + 1), 0.7);
  let screen = SCREEN.TITLE;
  let paused = false;
  let accumulator = 0;
  let last = performance.now();
  let prevJump = [false, false];
  let slowUntil = 0; // K.O. slow motion: real-time deadline, scaled steps

  function announce(message) {
    status.textContent = message;
  }

  function startGame(mode) {
    world.mode = mode;
    startMatch(world);
    screen = SCREEN.PLAY;
    paused = false;
    audio.unlock();
    if (mode === 'cpu') announce('Playing. You are KIRA against the CPU.');
    else announce('Playing. Two players.');
  }

  function playEvents(events) {
    for (const e of events) {
      if (e.type === EVENT.HIT) audio.punch();
      else if (e.type === EVENT.BLOCK) audio.block();
      else if (e.type === EVENT.SPECIAL) audio.special();
      else if (e.type === EVENT.CLASH) audio.clash();
      else if (e.type === EVENT.PERFECT) audio.perfect();
      else if (e.type === EVENT.KO) {
        audio.ko();
        announce(`${e.text}`);
        slowUntil = performance.now() + KO_SLOWMO_SECONDS * 1000;
      } else if (e.type === EVENT.ROUND) audio.round();
    }
  }

  function titleClicks() {
    for (const c of input.takeClicks()) {
      for (const b of menuButtons()) {
        if (c.x < b.x || c.x > b.x + b.w) continue;
        if (c.y < b.y || c.y > b.y + b.h) continue;
        audio.unlock();
        if (b.id === '2p') startGame('2p');
        else if (b.id === 'cpu') startGame('cpu');
        else if (b.id === 'help') world.showHelp = !world.showHelp;
      }
    }
  }

  /** One fixed step: read both fighters' input, advance, sound the events. */
  function stepOnce() {
    const p1 = input.fighter(0);
    const p2 = world.mode === 'cpu'
      ? pilotInput(ai, world.fighters[1], world.fighters[0], STEP)
      : input.fighter(1);
    const events = stepWorld(world, [p1, p2], STEP);
    playEvents(events);
    // Jump whoosh on state entry.
    world.fighters.forEach((f, i) => {
      const jumping = f.state === 'jump' && !f.onGround;
      if (jumping && !prevJump[i]) audio.jump();
      prevJump[i] = jumping;
    });
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;

    if (screen === SCREEN.TITLE) {
      titleClicks();
      if (input.ui('mode2p')) startGame('2p');
      else if (input.ui('modeCpu')) startGame('cpu');
      else if (input.ui('confirm')) startGame('2p');
      else if (input.ui('mute')) {
        const m = audio.toggleMute();
        announce(m ? 'Muted.' : 'Sound on.');
      }
      renderer.draw(world, SCREEN.TITLE, now / 1000);
      input.endFrame();
      return;
    }

    if (input.ui('pause') && world.phase === PHASE.FIGHT) {
      paused = !paused;
      screen = paused ? SCREEN.PAUSED : SCREEN.PLAY;
      announce(paused ? 'Paused.' : 'Playing.');
    }
    if (!paused) {
      // Slow motion right after a K.O. so the finish lands.
      const scale = now < slowUntil ? KO_SLOWMO_SCALE : 1;
      accumulator += dt * scale;
      let guard = 0;
      while (accumulator >= STEP && guard < 8) {
        accumulator -= STEP;
        guard += 1;
        stepOnce();
      }
      if (guard >= 8) accumulator = 0;
    }
    renderer.draw(world, screen, now / 1000);

    if (world.phase === PHASE.MATCH_END && input.ui('confirm')) {
      startGame(world.mode);
    }
    input.endFrame();
  }
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();

export { VIEW };

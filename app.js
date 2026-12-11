"use strict";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const ui = {
  menu: document.getElementById("menu"),
  hud: document.getElementById("hud"),
  playerName: document.getElementById("playerName"),
  playButton: document.getElementById("playButton"),
  level: document.getElementById("levelLabel"),
  score: document.getElementById("scoreLabel"),
  xpFill: document.getElementById("xpFill"),
  healthFill: document.getElementById("healthFill"),
  leaderboard: document.getElementById("leaderboard"),
  status: document.getElementById("statusText"),
  upgradePanel: document.getElementById("upgradePanel"),
  upgradeGrid: document.getElementById("upgradeGrid"),
  points: document.getElementById("pointsLabel"),
  pauseOverlay: document.getElementById("pauseOverlay"),
  pauseButton: document.getElementById("pauseButton"),
  resumeButton: document.getElementById("resumeButton"),
  gameOver: document.getElementById("gameOver"),
  finalScore: document.getElementById("finalScore"),
  finalMessage: document.getElementById("finalMessage"),
  restartButton: document.getElementById("restartButton"),
  muteButton: document.getElementById("muteButton"),
  toast: document.getElementById("toast"),
  playModeLabel: document.getElementById("playModeLabel"),
  audioMenuButton: document.getElementById("audioMenuButton"),
  controlsMenuButton: document.getElementById("controlsMenuButton"),
  exitButton: document.getElementById("exitButton"),
  settingsOverlay: document.getElementById("settingsOverlay"),
  settingsTitle: document.getElementById("settingsTitle"),
  closeSettingsButton: document.getElementById("closeSettingsButton"),
  audioSettings: document.getElementById("audioSettings"),
  controlSettings: document.getElementById("controlSettings"),
  musicToggle: document.getElementById("musicToggle"),
  effectsToggle: document.getElementById("effectsToggle"),
  introOverlay: document.getElementById("introOverlay"),
  introStep: document.getElementById("introStep"),
  introIcon: document.getElementById("introIcon"),
  introTitle: document.getElementById("introTitle"),
  introText: document.getElementById("introText"),
  introProgress: document.getElementById("introProgress"),
  orientationOverlay: document.getElementById("orientationOverlay"),
  orientationButton: document.getElementById("orientationButton"),
  orientationContinue: document.getElementById("orientationContinue"),
  chatPanel: document.getElementById("chatPanel"),
  chatToggle: document.getElementById("chatToggle"),
  chatMessages: document.getElementById("chatMessages"),
  chatForm: document.getElementById("chatForm"),
  chatInput: document.getElementById("chatInput"),
  quickMessages: document.getElementById("quickMessages"),
  joystick: document.getElementById("joystick"),
  joystickKnob: document.getElementById("joystickKnob"),
  aimJoystick: document.getElementById("aimJoystick"),
  aimKnob: document.getElementById("aimKnob")
};

const WORLD = { width: 3600, height: 2600 };
const COLORS = {
  cyan: "#40d9ff",
  blue: "#459cff",
  red: "#ff4f65",
  gold: "#ffc94a",
  green: "#a7f34b",
  purple: "#bd72ff",
  white: "#edf7ff"
};
const BOT_NAMES = ["NOVA", "KIRA", "ZERO", "RYU", "VEX", "BOLT", "GHOST", "ORION", "ONYX", "RAVEN", "ECHO", "MIRA"];
const UPGRADES = [
  { key: "damage", name: "DANO", icon: "◆" },
  { key: "speed", name: "VELOCIDADE", icon: "»" },
  { key: "reload", name: "RECARGA", icon: "↻" },
  { key: "health", name: "VIDA", icon: "+" },
  { key: "bulletSpeed", name: "PROJÉTIL", icon: "➤" },
  { key: "regen", name: "REGENERAÇÃO", icon: "◉" }
];

let width = 0;
let height = 0;
let dpr = 1;
let gameState = "menu";
let lastTime = performance.now();
let elapsed = 0;
let camera = { x: 0, y: 0 };
let player = null;
let entities = [];
let particles = [];
let floatingTexts = [];
let keys = {};
let pointer = { x: 0, y: 0, active: false };
let joystick = { active: false, id: null, x: 0, y: 0 };
let aimJoystick = { active: false, id: null, x: 0, y: 0 };
let muted = false;
let audioContext = null;
let musicGain = null;
let musicOscillator = null;
let toastTimer = null;
let botChatTimer = 0;
let selectedMode = "offline";
let musicEnabled = true;
let effectsEnabled = true;
let controlMode = "dual";
let introTimer = null;
const CHAT_REPLIES = [
  "Você vai precisar melhorar esse tanque!",
  "Eu vi esse movimento... não funciona.",
  "A arena é minha hoje.",
  "Boa tentativa!",
  "Cuidado, estou chegando!",
  "Esse XP vai ser meu.",
  "Você joga bem... por enquanto."
];

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  width = window.innerWidth;
  height = window.innerHeight;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function random(min, max) { return min + Math.random() * (max - min); }
function clamp(value, min, max) { return Math.max(min, Math.min(max, value)); }
function distance(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
function angleTo(a, b) { return Math.atan2(b.y - a.y, b.x - a.x); }

function createTank({ x, y, name, isPlayer = false, color = COLORS.cyan, level = 1 }) {
  return {
    id: globalThis.crypto?.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`,
    x, y, vx: 0, vy: 0, radius: 27,
    name, isPlayer, color, level, angle: 0,
    health: 100, maxHealth: 100,
    xp: 0, xpNeeded: 100, upgradePoints: 0,
    score: 0, kills: 0,
    fireCooldown: 0, hitFlash: 0, respawnTimer: 0,
    aiTimer: random(.3, 1.5), aiAngle: random(0, Math.PI * 2),
    upgrades: { damage: 0, speed: 0, reload: 0, health: 0, bulletSpeed: 0, regen: 0 },
    dead: false
  };
}

function createShape(type = "square") {
  const margin = 80;
  const shapes = {
    square: { sides: 4, color: COLORS.gold, xp: 18, health: 35, radius: 18 },
    triangle: { sides: 3, color: COLORS.red, xp: 28, health: 55, radius: 21 },
    pentagon: { sides: 5, color: COLORS.purple, xp: 52, health: 90, radius: 26 }
  };
  const data = shapes[type];
  return {
    kind: "shape", type, x: random(margin, WORLD.width - margin), y: random(margin, WORLD.height - margin),
    vx: random(-8, 8), vy: random(-8, 8), rotation: random(0, Math.PI * 2),
    ...data, maxHealth: data.health, dead: false
  };
}

function createFood() {
  const colors = [COLORS.cyan, COLORS.gold, COLORS.green, COLORS.red];
  return {
    kind: "food", x: random(30, WORLD.width - 30), y: random(30, WORLD.height - 30),
    radius: random(4, 7), color: colors[Math.floor(Math.random() * colors.length)],
    xp: random(3, 7), pulse: random(0, Math.PI * 2), dead: false
  };
}

function createBullet(owner, angle) {
  const damage = 18 + owner.upgrades.damage * 5;
  const speed = 520 + owner.upgrades.bulletSpeed * 55;
  return {
    kind: "bullet", owner, x: owner.x + Math.cos(angle) * 34,
    y: owner.y + Math.sin(angle) * 34, vx: Math.cos(angle) * speed + owner.vx * .25,
    vy: Math.sin(angle) * speed + owner.vy * .25, radius: 7,
    damage, life: 1.25, color: owner.color, dead: false
  };
}

function startGame() {
  const name = ui.playerName.value.trim().toUpperCase().slice(0, 16) || "PLAYER";
  try { localStorage.setItem("la-io-player-name", name); } catch {}
  player = createTank({ x: WORLD.width / 2, y: WORLD.height / 2, name, isPlayer: true, color: COLORS.cyan });
  entities = [player];
  particles = [];
  floatingTexts = [];
  for (let i = 0; i < 11; i++) {
    const bot = createTank({
      x: random(200, WORLD.width - 200), y: random(200, WORLD.height - 200),
      name: BOT_NAMES[i], color: [COLORS.red, COLORS.gold, COLORS.purple, COLORS.green][i % 4],
      level: Math.floor(random(1, 5))
    });
    bot.score = bot.level * 120 + random(20, 250);
    bot.health = bot.maxHealth = 80 + bot.level * 10;
    entities.push(bot);
  }
  for (let i = 0; i < 90; i++) entities.push(createFood());
  for (let i = 0; i < 35; i++) {
    const roll = Math.random();
    entities.push(createShape(roll < .58 ? "square" : roll < .86 ? "triangle" : "pentagon"));
  }
  gameState = "playing";
  ui.menu.classList.add("hidden");
  ui.hud.classList.remove("hidden");
  ui.gameOver.classList.add("hidden");
  ui.pauseOverlay.classList.add("hidden");
  renderUpgradePanel();
  resetChat();
  showToast("A ARENA ESTÁ ATIVA");
  ensureAudio();
  updateMusic();
}

function prepareGame() {
  if (selectedMode !== "offline") {
    showToast("ONLINE EM BETA — DISPONÍVEL EM BREVE");
    return;
  }
  requestLandscapeMode().finally(() => {
    if (window.matchMedia("(pointer: coarse)").matches && window.innerHeight > window.innerWidth) {
      ui.orientationOverlay.classList.remove("hidden");
      return;
    }
    showIntro();
  });
}

async function requestLandscapeMode() {
  try {
    if (document.documentElement.requestFullscreen && !document.fullscreenElement) {
      await document.documentElement.requestFullscreen();
    }
    if (screen.orientation?.lock) await screen.orientation.lock("landscape");
  } catch {
    return false;
  }
  return true;
}

function showIntro() {
  ui.introOverlay.classList.remove("hidden");
  ui.introProgress.classList.remove("run");
  void ui.introProgress.offsetWidth;
  ui.introProgress.classList.add("run");
  const steps = [
    ["INICIANDO ARENA", "L A", "DOMINE O CAMPO", "Colete energia, destrua formas e supere os tanques da arena."],
    ["MOVIMENTO", "◎", "CORRA. DESVIE. SOBREVIVA.", "Use o analógico esquerdo para controlar seu tanque."],
    ["COMBATE", "✦", "MIRE. ATIRE. EVOLUA.", "Use o analógico direito e transforme XP em melhorias."]
  ];
  let step = 0;
  const renderStep = () => {
    const [label, icon, title, text] = steps[step];
    ui.introStep.textContent = label;
    ui.introIcon.textContent = icon;
    ui.introTitle.textContent = title;
    ui.introText.textContent = text;
    ui.introIcon.style.animation = "none";
    void ui.introIcon.offsetWidth;
    ui.introIcon.style.animation = "";
    step++;
  };
  renderStep();
  introTimer = window.setInterval(() => {
    if (step < steps.length) renderStep();
    else {
      clearInterval(introTimer);
      ui.introOverlay.classList.add("hidden");
      startGame();
    }
  }, 950);
}

function update(dt) {
  if (gameState !== "playing") return;
  elapsed += dt;
  botChatTimer -= dt;
  if (botChatTimer <= 0) {
    botChatTimer = random(12, 24);
    const bot = entities.find(entity => !entity.kind && !entity.isPlayer && !entity.dead);
    if (bot) addChatMessage(bot.name, CHAT_REPLIES[Math.floor(Math.random() * CHAT_REPLIES.length)], true);
  }
  updatePlayer(dt);
  updateBots(dt);
  updateBullets(dt);
  updateShapes(dt);
  updatePickups(dt);
  updateParticles(dt);
  updateFloatingTexts(dt);
  handleCollisions(dt);
  maintainWorld();
  updateCamera();
  updateHud();
}

function updatePlayer(dt) {
  if (!player || player.dead) return;
  let dx = 0;
  let dy = 0;
  if (keys.KeyW || keys.ArrowUp) dy -= 1;
  if (keys.KeyS || keys.ArrowDown) dy += 1;
  if (keys.KeyA || keys.ArrowLeft) dx -= 1;
  if (keys.KeyD || keys.ArrowRight) dx += 1;
  if (joystick.active) {
    dx += joystick.x;
    dy += joystick.y;
  }
  const magnitude = Math.hypot(dx, dy);
  if (magnitude > 0) {
    dx /= magnitude;
    dy /= magnitude;
  }
  const speed = 250 + player.upgrades.speed * 26;
  player.vx += (dx * speed - player.vx) * Math.min(1, dt * 10);
  player.vy += (dy * speed - player.vy) * Math.min(1, dt * 10);
  moveTank(player, dt);

  if (controlMode === "auto") {
    const target = findClosestThreat(player);
    if (target) player.angle = angleTo(player, target);
  } else if (aimJoystick.active) {
    const aimLength = Math.hypot(aimJoystick.x, aimJoystick.y);
    if (aimLength > .12) player.angle = Math.atan2(aimJoystick.y, aimJoystick.x);
  } else {
    const worldPointer = screenToWorld(pointer.x, pointer.y);
    player.angle = Math.atan2(worldPointer.y - player.y, worldPointer.x - player.x);
  }
  if (pointer.active || aimJoystick.active || keys.Space) fire(player);
  player.fireCooldown -= dt;
  player.hitFlash -= dt;
  player.health = Math.min(player.maxHealth, player.health + player.upgrades.regen * .75 * dt);
}

function updateBots(dt) {
  for (const bot of entities) {
    if (bot.kind || !bot.isPlayer) {
      if (bot.kind) continue;
      bot.aiTimer -= dt;
      bot.fireCooldown -= dt;
      bot.hitFlash -= dt;
      if (bot.dead) continue;
      let target = findClosestThreat(bot);
      if (target) {
        const dist = distance(bot, target);
        bot.angle = angleTo(bot, target);
        const desired = dist > 330 ? 1 : dist < 190 ? -1 : .25;
        bot.vx += (Math.cos(bot.angle) * desired * (155 + bot.level * 8) - bot.vx) * dt * 2.6;
        bot.vy += (Math.sin(bot.angle) * desired * (155 + bot.level * 8) - bot.vy) * dt * 2.6;
        if (dist < 520) fire(bot);
      } else {
        bot.aiTimer -= dt;
        if (bot.aiTimer <= 0) {
          bot.aiTimer = random(.8, 2.2);
          bot.aiAngle = random(0, Math.PI * 2);
        }
        bot.vx += (Math.cos(bot.aiAngle) * 90 - bot.vx) * dt * 2;
        bot.vy += (Math.sin(bot.aiAngle) * 90 - bot.vy) * dt * 2;
        bot.angle += .01;
      }
      moveTank(bot, dt);
    }
  }
}

function findClosestThreat(bot) {
  let closest = null;
  let closestDist = 560;
  for (const entity of entities) {
    if (entity.kind || entity.dead || entity === bot) continue;
    const dist = distance(bot, entity);
    if (dist < closestDist) {
      closest = entity;
      closestDist = dist;
    }
  }
  for (const entity of entities) {
    if (entity.kind !== "shape" || entity.dead) continue;
    const dist = distance(bot, entity);
    if (dist < closestDist && bot.level > 1) {
      closest = entity;
      closestDist = dist;
    }
  }
  return closest;
}

function moveTank(tank, dt) {
  tank.x = clamp(tank.x + tank.vx * dt, tank.radius, WORLD.width - tank.radius);
  tank.y = clamp(tank.y + tank.vy * dt, tank.radius, WORLD.height - tank.radius);
  if (tank.x <= tank.radius || tank.x >= WORLD.width - tank.radius) tank.vx *= -.25;
  if (tank.y <= tank.radius || tank.y >= WORLD.height - tank.radius) tank.vy *= -.25;
}

function fire(tank) {
  if (tank.dead || tank.fireCooldown > 0) return;
  const interval = Math.max(.17, .55 - tank.upgrades.reload * .055);
  tank.fireCooldown = interval;
  entities.push(createBullet(tank, tank.angle));
  burst(tank.x + Math.cos(tank.angle) * 32, tank.y + Math.sin(tank.angle) * 32, tank.color, 3, .22);
  if (tank.isPlayer) playTone(150, .025, "sawtooth", .025);
}

function updateBullets(dt) {
  for (const bullet of entities) {
    if (bullet.kind !== "bullet" || bullet.dead) continue;
    bullet.x += bullet.vx * dt;
    bullet.y += bullet.vy * dt;
    bullet.life -= dt;
    if (bullet.life <= 0 || bullet.x < 0 || bullet.x > WORLD.width || bullet.y < 0 || bullet.y > WORLD.height) bullet.dead = true;
  }
}

function updateShapes(dt) {
  for (const shape of entities) {
    if (shape.kind !== "shape" || shape.dead) continue;
    shape.x += shape.vx * dt;
    shape.y += shape.vy * dt;
    shape.rotation += dt * .22;
    if (shape.x < shape.radius || shape.x > WORLD.width - shape.radius) shape.vx *= -1;
    if (shape.y < shape.radius || shape.y > WORLD.height - shape.radius) shape.vy *= -1;
  }
}

function updatePickups(dt) {
  for (const food of entities) {
    if (food.kind === "food") food.pulse += dt * 3;
  }
}

function handleCollisions(dt) {
  const tanks = entities.filter(e => !e.kind && !e.dead);
  const bullets = entities.filter(e => e.kind === "bullet" && !e.dead);
  const shapes = entities.filter(e => e.kind === "shape" && !e.dead);

  for (const bullet of bullets) {
    for (const target of [...tanks, ...shapes]) {
      if (target === bullet.owner || distance(bullet, target) > bullet.radius + target.radius) continue;
      bullet.dead = true;
      damage(target, bullet.damage, bullet.owner);
      burst(bullet.x, bullet.y, target.color || COLORS.white, 7, .35);
      break;
    }
  }

  for (let i = 0; i < tanks.length; i++) {
    for (let j = i + 1; j < tanks.length; j++) {
      const a = tanks[i];
      const b = tanks[j];
      const dist = distance(a, b);
      if (dist >= a.radius + b.radius) continue;
      const angle = angleTo(a, b);
      const overlap = (a.radius + b.radius - dist) / 2;
      a.x -= Math.cos(angle) * overlap;
      b.x += Math.cos(angle) * overlap;
      a.y -= Math.sin(angle) * overlap;
      b.y += Math.sin(angle) * overlap;
      damage(a, 5 * dt, b);
      damage(b, 5 * dt, a);
    }
  }

  for (const tank of tanks) {
    for (const food of entities) {
      if (food.kind !== "food" || food.dead || distance(tank, food) > tank.radius + food.radius) continue;
      food.dead = true;
      gainXp(tank, food.xp);
      burst(food.x, food.y, food.color, 4, .25);
    }
  }
}

function damage(target, amount, attacker) {
  if (target.dead) return;
  target.health -= amount;
  target.hitFlash = .12;
  if (target.health <= 0) {
    target.dead = true;
    if (target.kind === "shape") {
      gainXp(attacker, target.xp);
      addFloatingText(target.x, target.y, `+${target.xp} XP`, target.color);
      burst(target.x, target.y, target.color, 18, .8);
    } else {
      attacker.score += Math.round(target.score * .35 + 100);
      attacker.kills++;
      gainXp(attacker, 90 + target.level * 15);
      burst(target.x, target.y, target.color, 28, 1);
      addFloatingText(target.x, target.y, "ELIMINADO", COLORS.red);
      if (target.isPlayer) endGame();
      else scheduleBotRespawn(target);
    }
  }
}

function gainXp(tank, amount) {
  if (!tank || tank.dead) return;
  tank.xp += amount;
  tank.score += amount;
  while (tank.xp >= tank.xpNeeded) {
    tank.xp -= tank.xpNeeded;
    tank.level++;
    tank.xpNeeded = Math.round(tank.xpNeeded * 1.32);
    tank.upgradePoints++;
    tank.maxHealth += 12;
    tank.health = tank.maxHealth;
    tank.radius = Math.min(37, tank.radius + 1);
    if (tank.isPlayer) {
      showToast(`NÍVEL ${tank.level} — PONTO DE EVOLUÇÃO`);
      playTone(440, .12, "sine", .05);
      ui.upgradePanel.classList.remove("hidden");
    }
  }
}

function scheduleBotRespawn(bot) {
  bot.respawnTimer = random(4, 7);
  const respawn = () => {
    if (gameState !== "playing") return;
    bot.dead = false;
    bot.health = bot.maxHealth = 80 + bot.level * 10;
    bot.x = random(250, WORLD.width - 250);
    bot.y = random(250, WORLD.height - 250);
    bot.score = bot.level * 120;
  };
  setTimeout(respawn, bot.respawnTimer * 1000);
}

function maintainWorld() {
  const foodCount = entities.filter(e => e.kind === "food" && !e.dead).length;
  const shapeCount = entities.filter(e => e.kind === "shape" && !e.dead).length;
  for (let i = foodCount; i < 90; i++) entities.push(createFood());
  for (let i = shapeCount; i < 35; i++) {
    const roll = Math.random();
    entities.push(createShape(roll < .58 ? "square" : roll < .86 ? "triangle" : "pentagon"));
  }
  entities = entities.filter(e => !e.dead || e.kind === "bullet");
  entities = entities.filter(e => !e.dead || e.kind !== "bullet");
}

function updateCamera() {
  if (!player) return;
  const targetX = clamp(player.x - width / 2, 0, Math.max(0, WORLD.width - width));
  const targetY = clamp(player.y - height / 2, 0, Math.max(0, WORLD.height - height));
  camera.x += (targetX - camera.x) * .12;
  camera.y += (targetY - camera.y) * .12;
}

function updateParticles(dt) {
  for (const p of particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= Math.pow(.08, dt);
    p.vy *= Math.pow(.08, dt);
  }
  particles = particles.filter(p => p.life > 0);
}

function updateFloatingTexts(dt) {
  for (const text of floatingTexts) {
    text.life -= dt;
    text.y -= 32 * dt;
  }
  floatingTexts = floatingTexts.filter(t => t.life > 0);
}

function burst(x, y, color, count, duration) {
  for (let i = 0; i < count; i++) {
    const angle = random(0, Math.PI * 2);
    const speed = random(40, 180);
    particles.push({
      x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
      color, life: random(duration * .5, duration), size: random(2, 6)
    });
  }
}

function addFloatingText(x, y, text, color) {
  floatingTexts.push({ x, y, text, color, life: 1 });
}

function render() {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = "#091522";
  ctx.fillRect(0, 0, width, height);
  ctx.save();
  ctx.translate(-camera.x, -camera.y);
  drawGrid();
  drawWorldBorder();
  for (const entity of entities) {
    if (entity.dead) continue;
    if (entity.kind === "food") drawFood(entity);
    else if (entity.kind === "shape") drawShape(entity);
    else if (entity.kind === "bullet") drawBullet(entity);
  }
  for (const tank of entities) {
    if (!tank.kind && !tank.dead) drawTank(tank);
  }
  drawParticles();
  drawFloatingTexts();
  ctx.restore();
}

function drawGrid() {
  const grid = 80;
  ctx.strokeStyle = "rgba(94, 143, 170, .09)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  const startX = Math.floor(camera.x / grid) * grid;
  const startY = Math.floor(camera.y / grid) * grid;
  for (let x = startX; x < camera.x + width + grid; x += grid) {
    ctx.moveTo(x, camera.y);
    ctx.lineTo(x, camera.y + height);
  }
  for (let y = startY; y < camera.y + height + grid; y += grid) {
    ctx.moveTo(camera.x, y);
    ctx.lineTo(camera.x + width, y);
  }
  ctx.stroke();
}

function drawWorldBorder() {
  ctx.strokeStyle = "rgba(64, 217, 255, .3)";
  ctx.lineWidth = 5;
  ctx.strokeRect(0, 0, WORLD.width, WORLD.height);
}

function drawFood(food) {
  const pulse = 1 + Math.sin(food.pulse) * .16;
  ctx.save();
  ctx.translate(food.x, food.y);
  ctx.scale(pulse, pulse);
  ctx.fillStyle = food.color;
  ctx.shadowColor = food.color;
  ctx.shadowBlur = 10;
  ctx.beginPath();
  ctx.arc(0, 0, food.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawShape(shape) {
  ctx.save();
  ctx.translate(shape.x, shape.y);
  ctx.rotate(shape.rotation);
  ctx.fillStyle = shape.color;
  ctx.strokeStyle = "rgba(4, 12, 22, .42)";
  ctx.lineWidth = 5;
  ctx.beginPath();
  for (let i = 0; i < shape.sides; i++) {
    const angle = i / shape.sides * Math.PI * 2 - Math.PI / 2;
    const x = Math.cos(angle) * shape.radius;
    const y = Math.sin(angle) * shape.radius;
    i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawBullet(bullet) {
  ctx.save();
  ctx.fillStyle = bullet.color;
  ctx.shadowColor = bullet.color;
  ctx.shadowBlur = 14;
  ctx.beginPath();
  ctx.arc(bullet.x, bullet.y, bullet.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawTank(tank) {
  ctx.save();
  ctx.translate(tank.x, tank.y);
  ctx.rotate(tank.angle);
  ctx.fillStyle = "#172637";
  ctx.strokeStyle = "rgba(2, 8, 15, .55)";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.roundRect(0, -11, 43, 22, 8);
  ctx.fill();
  ctx.stroke();
  ctx.rotate(-tank.angle);
  ctx.fillStyle = tank.hitFlash > 0 ? "#fff" : tank.color;
  ctx.strokeStyle = "rgba(3, 10, 18, .55)";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 0, tank.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "rgba(255,255,255,.16)";
  ctx.beginPath();
  ctx.arc(-7, -8, tank.radius * .42, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  if (tank.isPlayer || tank.level >= 3) {
    ctx.font = "700 11px Inter, sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = "#eef7ff";
    ctx.fillText(tank.name, tank.x, tank.y - tank.radius - 15);
    ctx.fillStyle = "rgba(0,0,0,.45)";
    ctx.fillRect(tank.x - 24, tank.y - tank.radius - 9, 48, 5);
    ctx.fillStyle = tank.isPlayer ? COLORS.cyan : COLORS.red;
    ctx.fillRect(tank.x - 24, tank.y - tank.radius - 9, 48 * tank.health / tank.maxHealth, 5);
  }
}

function drawParticles() {
  for (const p of particles) {
    ctx.globalAlpha = clamp(p.life * 2, 0, 1);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawFloatingTexts() {
  ctx.font = "800 13px 'Barlow Condensed', sans-serif";
  ctx.textAlign = "center";
  for (const text of floatingTexts) {
    ctx.globalAlpha = clamp(text.life * 2, 0, 1);
    ctx.fillStyle = text.color;
    ctx.fillText(text.text, text.x, text.y);
  }
  ctx.globalAlpha = 1;
}

function updateHud() {
  if (!player) return;
  ui.level.textContent = `NÍVEL ${player.level}`;
  ui.score.textContent = `${Math.floor(player.score)} XP`;
  ui.xpFill.style.width = `${clamp(player.xp / player.xpNeeded * 100, 0, 100)}%`;
  ui.healthFill.style.width = `${clamp(player.health / player.maxHealth * 100, 0, 100)}%`;
  ui.points.textContent = `${player.upgradePoints} ponto${player.upgradePoints === 1 ? "" : "s"}`;
  ui.status.textContent = `${entities.filter(e => !e.kind && !e.dead).length} tanques na arena`;
  const leaders = entities
    .filter(e => !e.kind && !e.dead)
    .sort((a, b) => b.score - a.score)
    .slice(0, 6);
  ui.leaderboard.innerHTML = leaders.map(tank =>
    `<li>${escapeHtml(tank.name)} <span>${Math.floor(tank.score)}</span></li>`
  ).join("");
}

function renderUpgradePanel() {
  if (!player) return;
  ui.upgradeGrid.innerHTML = UPGRADES.map(upgrade => {
    const level = player.upgrades[upgrade.key];
    return `<button class="upgrade" data-upgrade="${upgrade.key}" ${player.upgradePoints <= 0 || level >= 7 ? "disabled" : ""}>
      <span class="upgrade-icon">${upgrade.icon}</span>
      <span><span class="upgrade-name">${upgrade.name}</span><span class="upgrade-level">${"●".repeat(level)}${"○".repeat(7 - level)}</span></span>
    </button>`;
  }).join("");
}

function buyUpgrade(key) {
  if (!player || player.upgradePoints <= 0 || player.upgrades[key] >= 7) return;
  player.upgrades[key]++;
  player.upgradePoints--;
  if (key === "health") {
    player.maxHealth += 18;
    player.health += 18;
  }
  if (key === "regen") player.health = Math.min(player.maxHealth, player.health + 12);
  renderUpgradePanel();
  playTone(320, .06, "sine", .035);
  showToast(`${UPGRADES.find(item => item.key === key).name} MELHORADO`);
}

function endGame() {
  if (gameState !== "playing") return;
  gameState = "gameover";
  ui.finalScore.textContent = `${Math.floor(player.score)} XP`;
  ui.finalMessage.textContent = `Nível ${player.level} • ${player.kills} eliminações`;
  ui.gameOver.classList.remove("hidden");
  playTone(90, .4, "sawtooth", .05);
}

function togglePause(force) {
  if (gameState !== "playing" && gameState !== "paused") return;
  const shouldPause = typeof force === "boolean" ? force : gameState === "playing";
  gameState = shouldPause ? "paused" : "playing";
  ui.pauseOverlay.classList.toggle("hidden", !shouldPause);
  ui.pauseButton.textContent = shouldPause ? "▶" : "Ⅱ";
}

function showToast(message) {
  clearTimeout(toastTimer);
  ui.toast.textContent = message;
  ui.toast.classList.add("show");
  toastTimer = setTimeout(() => ui.toast.classList.remove("show"), 1800);
}

function escapeText(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
  })[character]);
}

function addChatMessage(name, message, isBot = false, isSystem = false) {
  const item = document.createElement("p");
  item.className = `chat-message${isBot ? " bot" : ""}${isSystem ? " system" : ""}`;
  item.innerHTML = isSystem
    ? escapeText(message)
    : `<strong>${escapeText(name)}:</strong> ${escapeText(message)}`;
  ui.chatMessages.append(item);
  while (ui.chatMessages.children.length > 18) ui.chatMessages.firstElementChild.remove();
  ui.chatMessages.scrollTop = ui.chatMessages.scrollHeight;
}

function sendChatMessage(message) {
  const cleanMessage = message.trim().slice(0, 80);
  if (!cleanMessage || !player) return;
  addChatMessage(player.name, cleanMessage);
  ui.chatInput.value = "";
  if (Math.random() < .55) {
    const bot = entities.find(entity => !entity.kind && !entity.isPlayer && !entity.dead);
    if (bot) {
      window.setTimeout(() => addChatMessage(bot.name, CHAT_REPLIES[Math.floor(Math.random() * CHAT_REPLIES.length)], true), 700);
    }
  }
}

function resetChat() {
  ui.chatMessages.innerHTML = "";
  ui.chatPanel.classList.remove("collapsed");
  ui.chatToggle.textContent = "−";
  addChatMessage("", "Chat offline ativo. Use frases rápidas ou digite.", false, true);
}

function screenToWorld(x, y) {
  return { x: x + camera.x, y: y + camera.y };
}

function escapeHtml(value) {
  const div = document.createElement("div");
  div.textContent = value;
  return div.innerHTML;
}

function ensureAudio() {
  if (!audioContext) audioContext = new (window.AudioContext || window.webkitAudioContext)();
  if (audioContext.state === "suspended") audioContext.resume();
}

function playTone(frequency, duration, type, volume) {
  if (muted || !effectsEnabled || !audioContext) return;
  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();
  oscillator.frequency.value = frequency;
  oscillator.type = type;
  gain.gain.setValueAtTime(volume, audioContext.currentTime);
  gain.gain.exponentialRampToValueAtTime(.001, audioContext.currentTime + duration);
  oscillator.connect(gain).connect(audioContext.destination);
  oscillator.start();
  oscillator.stop(audioContext.currentTime + duration);
}

function updateMusic() {
  ensureAudio();
  if (musicEnabled && !muted) {
    if (!musicOscillator) {
      musicOscillator = audioContext.createOscillator();
      musicGain = audioContext.createGain();
      musicOscillator.type = "sine";
      musicOscillator.frequency.value = 55;
      musicGain.gain.value = .018;
      musicOscillator.connect(musicGain).connect(audioContext.destination);
      musicOscillator.start();
    }
    musicGain.gain.setTargetAtTime(.018, audioContext.currentTime, .15);
  } else if (musicGain) {
    musicGain.gain.setTargetAtTime(0, audioContext.currentTime, .12);
  }
}

function openSettings(type) {
  const audio = type === "audio";
  ui.settingsTitle.textContent = audio ? "Áudio" : "Controles";
  ui.audioSettings.classList.toggle("hidden", !audio);
  ui.controlSettings.classList.toggle("hidden", audio);
  ui.settingsOverlay.classList.remove("hidden");
}

function saveSettings() {
  try {
    localStorage.setItem("la-io-settings", JSON.stringify({ musicEnabled, effectsEnabled, controlMode }));
  } catch {}
}

function updateSettingsUI() {
  ui.musicToggle.classList.toggle("on", musicEnabled);
  ui.effectsToggle.classList.toggle("on", effectsEnabled);
  document.querySelectorAll("[data-control]").forEach(button => {
    button.classList.toggle("active", button.dataset.control === controlMode);
  });
}

function exitGame() {
  gameState = "menu";
  ui.hud.classList.add("hidden");
  ui.gameOver.classList.add("hidden");
  ui.pauseOverlay.classList.add("hidden");
  ui.menu.classList.remove("hidden");
  showToast("VOCÊ SAIU DA ARENA");
  window.setTimeout(() => {
    if (window.self === window.top) window.close();
  }, 350);
}

function loop(now) {
  const dt = Math.min((now - lastTime) / 1000, .033);
  lastTime = now;
  update(dt);
  render();
  requestAnimationFrame(loop);
}

window.addEventListener("resize", resize);
window.addEventListener("keydown", event => {
  keys[event.code] = true;
  if (event.code === "KeyE") ui.upgradePanel.classList.toggle("hidden");
  if (event.code === "Escape") togglePause();
  if (event.code === "Space") event.preventDefault();
});
window.addEventListener("keyup", event => { keys[event.code] = false; });
window.addEventListener("pointermove", event => {
  pointer.x = event.clientX;
  pointer.y = event.clientY;
});
window.addEventListener("pointerdown", event => {
  if (event.pointerType !== "touch" && !event.target.closest("button, input, .chat-panel")) pointer.active = true;
});
window.addEventListener("pointerup", () => { pointer.active = false; });
window.addEventListener("blur", () => {
  keys = {};
  pointer.active = false;
  if (gameState === "playing") togglePause(true);
});

ui.joystick.addEventListener("pointerdown", event => {
  joystick.active = true;
  joystick.id = event.pointerId;
  ui.joystick.setPointerCapture(event.pointerId);
  updateJoystick(event);
});
ui.joystick.addEventListener("pointermove", event => {
  if (joystick.active && event.pointerId === joystick.id) updateJoystick(event);
});
ui.joystick.addEventListener("pointerup", resetJoystick);
ui.joystick.addEventListener("pointercancel", resetJoystick);

function updateJoystick(event) {
  const rect = ui.joystick.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  let dx = event.clientX - cx;
  let dy = event.clientY - cy;
  const max = rect.width * .32;
  const length = Math.hypot(dx, dy);
  if (length > max) {
    dx = dx / length * max;
    dy = dy / length * max;
  }
  joystick.x = dx / max;
  joystick.y = dy / max;
  ui.joystickKnob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
}

function resetJoystick() {
  joystick.active = false;
  joystick.id = null;
  joystick.x = 0;
  joystick.y = 0;
  ui.joystickKnob.style.transform = "translate(-50%, -50%)";
}

ui.aimJoystick.addEventListener("pointerdown", event => {
  event.preventDefault();
  aimJoystick.active = true;
  aimJoystick.id = event.pointerId;
  ui.aimJoystick.classList.add("active");
  ui.aimJoystick.setPointerCapture(event.pointerId);
  updateAimJoystick(event);
});
ui.aimJoystick.addEventListener("pointermove", event => {
  if (aimJoystick.active && event.pointerId === aimJoystick.id) updateAimJoystick(event);
});
ui.aimJoystick.addEventListener("pointerup", resetAimJoystick);
ui.aimJoystick.addEventListener("pointercancel", resetAimJoystick);

function updateAimJoystick(event) {
  const rect = ui.aimJoystick.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  let dx = event.clientX - cx;
  let dy = event.clientY - cy;
  const max = rect.width * .32;
  const length = Math.hypot(dx, dy);
  if (length > max) {
    dx = dx / length * max;
    dy = dy / length * max;
  }
  aimJoystick.x = dx / max;
  aimJoystick.y = dy / max;
  ui.aimKnob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
}

function resetAimJoystick() {
  aimJoystick.active = false;
  aimJoystick.id = null;
  aimJoystick.x = 0;
  aimJoystick.y = 0;
  ui.aimJoystick.classList.remove("active");
  ui.aimKnob.style.transform = "translate(-50%, -50%)";
}

ui.playButton.addEventListener("click", prepareGame);
ui.restartButton.addEventListener("click", startGame);
ui.pauseButton.addEventListener("click", () => togglePause());
ui.resumeButton.addEventListener("click", () => togglePause(false));
ui.muteButton.addEventListener("click", () => {
  muted = !muted;
  ui.muteButton.textContent = muted ? "🔇" : "🔊";
  updateMusic();
  showToast(muted ? "SOM DESATIVADO" : "SOM ATIVADO");
});
ui.audioMenuButton.addEventListener("click", () => openSettings("audio"));
ui.controlsMenuButton.addEventListener("click", () => openSettings("controls"));
ui.exitButton.addEventListener("click", exitGame);
ui.closeSettingsButton.addEventListener("click", () => ui.settingsOverlay.classList.add("hidden"));
ui.settingsOverlay.addEventListener("pointerdown", event => {
  if (event.target === ui.settingsOverlay) ui.settingsOverlay.classList.add("hidden");
});
ui.audioSettings.addEventListener("click", event => {
  const button = event.target.closest("[data-setting]");
  if (!button) return;
  if (button.dataset.setting === "music") musicEnabled = !musicEnabled;
  if (button.dataset.setting === "effects") effectsEnabled = !effectsEnabled;
  updateSettingsUI();
  updateMusic();
  saveSettings();
});
ui.controlSettings.addEventListener("click", event => {
  const button = event.target.closest("[data-control]");
  if (!button) return;
  controlMode = button.dataset.control;
  updateSettingsUI();
  saveSettings();
  showToast(controlMode === "dual" ? "DUAL ANALÓGICO ATIVADO" : "AUTO-MIRA ATIVADA");
});
document.querySelectorAll("[data-mode]").forEach(button => {
  button.addEventListener("click", () => {
    selectedMode = button.dataset.mode;
    document.querySelectorAll("[data-mode]").forEach(item => item.classList.toggle("active", item === button));
    ui.playModeLabel.textContent = selectedMode === "offline" ? "MODO OFFLINE" : "ONLINE EM BETA — EM BREVE";
    if (selectedMode === "online") showToast("ONLINE EM BETA — DISPONÍVEL EM BREVE");
  });
});
ui.orientationButton.addEventListener("click", async () => {
  const granted = await requestLandscapeMode();
  ui.orientationOverlay.classList.add("hidden");
  if (granted) showIntro();
  else showToast("GIRE O CELULAR MANUALMENTE");
});
ui.orientationContinue.addEventListener("click", () => {
  ui.orientationOverlay.classList.add("hidden");
  showIntro();
});
ui.chatToggle.addEventListener("click", () => {
  ui.chatPanel.classList.toggle("collapsed");
  ui.chatToggle.textContent = ui.chatPanel.classList.contains("collapsed") ? "+" : "−";
});
ui.chatForm.addEventListener("submit", event => {
  event.preventDefault();
  sendChatMessage(ui.chatInput.value);
});
ui.quickMessages.addEventListener("click", event => {
  const button = event.target.closest("[data-message]");
  if (button) sendChatMessage(button.dataset.message);
});
ui.upgradeGrid.addEventListener("click", event => {
  const button = event.target.closest("[data-upgrade]");
  if (button) buyUpgrade(button.dataset.upgrade);
});

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(console.error));
}

try {
  const savedName = localStorage.getItem("la-io-player-name");
  if (savedName) ui.playerName.value = savedName;
  const savedSettings = JSON.parse(localStorage.getItem("la-io-settings") || "null");
  if (savedSettings) {
    musicEnabled = savedSettings.musicEnabled !== false;
    effectsEnabled = savedSettings.effectsEnabled !== false;
    controlMode = savedSettings.controlMode === "auto" ? "auto" : "dual";
  }
} catch {}

updateSettingsUI();
resize();
requestAnimationFrame(loop);

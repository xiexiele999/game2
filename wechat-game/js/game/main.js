/**
 * js/game/main.js — 瑞羊迎福微信小游戏主控
 * 职责：画布与视口适配、触摸输入分发、状态机、主循环、碰撞与计分、生命周期挂钩
 */
var platform = require('../platform/platform.js');
var app = require('../../app.js');
var cfg = require('../core/config.js');
var bg = require('../render/background.js');
var sprites = require('../render/sprites.js');
var audio = require('./audio.js');
var ui = require('./ui.js');
var ads = require('./ads.js');
var rank = require('./rank.js');

var W = cfg.W, H = cfg.H, C = cfg.C;

var sys = platform.getSystemInfo();
var screenW = sys.windowWidth || 375;
var screenH = sys.windowHeight || 667;
var canvas = platform.createCanvas();
var ctx = null;
if (canvas) {
  canvas.width = screenW;
  canvas.height = screenH;
  ctx = canvas.getContext('2d');
  if (ctx && ctx.imageSmoothingEnabled !== undefined) ctx.imageSmoothingEnabled = false;
}

var scale = Math.min(screenW / W, screenH / H);
var offsetX = (screenW - W * scale) / 2;
var offsetY = (screenH - H * scale) / 2;

var state = 'start'; // start | play | pause | over
var pauseReason = '';
var score = 0, level = 1, lives = 3, frame = 0, lastSpawn = 0, shake = 0;
var elapsed = 0, restFrames = 0;
var bannerT = 0, bannerTxt = '', bannerSub = '', bannerColor = C.lightGold;
var overTitle = '福袋撞破啦', newRecord = false;
var doubled = false, rankPrevState = 'start';
var best = 0, bestLevel = 1;

var sheep = {
  x: W / 2, y: H - cfg.SHIP_Y_OFFSET,
  w: cfg.SHIP_W, h: cfg.SHIP_H, speed: cfg.SHIP_SPEED,
  cool: 0, rapid: 0, triple: 0, shield: 0, inv: 0, trail: []
};
var bullets = [], ebullets = [], bags = [], particles = [], pops = [], powerups = [];
var boss = null, bossPending = false;

var activeTouchId = null, dragX = null, autoFire = false;
var running = false, rafId = null, lastTs = 0;

function px(v) { return Math.round(v); }
function toDesignX(clientX) { return (clientX - offsetX) / scale; }
function toDesignY(clientY) { return (clientY - offsetY) / scale; }

function levelProgress() {
  return Math.max(0, Math.min(cfg.levelNeed(level), score - cfg.levelStartScore(level)));
}

function uiOpts() {
  return {
    muted: audio.isMuted(),
    canReward: ads.canShowReward(),
    doubled: doubled,
    best: best,
    bestLevel: bestLevel,
    pauseReason: pauseReason,
    overTitle: overTitle,
    finalScore: score,
    finalLvl: level,
    finalBest: best,
    newRecord: newRecord,
    levelProgress: levelProgress(),
    levelNeed: cfg.levelNeed(level),
    levelTitle: cfg.levelName(level)
  };
}

function loadBest() {
  var v = platform.getStorage(cfg.STORAGE.best);
  if (v === null || v === undefined || v === '') v = platform.getStorage(cfg.STORAGE.legacyBest);
  var n = +(v || 0);
  return isNaN(n) || n < 0 ? 0 : n;
}

function loadBestLevel() {
  var n = +(platform.getStorage(cfg.STORAGE.bestLevel) || 1);
  return isNaN(n) || n < 1 ? 1 : Math.floor(n);
}

function speedScale() {
  return cfg.speedScale(level, levelProgress() / Math.max(1, cfg.levelNeed(level)));
}

function banner(txt, color, sub) {
  bannerTxt = txt;
  bannerSub = sub || '';
  bannerColor = color || C.lightGold;
  bannerT = 90;
}

function burst(x, y, color, n, spread) {
  for (var i = 0; i < n; i++) {
    var a = Math.random() * Math.PI * 2, s = Math.random() * spread + 1;
    particles.push({ x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 1, color: color });
  }
}

function pop(x, y, txt, color) {
  pops.push({ x: x, y: y, txt: txt, color: color, life: 1 });
}

function dist2(a, b) {
  var dx = a.x - b.x, dy = a.y - b.y;
  return dx * dx + dy * dy;
}

function circRect(c, r) {
  return Math.abs(c.x - r.x) < c.r + r.w / 2 && Math.abs(c.y - r.y) < c.r + r.h / 2;
}

function shoot() {
  if (sheep.cool > 0 || state !== 'play') return;
  sheep.cool = sheep.rapid > 0 ? 6 : 12;
  var y = sheep.y - sheep.h / 2 + 6;
  if (sheep.triple > 0) {
    bullets.push(mkBullet(sheep.x, y, 0), mkBullet(sheep.x, y, -3.2), mkBullet(sheep.x, y, 3.2));
  } else {
    bullets.push(mkBullet(sheep.x, y, 0));
  }
  audio.sfx.shoot();
}

function mkBullet(x, y, vx) {
  return { x: x, y: y, vx: vx, r: 4, sp: cfg.BULLET_SPEED };
}

function spawn() {
  var size = 22 + Math.random() * 16;
  var bigChance = Math.min(0.6, 0.25 + (level - 1) * 0.04);
  var isBig = size > 32 || Math.random() < bigChance;
  var driftRange = 1.1 + Math.min(1.8, (level - 1) * 0.14);
  bags.push({
    x: size + Math.random() * (W - size * 2), y: -size, r: size / 2,
    sp: (1.15 + Math.random() * 0.9 + level * 0.1) * speedScale(),
    drift: (Math.random() - 0.5) * driftRange,
    hp: isBig ? 2 : 1, maxhp: isBig ? 2 : 1,
    t: Math.random() * 100 | 0
  });
}

function spawnBoss() {
  boss = {
    x: W / 2, y: -90, r: 58,
    hp: 24 + level * 6, maxhp: 24 + level * 6,
    sp: 1.4, dir: 1, t: 0, cool: 60, entering: true
  };
  bossPending = false;
  banner('福袋王来袭', C.gold);
  audio.sfx.boss();
  audio.setBossMode(true);
  audio.setBossIntensity(0);
  platform.vibrateLight();
}

function dropPower(x, y) {
  if (Math.random() < 0.16) {
    var types = ['rapid', 'triple', 'shield'];
    powerups.push({
      x: x, y: y, r: 11, sp: 1.6,
      type: types[(Math.random() * 3) | 0], t: 0
    });
  }
}

function grantPower(t) {
  if (t === 'rapid') sheep.rapid = cfg.POWER_DURATION;
  if (t === 'triple') sheep.triple = cfg.POWER_DURATION;
  if (t === 'shield') sheep.shield = Math.min(sheep.shield + 1, cfg.MAX_SHIELD);
  pop(sheep.x, sheep.y - 32, t === 'rapid' ? '连发' : (t === 'triple' ? '三向' : '护盾'),
    sprites.powerColor(t));
  audio.sfx.power();
  platform.vibrateLight();
}

function onLevelClear(cleared) {
  bags = [];
  ebullets = [];
  boss = null;
  audio.setBossMode(false);
  bossPending = (level % cfg.BOSS_EVERY === 0);
  restFrames = cfg.CLEAR_REST;
  sheep.inv = Math.max(sheep.inv, cfg.CLEAR_REST + 40);
  lives = Math.min(3, lives + 1);
  audio.sfx.level();
  platform.vibrateLight();
  var sub = bossPending
    ? '第 ' + level + ' 关 · 福袋王来袭！'
    : '下一关：' + cfg.levelName(level) + ' · 回复 1 颗心';
  banner('第 ' + cleared + ' 关通过', C.green, sub);
  if (level > bestLevel) {
    bestLevel = level;
    platform.setStorage(cfg.STORAGE.bestLevel, bestLevel);
  }
  platform.reportAnalytics('level_clear', { level: cleared, score: score });
}

function checkLevel() {
  while (score >= cfg.levelGoal(level)) {
    var cleared = level;
    level++;
    onLevelClear(cleared);
  }
}

function addScore(n, x, y) {
  score += n;
  if (x !== null && x !== undefined) pop(x, y, '+' + n, C.lightGold);
  checkLevel();
}

function hurt() {
  if (sheep.inv > 0) return;
  if (sheep.shield > 0) {
    sheep.shield--;
    sheep.inv = 40;
    burst(sheep.x, sheep.y, C.gold, 18, 4);
    audio.sfx.hit();
    shake = 10;
    platform.vibrateLight();
    return;
  }
  lives--;
  sheep.inv = cfg.INVINCIBLE_FRAMES;
  shake = 16;
  audio.sfx.hurt();
  burst(sheep.x, sheep.y, C.brightRed, 26, 5);
  platform.vibrateLight();
  if (lives <= 0) gameOver('lives');
}

function reset() {
  score = 0; level = 1; lives = 3; frame = 0; lastSpawn = 0; shake = 0;
  elapsed = 0; restFrames = 0; bannerT = 0; bannerTxt = ''; bannerSub = '';
  overTitle = '福袋撞破啦'; newRecord = false; doubled = false;
  bullets = []; ebullets = []; bags = []; particles = []; pops = []; powerups = [];
  boss = null; bossPending = false;
  activeTouchId = null; dragX = null; autoFire = false; pauseReason = '';
  sheep.x = W / 2;
  sheep.cool = 0; sheep.rapid = 0; sheep.triple = 0; sheep.shield = 0;
  sheep.inv = 90;
  sheep.trail = [];
  audio.resetMusic();
  bg.init();
}

function startGame() {
  audio.unlock();
  reset();
  audio.setMusicState('play');
  audio.sfx.start();
  state = 'play';
  startLoop();
}

function exitToMenu() {
  state = 'start';
  activeTouchId = null; dragX = null; autoFire = false; pauseReason = '';
  audio.setBossMode(false);
  audio.setMusicState('menu');
  audio.resume();
  startLoop();
}

function gameOver(reason) {
  state = 'over';
  activeTouchId = null; dragX = null; autoFire = false;
  audio.setBossMode(false);
  audio.setMusicState('off');
  audio.sfx.end();
  newRecord = score > best;
  if (newRecord) {
    best = score;
    platform.setStorage(cfg.STORAGE.best, best);
    app.globalData.best = best;
  }
  overTitle = '福袋撞破啦';
  platform.vibrateLight();
  rank.uploadScore(score);
  platform.reportAnalytics('game_over', { score: score, level: level, reason: reason });
  // 延时展示插屏，先让玩家看到结算页；广告未配置或频率受限时自动跳过
  setTimeout(function () {
    if (state === 'over') ads.showInterstitial();
  }, 500);
}

function openRank() {
  rankPrevState = state === 'rank' ? 'start' : state;
  state = 'rank';
  activeTouchId = null;
  dragX = null;
  autoFire = false;
  rank.open();
  platform.reportAnalytics('rank_open');
}

function closeRank() {
  rank.close();
  state = rankPrevState || 'start';
  lastTs = 0;
}

function onRewardComplete() {
  score *= 2;
  doubled = true;
  if (score > best) {
    best = score;
    platform.setStorage(cfg.STORAGE.best, best);
    app.globalData.best = best;
  }
  rank.uploadScore(score);
  platform.reportAnalytics('reward_complete', { score: score });
}

function togglePause() {
  if (state === 'play') {
    state = 'pause';
    pauseReason = '';
    activeTouchId = null; dragX = null; autoFire = false;
    audio.pauseMusic();
  } else if (state === 'pause') {
    state = 'play';
    pauseReason = '';
    audio.unlock();
    audio.resumeMusic();
    lastTs = 0;
  }
}

function handleButton(id) {
  switch (id) {
    case 'start':
    case 'restart': startGame(); break;
    case 'resume': togglePause(); break;
    case 'exit': exitToMenu(); break;
    case 'pause': togglePause(); break;
    case 'mute': audio.toggleMute(); break;
    case 'rank': openRank(); break;
    case 'closeRank': closeRank(); break;
    case 'reward': ads.showReward(onRewardComplete); break;
    default: break;
  }
}

function onTouchStart(res) {
  audio.unlock();
  var list = res && res.changedTouches;
  if (!list || !list.length) return;
  var t = list[0];
  var x = toDesignX(t.clientX), y = toDesignY(t.clientY);
  var hit = ui.hitTest(x, y, ui.getButtons(state, uiOpts()));
  if (hit) {
    if (activeTouchId === null || t.identifier === activeTouchId) handleButton(hit.id);
    return;
  }
  if (state === 'play' && activeTouchId === null) {
    activeTouchId = t.identifier;
    dragX = Math.max(sheep.w / 2, Math.min(W - sheep.w / 2, x));
    autoFire = true;
    shoot();
  }
}

function onTouchMove(res) {
  if (state !== 'play' || activeTouchId === null) return;
  var list = res && res.touches;
  if (!list) return;
  for (var i = 0; i < list.length; i++) {
    if (list[i].identifier === activeTouchId) {
      dragX = Math.max(sheep.w / 2, Math.min(W - sheep.w / 2, toDesignX(list[i].clientX)));
      break;
    }
  }
}

function onTouchEnd(res) {
  if (activeTouchId === null) return;
  var list = res && res.changedTouches;
  if (!list) return;
  for (var i = 0; i < list.length; i++) {
    if (list[i].identifier === activeTouchId) {
      activeTouchId = null;
      dragX = null;
      autoFire = false;
      break;
    }
  }
}

function pauseForBackground(reason) {
  // 抖音 iOS 广告播放/关闭会触发 onHide/onShow，广告期间由 ads 的回调统一接管
  if (ads.isShowing()) return;
  if (state === 'play' || state === 'pause') audio.pauseMusic();
  audio.suspend();
  activeTouchId = null;
  dragX = null;
  autoFire = false;
  // 任何界面切后台都应停止帧循环，避免后台空转与切回瞬间 dt 跳变
  stopLoop();
  if (state === 'play' || state === 'pause') {
    state = 'pause';
    pauseReason = reason;
    draw();
  }
}

function resumeFromBackground() {
  if (ads.isShowing()) return;
  app.globalData.pausedByHide = false;
  // 无条件解除 suspend；发声与否由 audio 内部按静音状态决定，避免取消静音后无声
  audio.resume();
  if (state === 'pause') pauseReason = '';
  startLoop();
}

function pauseForAd() {
  if (state === 'play') audio.pauseMusic();
  audio.suspend();
  if (state === 'play') {
    state = 'pause';
    pauseReason = 'ad';
    activeTouchId = null;
    dragX = null;
    autoFire = false;
  }
  stopLoop();
  draw();
}

function resumeForAd() {
  if (!audio.isMuted() && !(state === 'pause' && pauseReason === 'hide')) audio.resume();
  if (state === 'pause' && pauseReason === 'ad') {
    state = 'play';
    pauseReason = '';
    audio.resumeMusic();
  }
  lastTs = 0;
  startLoop();
}

function update(dt) {
  frame++;
  var boost = state === 'play' ? 1 : 0.4;
  bg.update(boost);
  if (bannerT > 0 && --bannerT === 0) { bannerTxt = ''; bannerSub = ''; }
  if (shake > 0) shake *= 0.9;
  if (shake < 0.5) shake = 0;
  if (state === 'start') audio.updateMenuMusic();
  if (state !== 'play') return;

  elapsed += dt;
  audio.updateMusic(level, lives);
  if (restFrames > 0) restFrames--;

  if (dragX !== null) sheep.x += (dragX - sheep.x) * 0.35;
  sheep.x = Math.max(sheep.w / 2, Math.min(W - sheep.w / 2, sheep.x));
  if (sheep.cool > 0) sheep.cool--;
  if (sheep.rapid > 0) sheep.rapid--;
  if (sheep.triple > 0) sheep.triple--;
  if (sheep.inv > 0) sheep.inv--;
  if (autoFire && sheep.cool <= 0) shoot();

  sheep.trail.push({ x: sheep.x, y: sheep.y + 22, life: 1 });
  if (sheep.trail.length > 10) sheep.trail.shift();
  for (var ti = 0; ti < sheep.trail.length; ti++) sheep.trail[ti].life -= 0.1;

  for (var bi = 0; bi < bullets.length; bi++) {
    bullets[bi].y -= bullets[bi].sp;
    bullets[bi].x += bullets[bi].vx;
  }
  bullets = bullets.filter(function (bl) { return bl.y > -20; });
  for (var ebi = 0; ebi < ebullets.length; ebi++) {
    ebullets[ebi].x += ebullets[ebi].vx;
    ebullets[ebi].y += ebullets[ebi].vy;
  }
  ebullets = ebullets.filter(function (eb) {
    return eb.y < H + 20 && eb.y > -20 && eb.x > -20 && eb.x < W + 20;
  });

  if (restFrames === 0) {
    if (!boss && !bossPending) {
      var every = cfg.spawnEvery(level, levelProgress() / Math.max(1, cfg.levelNeed(level)));
      if (frame - lastSpawn > every) { spawn(); lastSpawn = frame; }
    }
    if (bossPending && bags.length === 0) spawnBoss();
  }

  for (var i = 0; i < bags.length; i++) {
    var e = bags[i];
    e.y += e.sp; e.x += e.drift; e.t++;
    if (e.x < e.r || e.x > W - e.r) e.drift *= -1;
  }
  for (var ei = 0; ei < bags.length; ei++) {
    var bag = bags[ei];
    for (var bli = 0; bli < bullets.length; bli++) {
      var bl = bullets[bli];
      if (dist2(bag, bl) < (bag.r + bl.r) * (bag.r + bl.r)) {
        bl.dead = true;
        bag.hp--;
        burst(bl.x, bl.y, C.lightGold, 5, 3);
        audio.sfx.hit();
        if (bag.hp <= 0) {
          bag.dead = true;
          addScore(1, bag.x, bag.y);
          burst(bag.x, bag.y, C.brightRed, 16, 4);
          dropPower(bag.x, bag.y);
          shake = 5;
        }
      }
    }
  }
  if (boss && !boss.entering) {
    for (var bbi = 0; bbi < bullets.length; bbi++) {
      var bbl = bullets[bbi];
      if (dist2(boss, bbl) < (boss.r + bbl.r) * (boss.r + bbl.r)) {
        bbl.dead = true;
        boss.hp--;
        burst(bbl.x, bbl.y, C.lightGold, 4, 3);
        if (boss.hp <= 0) {
          for (var q = 0; q < 60; q++) {
            burst(boss.x + (Math.random() - 0.5) * boss.r,
              boss.y + (Math.random() - 0.5) * boss.r, C.gold, 1, 6);
          }
          var bx = boss.x, by = boss.y;
          var beforeLevel = level;
          boss = null;
          audio.setBossMode(false);
          addScore(10, bx, by);
          audio.sfx.boom();
          shake = 22;
          if (level === beforeLevel) banner('迎福成功', C.green);
          break;
        }
      }
    }
  }
  bullets = bullets.filter(function (bl) { return !bl.dead; });

  if (boss) {
    boss.t++;
    audio.setBossIntensity(1 - boss.hp / boss.maxhp);
    if (boss.entering) {
      boss.y += 2;
      if (boss.y >= 110) { boss.y = 110; boss.entering = false; }
    } else {
      boss.x += boss.sp * boss.dir;
      if (boss.x < boss.r || boss.x > W - boss.r) boss.dir *= -1;
      if (--boss.cool <= 0) {
        boss.cool = Math.max(28, 70 - level * 2);
        var ang = Math.atan2(sheep.y - boss.y, sheep.x - boss.x);
        for (var k = -1; k <= 1; k++) {
          var a = ang + k * 0.28;
          ebullets.push({
            x: boss.x, y: boss.y + boss.r,
            vx: Math.cos(a) * 3.4, vy: Math.sin(a) * 3.4, r: 6
          });
        }
        audio.sfx.shoot();
      }
    }
    if (circRect(boss, sheep)) hurt();
  }

  for (var ebi2 = 0; ebi2 < ebullets.length; ebi2++) {
    var eb2 = ebullets[ebi2];
    if (dist2(eb2, sheep) < (eb2.r + 14) * (eb2.r + 14)) {
      eb2.dead = true;
      hurt();
    }
  }
  ebullets = ebullets.filter(function (eb) { return !eb.dead; });
  for (var ei2 = 0; ei2 < bags.length; ei2++) {
    var bag2 = bags[ei2];
    if (circRect(bag2, sheep)) { bag2.dead = true; hurt(); }
    else if (bag2.y - bag2.r > H) bag2.dead = true;
  }
  bags = bags.filter(function (bag) { return !bag.dead; });
  for (var pi = 0; pi < powerups.length; pi++) {
    var p = powerups[pi];
    p.y += p.sp; p.t++;
    if (dist2(p, sheep) < (p.r + 16) * (p.r + 16)) {
      p.dead = true;
      grantPower(p.type);
    }
  }
  powerups = powerups.filter(function (p) { return !p.dead && p.y < H + 20; });
  for (var part = 0; part < particles.length; part++) {
    var pt = particles[part];
    pt.x += pt.vx; pt.y += pt.vy; pt.vy += 0.05; pt.life -= 0.03;
  }
  particles = particles.filter(function (pt) { return pt.life > 0; });
  for (var poi = 0; poi < pops.length; poi++) {
    pops[poi].y -= 0.6;
    pops[poi].life -= 0.02;
  }
  pops = pops.filter(function (po) { return po.life > 0; });
}

function draw() {
  if (!ctx) return;
  ctx.fillStyle = '#070614';
  ctx.fillRect(0, 0, screenW, screenH);
  ctx.save();
  ctx.translate(offsetX, offsetY);
  ctx.scale(scale, scale);
  ctx.beginPath();
  ctx.rect(0, 0, W, H);
  ctx.clip();

  bg.draw(ctx, elapsed + frame * 0.016);
  ctx.save();
  if (shake > 0.5) ctx.translate(px((Math.random() - 0.5) * shake), px((Math.random() - 0.5) * shake));

  for (var bi = 0; bi < bullets.length; bi++) sprites.drawBullet(ctx, bullets[bi]);
  for (var ebi = 0; ebi < ebullets.length; ebi++) sprites.drawEBullet(ctx, ebullets[ebi]);
  for (var gi = 0; gi < bags.length; gi++) sprites.drawFuBag(ctx, bags[gi], false);
  if (boss) sprites.drawBoss(ctx, boss, W);
  for (var pi = 0; pi < powerups.length; pi++) sprites.drawPower(ctx, powerups[pi]);

  if (state === 'play' || state === 'pause') {
    for (var ti = 0; ti < sheep.trail.length; ti++) {
      var tr = sheep.trail[ti];
      if (tr.life <= 0) continue;
      ctx.fillStyle = tr.life > 0.5 ? C.gold : C.red;
      var s = Math.max(2, (tr.life * 6) | 0);
      ctx.fillRect(px(tr.x - s / 2), px(tr.y), s, s);
    }
    if (!(sheep.inv > 0 && (frame >> 2) % 2 === 0)) {
      if (sheep.shield > 0) sprites.drawShield(ctx, sheep.x, sheep.y, frame, frame);
      sprites.drawSheep(ctx, sheep.x, sheep.y, frame);
    }
  }

  for (var pa = 0; pa < particles.length; pa++) {
    var pt = particles[pa];
    if (pt.life <= 0) continue;
    var ps = Math.max(2, (pt.life * 4) | 0);
    ctx.fillStyle = pt.color;
    ctx.fillRect(px(pt.x), px(pt.y), ps, ps);
  }
  ctx.font = 'bold 11px ' + cfg.FONT;
  ctx.textAlign = 'center';
  for (var po = 0; po < pops.length; po++) {
    ctx.fillStyle = pops[po].color;
    ctx.fillText(pops[po].txt, px(pops[po].x), px(pops[po].y));
  }
  ctx.restore();

  if (bannerT > 0 && state === 'play') ui.drawBanner(ctx, bannerTxt, bannerColor, bannerSub);

  if (state === 'play' || state === 'pause') {
    ui.drawHUD(ctx, {
      score: score, level: level, lives: lives, best: best, bestLevel: bestLevel,
      levelProgress: levelProgress(), levelNeed: cfg.levelNeed(level),
      levelTitle: cfg.levelName(level), state: state
    });
    var ctrlBtns = ui.getButtons('play', uiOpts());
    for (var cbi = 0; cbi < ctrlBtns.length; cbi++) ui.drawButton(ctx, ctrlBtns[cbi]);
  }
  if (state === 'rank') {
    ui.drawRankFrame(ctx, rank.getLocalBest(), rank.isAvailable());
    rank.drawTo(ctx, ui.RANK_RECT.x, ui.RANK_RECT.y);
    ui.drawButton(ctx, ui.getButtons('rank')[0]);
  } else if (state === 'start' || state === 'pause' || state === 'over') {
    ui.drawOverlay(ctx, state, uiOpts());
  }
  ctx.restore();
}

function loop(ts) {
  if (!running) return;
  var dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 1 / 60;
  lastTs = ts;
  update(dt);
  draw();
  rafId = platform.onFrame(loop);
}

function startLoop() {
  if (running) return;
  running = true;
  lastTs = 0;
  if (rafId !== null) { platform.cancelFrame(rafId); rafId = null; }
  rafId = platform.onFrame(loop);
}

function stopLoop() {
  running = false;
  if (rafId !== null) { platform.cancelFrame(rafId); rafId = null; }
}

/** 游戏入口，由 game.js 调用 */
function start() {
  app.globalData.launchOptions = platform.getLaunchOptions();
  app.globalData.platform = platform.name();
  best = loadBest();
  bestLevel = loadBestLevel();
  app.globalData.best = best;
  audio.init();
  audio.setMusicState('menu');
  bg.init();
  rank.init(best);
  ads.init({ onPause: pauseForAd, onResume: resumeForAd });
  platform.checkPrivacy(function () {}, function (res) {
    console.warn('[game] privacy authorize declined:', res && res.errMsg ? res.errMsg : res);
  });
  platform.reportAnalytics('game_start', { platform: platform.name() });

  app.registerLifecycle({
    onShow: resumeFromBackground,
    onHide: function () { pauseForBackground('hide'); },
    onAudioInterruptionBegin: function () { pauseForBackground('audio'); },
    onAudioInterruptionEnd: resumeFromBackground,
    onError: function (msg) { console.error('[game] runtime error:', msg); },
    onUnhandledRejection: function (res) { console.error('[game] unhandled rejection:', res); }
  });
  platform.registerAppLifecycle();

  platform.onTouchStart(onTouchStart);
  platform.onTouchMove(onTouchMove);
  platform.onTouchEnd(onTouchEnd);
  platform.onTouchCancel(onTouchEnd);

  draw();
  startLoop();
}

module.exports = {
  start: start,
  // 供工具链 / 自动化测试查询内部状态，不影响运行时行为
  getDebugState: function () {
    return {
      state: state, score: score, level: level, lives: lives,
      best: best, bestLevel: bestLevel, pausedByHide: pauseReason,
      levelProgress: levelProgress(), levelNeed: cfg.levelNeed(level),
      restFrames: restFrames,
      boss: !!boss,
      bossBgm: audio.isBossMode(),
      musicState: audio.getMusicState(),
      musicTier: audio.musicTier(level),
      doubled: doubled, platform: platform.name(),
      rankAvailable: rank.isAvailable(),
      canReward: ads.canShowReward(),
      canvasSize: [screenW, screenH], scale: scale,
      offset: [offsetX, offsetY]
    };
  }
};

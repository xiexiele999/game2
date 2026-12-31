/**
 * js/game/main.js — 瑞羊迎福微信小游戏主控
 * 职责：画布与视口适配、触摸输入分发、状态机、主循环、碰撞与计分、生命周期挂钩
 */
var platform = require('../platform/platform.js');
var pconf = require('../platform/config.js');
var app = require('../../app.js');
var cfg = require('../core/config.js');
var wp = require('../core/weapons.js');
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
// 高分屏：按设备像素比放大画布真实像素，文字与描边在手机上才不会发糊
// 上限 2：Boss 关逐帧叠加多层全屏渐变，3x 在中低端机易造成 GPU 过载与帧循环停摆
var dpr = Math.min(2, Math.max(1, sys.pixelRatio || sys.devicePixelRatio || 1));
var canvas = platform.createCanvas();
var ctx = null;
if (canvas) {
  canvas.width = Math.round(screenW * dpr);
  canvas.height = Math.round(screenH * dpr);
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
var overTitle = '福气盈门，本轮收官', newRecord = false;
var complianceKind = null;
var doubled = false, revivedUsed = false, rankPrevState = 'start';
var best = 0, bestLevel = 1;

var sheep = {
  x: W / 2, y: H - cfg.SHIP_Y_OFFSET,
  w: cfg.SHIP_W, h: cfg.SHIP_H, speed: cfg.SHIP_SPEED,
  cool: 0, shield: 0, inv: 0, trail: [], weapons: {},
  thunderT: 110, wingT: 0, phoenixT: 180
};
var bullets = [], ebullets = [], bags = [], particles = [], pops = [], powerups = [];
var bolts = [], blasts = [], phoenixes = [];
var boss = null, bossPending = false;
var lastWeapon = null, uidSeq = 0;

var activeTouchId = null, dragX = null, dragY = null, autoFire = false;
var running = false, rafId = null, lastTs = 0;
var lastFrameAt = 0, frameErrors = 0, consecutiveErrors = 0, watchdogId = null;

function px(v) { return Math.round(v); }
function toDesignX(clientX) { return (clientX - offsetX) / scale; }
function toDesignY(clientY) { return (clientY - offsetY) / scale; }
function clampShipX(x) { return Math.max(sheep.w / 2, Math.min(W - sheep.w / 2, x)); }
function clampShipY(y) {
  return Math.max(sheep.h / 2 + cfg.SHIP_TOP_MARGIN,
    Math.min(H - sheep.h / 2 - cfg.SHIP_BOTTOM_MARGIN, y));
}

function levelProgress() {
  return Math.max(0, Math.min(cfg.levelNeed(level), score - cfg.levelStartScore(level)));
}

function activeWeapons() {
  var out = [];
  for (var k in sheep.weapons) {
    var st = sheep.weapons[k];
    if (st && st.t > 0 && wp.WMAP[k]) {
      out.push({ id: k, ch: wp.WMAP[k].ch, name: wp.WMAP[k].name, color: wp.WMAP[k].color, lv: st.lv });
    }
  }
  return out;
}

function uiOpts() {
  return {
    muted: audio.isMuted(),
    canRevive: !revivedUsed && state === 'over' && ads.canShowReward(),
    canDouble: !doubled && ads.canShowReward(),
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

function wlv(id) { return wp.wlv(sheep, id); }

function mkBullet(x, y, vx, sp) {
  var s = sp || cfg.BULLET_SPEED;
  return { x: x, y: y, vx: vx, vy: -s, r: 4, dmg: 1, pierce: 0, hit: [], kind: 'gold' };
}

function enhance(bl, withHeavy) {
  var pl = wlv('pierce'), hl = wlv('homing'), blv = wlv('boom'), hv = withHeavy ? wlv('heavy') : 0;
  if (pl > 0) bl.pierce = pl;
  if (hl > 0) bl.homing = 0.16 + hl * 0.2;
  if (blv > 0) bl.boom = blv;
  if (hv > 0) { bl.kind = 'hammer'; bl.dmg = 1 + hv; bl.r = 5 + hv; bl.vy = -9.5; }
  return bl;
}

function shoot() {
  if (sheep.cool > 0 || state !== 'play') return;
  var rl = wlv('rapid'), tl = wlv('triple'), hl = wlv('heavy');
  var cool = rl > 0 ? [0, 6, 4, 3][rl] : 12;
  sheep.cool = cool * (hl > 0 ? 1.15 : 1);
  var y = sheep.y - sheep.h / 2 + 6;
  var angles = tl === 0 ? [0] : (tl === 1 ? [-3.2, 0, 3.2] :
    (tl === 2 ? [-4.8, -2.4, 0, 2.4, 4.8] : [-6, -4, -2, 0, 2, 4, 6]));
  for (var i = 0; i < angles.length; i++) bullets.push(enhance(mkBullet(sheep.x, y, angles[i], cfg.BULLET_SPEED), true));
  audio.sfx.shoot();
}

function explode(x, y, r, dmg) {
  blasts.push({ x: x, y: y, r: r, life: 1 });
  var p = { x: x, y: y };
  for (var i = 0; i < bags.length; i++) {
    var e = bags[i];
    if (!e.dead && dist2(e, p) < (e.r + r) * (e.r + r)) damageTarget(e, dmg, x, y);
  }
  if (boss && !boss.entering && dist2(boss, p) < (boss.r + r) * (boss.r + r)) damageTarget(boss, dmg, x, y);
}

function damageTarget(t, dmg, hx, hy) {
  if (t.dead) return;
  t.hp -= dmg;
  burst(hx, hy, C.lightGold, 5, 3);
  audio.sfx.hit();
  if (t.hp > 0) return;
  t.dead = true;
  if (t.isBoss) {
    for (var i = 0; i < 60; i++) {
      burst(t.x + (Math.random() - 0.5) * t.r, t.y + (Math.random() - 0.5) * t.r, C.gold, 1, 6);
    }
    var before = level;
    boss = null;
    audio.setBossMode(false);
    addScore(10, t.x, t.y);
    dropPower(t.x, t.y, 3);
    audio.sfx.boom();
    shake = 22;
    platform.vibrateLight();
    if (level === before) banner('迎福成功', C.green);
  } else {
    addScore(1, t.x, t.y);
    burst(t.x, t.y, C.brightRed, 16, 4);
    dropPower(t.x, t.y);
    shake = 5;
  }
}

function spawn() {
  var size = 22 + Math.random() * 16;
  var bigChance = Math.min(0.6, 0.25 + (level - 1) * 0.04);
  var isBig = size > 32 || Math.random() < bigChance;
  var driftRange = 1.1 + Math.min(1.8, (level - 1) * 0.14);
  var hp = isBig ? 2 + Math.floor((level - 1) / 3) : 1;
  bags.push({
    x: size + Math.random() * (W - size * 2), y: -size, r: size / 2,
    sp: (1.15 + Math.random() * 0.9 + level * 0.1) * speedScale(),
    drift: (Math.random() - 0.5) * driftRange,
    hp: hp, maxhp: hp,
    t: Math.random() * 100 | 0, uid: ++uidSeq
  });
}

function spawnBoss() {
  var hp = 30 + level * 7 + Math.floor(level * level * 0.5);
  boss = {
    x: W / 2, y: -90, r: 58,
    hp: hp, maxhp: hp,
    sp: 1.4, dir: 1, t: 0, cool: 60, entering: true,
    isBoss: true, uid: ++uidSeq
  };
  bossPending = false;
  banner('福袋王携福登场', C.gold);
  audio.sfx.boss();
  audio.setBossMode(true);
  audio.setBossIntensity(0);
  platform.vibrateLight();
}

function dropPower(x, y, n) {
  var rate = Math.min(0.3, 0.2 + (level - 1) * 0.01);
  for (var i = 0; i < (n || 1); i++) {
    if (i > 0 || Math.random() < rate) {
      powerups.push({
        x: x + (Math.random() - 0.5) * 20, y: y + (Math.random() - 0.5) * 12,
        r: 12, sp: 1.55, type: wp.pick(level, lastWeapon), t: 0
      });
      lastWeapon = powerups[powerups.length - 1].type;
    }
  }
}

function grantPower(t) {
  var w = wp.WMAP[t], cur = sheep.weapons[t], label;
  if (t === 'shield') {
    sheep.shield = Math.min(sheep.shield + 1, cfg.MAX_SHIELD);
    sheep.inv = Math.max(sheep.inv, 24);
    label = w.name + ' +1';
  } else if (cur) {
    cur.lv = Math.min(wp.MAX_LV, cur.lv + 1);
    cur.t = wp.wdur(t);
    label = w.name + ' · ' + cur.lv + '阶';
  } else {
    sheep.weapons[t] = { lv: 1, t: wp.wdur(t) };
    label = w.name + ' · 1阶';
  }
  pop(sheep.x, sheep.y - 36, label, w.color);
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
  var newWs = wp.unlocksAt(level);
  var sub = bossPending
    ? '第 ' + level + ' 关 · 福袋王携福登场！'
    : '下一关：' + cfg.levelName(level) + ' · 回复 1 颗心';
  if (newWs.length) {
    var names = [];
    for (var ni = 0; ni < newWs.length; ni++) names.push(newWs[ni].ch + '·' + newWs[ni].name);
    sub += ' ｜ ✦ 解锁新兵谱：' + names.join('、');
  }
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
  overTitle = '福气盈门，本轮收官'; newRecord = false; doubled = false; revivedUsed = false;
  bullets = []; ebullets = []; bags = []; particles = []; pops = []; powerups = [];
  bolts = []; blasts = []; phoenixes = [];
  boss = null; bossPending = false; lastWeapon = null; uidSeq = 0;
  activeTouchId = null; dragX = null; dragY = null; autoFire = false; pauseReason = '';
  sheep.x = W / 2;
  sheep.y = H - cfg.SHIP_Y_OFFSET;
  sheep.cool = 0; sheep.shield = 0;
  sheep.inv = 90;
  sheep.trail = []; sheep.weapons = {};
  sheep.thunderT = 110; sheep.wingT = 0; sheep.phoenixT = 180;
  audio.resetMusic();
  bg.init();
}

function startGame() {
  audio.unlock();
  reset();
  state = 'play';
  startLoop();
}

function exitToMenu() {
  state = 'start';
  activeTouchId = null; dragX = null; dragY = null; autoFire = false; pauseReason = '';
  audio.setBossMode(false);
  audio.resume();
  startLoop();
}

function gameOver(reason) {
  state = 'over';
  activeTouchId = null; dragX = null; dragY = null; autoFire = false;
  audio.setBossMode(false);
  audio.sfx.end();
  newRecord = score > best;
  if (newRecord) {
    best = score;
    platform.setStorage(cfg.STORAGE.best, best);
    app.globalData.best = best;
  }
  overTitle = '福气盈门，本轮收官';
  platform.vibrateLight();
  rank.uploadScore(score);
  platform.reportAnalytics('game_over', { score: score, level: level, reason: reason });
}

function openRank() {
  rankPrevState = state === 'rank' ? 'start' : state;
  state = 'rank';
  activeTouchId = null;
  dragX = null; dragY = null;
  autoFire = false;
  rank.open();
  platform.reportAnalytics('rank_open');
}

function closeRank() {
  rank.close();
  state = rankPrevState || 'start';
  lastTs = 0;
}

/** 完整观看「看广告得双倍分数」后：分数翻倍并同步本机历史最高分 */
function onRewardComplete() {
  var beforeBest = best;
  score *= 2;
  doubled = true;
  if (score > best) {
    best = score;
    platform.setStorage(cfg.STORAGE.best, best);
    app.globalData.best = best;
  }
  if (score > beforeBest) newRecord = true;
  rank.uploadScore(score);
  platform.reportAnalytics('reward_double', { score: score });
}

/** 完整观看「看广告复活」后：原地续关，恢复初始状态并保留当前分数，每局仅一次 */
function onReviveComplete() {
  revivedUsed = true;
  lives = 3;
  sheep.inv = cfg.INVINCIBLE_FRAMES * 2;
  sheep.x = W / 2;
  sheep.y = H - cfg.SHIP_Y_OFFSET;
  sheep.cool = 0;
  sheep.trail = [];
  bullets = []; ebullets = []; bags = []; powerups = [];
  bolts = []; blasts = []; particles = []; pops = [];
  boss = null; bossPending = false;
  activeTouchId = null; dragX = null; dragY = null; autoFire = false;
  pauseReason = '';
  audio.setBossMode(false);
  audio.resetMusic();
  state = 'play';
  banner('福羊复归 · 再战第 ' + level + ' 关', C.lightGold, '本局复活机会已用完');
  platform.reportAnalytics('reward_revive', { score: score, level: level });
  lastTs = 0;
  startLoop();
}

function togglePause() {
  if (state === 'play') {
    state = 'pause';
    pauseReason = '';
    activeTouchId = null; dragX = null; dragY = null; autoFire = false;
  } else if (state === 'pause') {
    state = 'play';
    pauseReason = '';
    audio.unlock();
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
    case 'revive':
      if (!revivedUsed) ads.showReward(onReviveComplete);
      break;
    case 'double':
      if (!doubled) ads.showReward(onRewardComplete);
      break;
    default: break;
  }
}

function onTouchStart(res) {
  audio.unlock();
  var list = res && res.changedTouches;
  if (!list || !list.length) return;
  var t = list[0];
  var x = toDesignX(t.clientX), y = toDesignY(t.clientY);
  if (complianceKind) {
    if (ui.hitTest(x, y, ui.getComplianceDialogButtons())) complianceKind = null;
    return;
  }
  if (state === 'start') {
    var comp = ui.hitTest(x, y, ui.getComplianceButtons());
    if (comp) {
      complianceKind = comp.id === 'age' ? 'age' : 'privacy';
      return;
    }
  }
  if (ads.isPreviewMode() && ads.isShowing()) {
    var pv = ui.hitTest(x, y, ui.getPreviewButtons());
    if (pv) ads.resolvePreview(pv.id === 'previewEnded');
    return;
  }
  var hit = ui.hitTest(x, y, ui.getButtons(state, uiOpts()));
  if (hit) {
    if (activeTouchId === null || t.identifier === activeTouchId) handleButton(hit.id);
    return;
  }
  if (state === 'play' && activeTouchId === null) {
    activeTouchId = t.identifier;
    dragX = clampShipX(x);
    dragY = clampShipY(y);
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
      dragX = clampShipX(toDesignX(list[i].clientX));
      dragY = clampShipY(toDesignY(list[i].clientY));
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
      dragX = null; dragY = null;
      autoFire = false;
      break;
    }
  }
}

function pauseForBackground(reason) {
  // 广告播放期间切后台：同步暂停并等待原生广告关闭后再恢复
  if (ads.isShowing()) { ads.onBackground(); return; }
  audio.suspend();
  activeTouchId = null;
  dragX = null; dragY = null;
  autoFire = false;
  complianceKind = null;
  // 任何界面切后台都应停止帧循环，避免后台空转与切回瞬间 dt 跳变
  stopLoop();
  if (state === 'play' || state === 'pause') {
    state = 'pause';
    pauseReason = reason;
    draw();
  }
}

function resumeFromBackground() {
  app.globalData.pausedByHide = false;
  // 广告仍在展示时维持暂停，由 onClose 统一恢复；若已在后台关闭则在此恢复
  if (ads.onForeground()) return;
  // 无条件解除 suspend；发声与否由 audio 内部按静音状态决定，避免取消静音后无声
  audio.resume();
  if (state === 'pause') pauseReason = '';
  startLoop();
}

function pauseForAd() {
  audio.suspend();
  if (state === 'play') {
    state = 'pause';
    pauseReason = 'ad';
    activeTouchId = null;
    dragX = null; dragY = null;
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
  }
  lastTs = 0;
  startLoop();
}

function update(dt) {
  frame++;
  var boost = state === 'play' ? 1 : 0.4;
  bg.update(boost, level, !!boss);
  if (bannerT > 0 && --bannerT === 0) { bannerTxt = ''; bannerSub = ''; }
  if (shake > 0) shake *= 0.9;
  if (shake < 0.5) shake = 0;
  if (state !== 'play') return;

  elapsed += dt;
  audio.updateMusic(level);
  if (restFrames > 0) restFrames--;

  if (dragX !== null) {
    sheep.x += (dragX - sheep.x) * 0.35;
    sheep.y += (dragY - sheep.y) * 0.35;
  }
  sheep.x = clampShipX(sheep.x);
  sheep.y = clampShipY(sheep.y);
  if (sheep.cool > 0) sheep.cool--;
  if (sheep.inv > 0) sheep.inv--;
  for (var wk in sheep.weapons) {
    sheep.weapons[wk].t--;
    if (sheep.weapons[wk].t <= 0) delete sheep.weapons[wk];
  }
  if (autoFire && sheep.cool <= 0) shoot();

  var frostLv = wlv('frost');
  var slow = frostLv > 0 ? [0, 0.62, 0.5, 0.38][frostLv] : 1;
  sheep.trail.push({ x: sheep.x, y: sheep.y + 22, life: 1 });
  if (sheep.trail.length > 10) sheep.trail.shift();
  for (var ti = 0; ti < sheep.trail.length; ti++) sheep.trail[ti].life -= 0.1;

  // 兵谱定时技：九霄落雷 / 祥云副炮 / 火凤九霄
  var tl = wlv('thunder'), wl = wlv('wing'), phl = wlv('phoenix');
  if (tl > 0 && --sheep.thunderT <= 0) {
    sheep.thunderT = [0, 105, 78, 55][tl];
    var target = null, maxY = -1e9;
    for (var tsi = 0; tsi < bags.length; tsi++) {
      if (!bags[tsi].dead && bags[tsi].y > maxY) { maxY = bags[tsi].y; target = bags[tsi]; }
    }
    if (!target && boss && !boss.entering) target = boss;
    if (target) {
      bolts.push({ x1: Math.max(20, Math.min(W - 20, target.x + (Math.random() - 0.5) * 30)), x2: target.x, y2: target.y, life: 1 });
      damageTarget(target, 1 + tl, target.x, target.y);
      shake = Math.max(shake, 4);
    }
  }
  if (wl > 0 && --sheep.wingT <= 0) {
    sheep.wingT = [0, 36, 26, 18][wl];
    for (var wd = -1; wd <= 1; wd += 2) bullets.push(enhance(mkBullet(sheep.x + wd * 34, sheep.y, wd * 0.5, 10), false));
  }
  if (phl > 0 && --sheep.phoenixT <= 0) {
    sheep.phoenixT = [0, 170, 130, 95][phl];
    var pdir = Math.random() < 0.5 ? 1 : -1;
    phoenixes.push({ x: pdir > 0 ? -40 : W + 40, y: 110 + Math.random() * 80, dir: pdir, t: 0, n: phl + 2 });
  }
  for (var pi0 = 0; pi0 < phoenixes.length; pi0++) {
    var ph = phoenixes[pi0];
    ph.t++; ph.x += ph.dir * 7.5;
    if (ph.t % 5 === 0) {
      for (var fi = 0; fi < ph.n; fi++) {
        var fbl = enhance(mkBullet(ph.x, ph.y + 8, (fi - (ph.n - 1) / 2) * 1.4, 9.5), false);
        fbl.kind = 'feather'; fbl.dmg = 2; fbl.r = 5; fbl.pierce = Math.max(fbl.pierce, 1);
        bullets.push(fbl);
      }
    }
  }
  phoenixes = phoenixes.filter(function (p) { return p.x > -90 && p.x < W + 90; });

  if (restFrames === 0) {
    if (!boss && !bossPending) {
      var every = cfg.spawnEvery(level, levelProgress() / Math.max(1, cfg.levelNeed(level)));
      if (frame - lastSpawn > every) { spawn(); lastSpawn = frame; }
    }
    if (bossPending && bags.length === 0) spawnBoss();
  }

  // 灵犀追踪与子弹位移
  for (var bi = 0; bi < bullets.length; bi++) {
    var bl0 = bullets[bi];
    if (bl0.homing) {
      var tx = null, td = 1e9;
      for (var hi = 0; hi < bags.length; hi++) {
        var cand = bags[hi];
        if (cand.dead || cand.y >= bl0.y) continue;
        var d = dist2(bl0, cand);
        if (d < td) { td = d; tx = cand; }
      }
      if (boss && !boss.entering && boss.y < bl0.y && dist2(bl0, boss) < td) tx = boss;
      if (tx) {
        var sp = Math.sqrt(bl0.vx * bl0.vx + bl0.vy * bl0.vy);
        var cur = Math.atan2(bl0.vy, bl0.vx), ta = Math.atan2(tx.y - bl0.y, tx.x - bl0.x);
        var diff = ta - cur;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        var na = cur + Math.max(-bl0.homing, Math.min(bl0.homing, diff));
        bl0.vx = Math.cos(na) * sp; bl0.vy = Math.sin(na) * sp;
      }
    }
    bl0.y += bl0.vy; bl0.x += bl0.vx;
  }
  bullets = bullets.filter(function (bl) { return !bl.dead && bl.y > -20 && bl.x > -30 && bl.x < W + 30; });
  for (var ebi = 0; ebi < ebullets.length; ebi++) {
    ebullets[ebi].x += ebullets[ebi].vx * slow;
    ebullets[ebi].y += ebullets[ebi].vy * slow;
  }
  ebullets = ebullets.filter(function (eb) {
    return eb.y < H + 20 && eb.y > -20 && eb.x > -20 && eb.x < W + 20;
  });

  for (var i = 0; i < bags.length; i++) {
    var e = bags[i];
    e.y += e.sp * slow; e.x += e.drift; e.t++;
    if (e.x < e.r || e.x > W - e.r) e.drift *= -1;
  }
  for (var ei = 0; ei < bags.length; ei++) {
    var bag = bags[ei];
    if (restFrames > 0) break;
    for (var bli = 0; bli < bullets.length; bli++) {
      var bl = bullets[bli];
      if (bl.dead || bl.hit.indexOf(bag.uid) >= 0) continue;
      if (dist2(bag, bl) < (bag.r + bl.r) * (bag.r + bl.r)) {
        bl.hit.push(bag.uid);
        if (bl.boom > 0) explode(bl.x, bl.y, 28 + bl.boom * 12, 1);
        damageTarget(bag, bl.dmg, bl.x, bl.y);
        if (bl.pierce > 0) bl.pierce--; else bl.dead = true;
        if (bl.dead) break;
      }
    }
  }
  if (boss && !boss.entering) {
    for (var bbi = 0; bbi < bullets.length; bbi++) {
      var bbl = bullets[bbi];
      if (bbl.dead || bbl.hit.indexOf(boss.uid) >= 0) continue;
      if (dist2(boss, bbl) < (boss.r + bbl.r) * (boss.r + bbl.r)) {
        bbl.hit.push(boss.uid);
        if (bbl.boom > 0) explode(bbl.x, bbl.y, 28 + bbl.boom * 12, 1);
        damageTarget(boss, bbl.dmg, bbl.x, bbl.y);
        if (bbl.pierce > 0) bbl.pierce--; else bbl.dead = true;
        if (!boss || bbl.dead) break;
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

  // 乾坤法轮：护身点化福袋并迎取福珠
  var olv = wlv('orb');
  if (olv > 0) {
    for (var oi = 0; oi < olv; oi++) {
      var oa = frame * 0.08 + oi * Math.PI * 2 / olv;
      var op = { x: sheep.x + Math.cos(oa) * 46, y: sheep.y + Math.sin(oa) * 46 };
      for (var obi = 0; obi < bags.length; obi++) {
        var obe = bags[obi];
        if (!obe.dead && frame - (obe.orbCd || -99) > 14 && dist2(op, obe) < (obe.r + 11) * (obe.r + 11)) {
          obe.orbCd = frame;
          damageTarget(obe, 1, op.x, op.y);
        }
      }
      if (boss && !boss.entering && frame - (boss.orbCd || -99) > 14 && dist2(op, boss) < (boss.r + 11) * (boss.r + 11)) {
        boss.orbCd = frame;
        damageTarget(boss, 1, op.x, op.y);
      }
      for (var obb = 0; obb < ebullets.length; obb++) {
        var oeb = ebullets[obb];
        if (!oeb.dead && dist2(op, oeb) < (oeb.r + 11) * (oeb.r + 11)) {
          oeb.dead = true;
          burst(oeb.x, oeb.y, '#ff9f43', 5, 3);
        }
      }
    }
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
  for (var blt = 0; blt < bolts.length; blt++) bolts[blt].life -= 0.06;
  bolts = bolts.filter(function (b) { return b.life > 0; });
  for (var bst = 0; bst < blasts.length; bst++) blasts[bst].life -= 0.06;
  blasts = blasts.filter(function (e) { return e.life > 0; });
}

function draw() {
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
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

  sprites.drawEffects(ctx, W, H, bolts, blasts, phoenixes, wlv('frost'), frame);
  for (var bi = 0; bi < bullets.length; bi++) sprites.drawBullet(ctx, bullets[bi]);
  for (var ebi = 0; ebi < ebullets.length; ebi++) sprites.drawEBullet(ctx, ebullets[ebi]);
  for (var gi = 0; gi < bags.length; gi++) sprites.drawFuBag(ctx, bags[gi], false);
  if (boss) sprites.drawBoss(ctx, boss, W);
  for (var pi = 0; pi < powerups.length; pi++) sprites.drawPower(ctx, powerups[pi], wlv(powerups[pi].type));

  if (state === 'play' || state === 'pause') {
    for (var ti = 0; ti < sheep.trail.length; ti++) {
      var tr = sheep.trail[ti];
      if (tr.life <= 0) continue;
      ctx.fillStyle = tr.life > 0.5 ? C.gold : C.red;
      var s = Math.max(2, (tr.life * 6) | 0);
      ctx.fillRect(px(tr.x - s / 2), px(tr.y), s, s);
    }
    if (!(sheep.inv > 0 && (frame >> 2) % 2 === 0)) {
      if (wlv('wing') > 0) sprites.drawWing(ctx, sheep);
      if (wlv('orb') > 0) sprites.drawOrb(ctx, sheep, frame, wlv('orb'));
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
      levelTitle: cfg.levelName(level), state: state,
      weapons: activeWeapons()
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
  if (state === 'start') {
    ui.drawAgeBadge(ctx);
    ui.drawComplianceFooter(ctx);
  }
  if (complianceKind) ui.drawComplianceDialog(ctx, complianceKind);
  if (ads.isPreviewMode() && ads.isShowing()) ui.drawPreviewOverlay(ctx);
  ctx.restore();
}

function logFrameError(phase, e) {
  frameErrors++;
  consecutiveErrors++;
  if (frameErrors <= 5 || frameErrors % 60 === 0) {
    console.error('[game] ' + phase + ' error #' + frameErrors + ':',
      e && (e.stack || e.message) ? (e.stack || e.message) : e);
  }
  // 连续多帧异常通常是某个瞬时实体/Boss 状态损坏，保守清场避免永久卡死
  if (consecutiveErrors >= 20) {
    consecutiveErrors = 0;
    bullets = []; ebullets = []; particles = []; pops = [];
    if (boss) {
      boss = null;
      bossPending = false;
      audio.setBossMode(false);
    }
    restFrames = 0;
    sheep.inv = Math.max(sheep.inv, cfg.INVINCIBLE_FRAMES);
    if (state === 'play') banner('福气续行', C.lightGold);
  }
}

function loop(ts) {
  if (!running) return;
  lastFrameAt = Date.now();
  var dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 1 / 60;
  lastTs = ts;
  // 逐段异常隔离：单帧出错不能中断 rAF 调度，否则画面与触控永久停摆
  try { update(dt); } catch (eu) { logFrameError('update', eu); }
  try { draw(); } catch (ed) { logFrameError('draw', ed); }
  rafId = platform.onFrame(loop);
}

/** 帧心跳看门狗：部分机型切后台/音频中断后 rAF 不再回调，超时后主动重新调度 */
function startWatchdog() {
  if (watchdogId !== null) return;
  watchdogId = setInterval(function () {
    if (!running) return;
    if (!lastFrameAt || Date.now() - lastFrameAt > 1800) {
      console.warn('[game] frame stall detected, restarting loop');
      lastTs = 0;
      if (rafId !== null) { platform.cancelFrame(rafId); rafId = null; }
      rafId = platform.onFrame(loop);
    }
  }, 1000);
}

function startLoop() {
  if (running) return;
  running = true;
  lastTs = 0;
  lastFrameAt = Date.now();
  if (rafId !== null) { platform.cancelFrame(rafId); rafId = null; }
  rafId = platform.onFrame(loop);
  startWatchdog();
}

function stopLoop() {
  running = false;
  if (rafId !== null) { platform.cancelFrame(rafId); rafId = null; }
  if (watchdogId !== null) { clearInterval(watchdogId); watchdogId = null; }
}

/** 游戏入口，由 game.js 调用 */
function start() {
  app.globalData.launchOptions = platform.getLaunchOptions();
  app.globalData.platform = platform.name();
  best = loadBest();
  bestLevel = loadBestLevel();
  app.globalData.best = best;
  audio.init();
  bg.init();
  rank.init(best);
  ads.init({ onPause: pauseForAd, onResume: resumeForAd });
  // 分享卡片标题统一使用正式游戏名称（与微信后台注册名一致）
  platform.registerShare(pconf.share && pconf.share.title ? pconf.share.title : app.config.name);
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
      sheepX: sheep.x, sheepY: sheep.y,
      best: best, bestLevel: bestLevel, pausedByHide: pauseReason,
      levelProgress: levelProgress(), levelNeed: cfg.levelNeed(level),
      restFrames: restFrames,
      boss: !!boss,
      bossBgm: audio.isBossMode(),
      doubled: doubled, revivedUsed: revivedUsed, platform: platform.name(),
      rankAvailable: rank.isAvailable(),
      canRevive: !revivedUsed && state === 'over' && ads.canShowReward(),
      canDouble: !doubled && ads.canShowReward(),
      adReady: ads.canShowReward(),
      adShowing: ads.isShowing(),
      previewMode: ads.isPreviewMode(),
      dpr: dpr, frameErrors: frameErrors, lastFrameAt: lastFrameAt,
      canvasSize: [screenW, screenH], scale: scale,
      offset: [offsetX, offsetY]
    };
  }
};

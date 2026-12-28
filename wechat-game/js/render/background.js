/**
 * js/render/background.js — 随关卡演进的国潮星域背景
 * 纯 Canvas 代码绘制，零外部素材：远星 / 近星十字光 / 鎏金浮尘 / 流星 /
 * 流动星云 / 赤金极光 / 斜向星河 / 祥云法阵 / 福袋王帝星日晕。
 * 每 2 关切换一套主题并平滑插值过渡，Boss 关叠加赤金危机光环。
 */
var cfg = require('../core/config.js');
var W = cfg.W, H = cfg.H;

var SCENES = [
  { // 1~2 关：子夜星垣（经典紫夜，作为起点）
    name: '子夜星垣',
    top: [11, 10, 31], mid: [28, 18, 51], bottom: [43, 18, 38],
    n1: [155, 70, 165], n2: [217, 43, 43],
    star: [220, 225, 255], midStar: [255, 224, 138], dust: [245, 197, 66],
    aurora: 0, galaxy: 0, rune: 0, shootEvery: 260, flow: 1.00
  },
  { // 3~4 关：丹霞流火（朱红琥珀 + 赤金极光）
    name: '丹霞流火',
    top: [26, 9, 30], mid: [62, 19, 42], bottom: [88, 25, 29],
    n1: [235, 105, 60], n2: [217, 43, 43],
    star: [255, 225, 205], midStar: [255, 208, 120], dust: [255, 176, 86],
    aurora: 1, galaxy: 0, rune: 0, shootEvery: 180, flow: 1.08
  },
  { // 5~6 关：碧落星河（墨青靛蓝 + 斜向银河）
    name: '碧落星河',
    top: [6, 17, 35], mid: [13, 39, 68], bottom: [28, 29, 62],
    n1: [60, 190, 220], n2: [140, 90, 220],
    star: [205, 240, 255], midStar: [160, 245, 255], dust: [245, 215, 120],
    aurora: 0.6, galaxy: 1, rune: 0, shootEvery: 150, flow: 1.14
  },
  { // 7~8 关：玄霄雷纹（深蓝紫 + 旋转祥云法阵）
    name: '玄霄雷纹',
    top: [12, 10, 32], mid: [32, 24, 66], bottom: [48, 20, 52],
    n1: [120, 90, 230], n2: [230, 70, 140],
    star: [225, 220, 255], midStar: [255, 205, 150], dust: [235, 200, 255],
    aurora: 0.5, galaxy: 0.4, rune: 1, shootEvery: 130, flow: 1.20
  },
  { // 9 关起：九霄鼎盛（玄金绛红，全特效）
    name: '九霄鼎盛',
    top: [30, 12, 24], mid: [62, 26, 32], bottom: [42, 22, 46],
    n1: [245, 170, 60], n2: [225, 55, 55],
    star: [255, 240, 210], midStar: [255, 215, 110], dust: [255, 205, 95],
    aurora: 0.8, galaxy: 0.6, rune: 1, shootEvery: 110, flow: 1.28
  }
];

var FIELDS = ['top', 'mid', 'bottom', 'n1', 'n2', 'star', 'midStar', 'dust',
  'aurora', 'galaxy', 'rune', 'shootEvery', 'flow'];

var starsFar = [];
var starsMid = [];
var dust = [];
var shooting = null;
var shootTimer = 180;
var cur = {};
var target = {};
var sceneIndex = 0;
var bossAura = 0;

function cloneScene(s) {
  var o = {};
  for (var i = 0; i < FIELDS.length; i++) {
    var v = s[FIELDS[i]];
    o[FIELDS[i]] = v && v.length ? v.slice() : v;
  }
  o.bossAura = 0;
  return o;
}

function sceneFor(level, boss) {
  var lv = Math.max(1, level || 1);
  var idx = Math.min(SCENES.length - 1, Math.floor((lv - 1) / 2));
  var o = cloneScene(SCENES[idx]);
  o.bossAura = (boss || lv % cfg.BOSS_EVERY === 0) ? 1 : 0;
  o.name = SCENES[idx].name;
  return o;
}

function blendField(a, b, k) {
  if (a && a.length) {
    for (var i = 0; i < a.length; i++) a[i] += (b[i] - a[i]) * k;
    return a;
  }
  return a + (b - a) * k;
}

function blendTo(dst, src, k) {
  for (var i = 0; i < FIELDS.length; i++) dst[FIELDS[i]] = blendField(dst[FIELDS[i]], src[FIELDS[i]], k);
  dst.bossAura += (src.bossAura - dst.bossAura) * k;
}

function rgb(c, a) {
  var r = Math.round(Math.max(0, Math.min(255, c[0])));
  var g = Math.round(Math.max(0, Math.min(255, c[1])));
  var b = Math.round(Math.max(0, Math.min(255, c[2])));
  return a === undefined ? 'rgb(' + r + ',' + g + ',' + b + ')' : 'rgba(' + r + ',' + g + ',' + b + ',' + a.toFixed(3) + ')';
}

function init() {
  starsFar = [];
  starsMid = [];
  dust = [];
  shooting = null;
  shootTimer = 180;
  for (var i = 0; i < 64; i++) {
    starsFar.push({
      x: Math.random() * W, y: Math.random() * H,
      s: 1 + Math.random() * 1.4, sp: 0.25 + Math.random() * 0.35,
      ph: Math.random() * 6.28, tw: 1.2 + Math.random() * 2.2
    });
  }
  for (var j = 0; j < 30; j++) {
    starsMid.push({
      x: Math.random() * W, y: Math.random() * H,
      s: 2 + Math.random() * 1.6, sp: 0.7 + Math.random() * 0.7,
      ph: Math.random() * 6.28, tw: 1.8 + Math.random() * 2.4
    });
  }
  for (var k = 0; k < 26; k++) {
    dust.push({
      x: Math.random() * W, y: Math.random() * H,
      r: 1 + Math.random() * 2, sp: 0.25 + Math.random() * 0.5,
      ph: Math.random() * 6.28, drift: (Math.random() - 0.5) * 0.45
    });
  }
  cur = cloneScene(SCENES[0]);
  target = cloneScene(SCENES[0]);
  sceneIndex = 0;
  bossAura = 0;
}

function scrollStars(arr, speed) {
  for (var i = 0; i < arr.length; i++) {
    var s = arr[i];
    s.y += s.sp * speed;
    if (s.y > H + 4) { s.y = -4; s.x = Math.random() * W | 0; }
  }
}

function update(boost, level, boss) {
  var b = boost === undefined ? 1 : boost;
  target = sceneFor(level, boss);
  sceneIndex = Math.min(SCENES.length - 1, Math.floor((Math.max(1, level || 1) - 1) / 2));
  bossAura = target.bossAura;
  blendTo(cur, target, 0.035);

  var flow = b * cur.flow;
  scrollStars(starsFar, flow);
  scrollStars(starsMid, flow);
  for (var i = 0; i < dust.length; i++) {
    var d = dust[i];
    d.y += d.sp * flow;
    d.x += d.drift * flow;
    d.ph += 0.03;
    if (d.y > H + 4) { d.y = -4; d.x = Math.random() * W | 0; }
    if (d.x < -4) d.x = W + 4;
    if (d.x > W + 4) d.x = -4;
  }
  if (--shootTimer <= 0) {
    shooting = {
      x: Math.random() * W * 0.75,
      y: Math.random() * H * 0.25,
      vx: 5 + Math.random() * 3,
      vy: 2.2 + Math.random() * 2,
      life: 1,
      twin: Math.random() < Math.min(0.7, cur.rune * 0.45 + cur.bossAura * 0.3)
    };
    shootTimer = cur.shootEvery * (0.75 + Math.random() * 0.55);
  }
  if (shooting) {
    shooting.x += shooting.vx * flow;
    shooting.y += shooting.vy * flow;
    shooting.life -= 0.018 * flow;
    if (shooting.life <= 0 || shooting.x > W + 60 || shooting.y > H + 60) shooting = null;
  }
}

/** 赤金极光带：丝带起伏，随关卡主题渐显 */
function drawAurora(ctx, t, strength) {
  if (strength <= 0.02) return;
  ctx.save();
  for (var b = 0; b < 2; b++) {
    var yy = H * (0.20 + b * 0.34) + Math.sin(t * 0.32 + b * 2.1) * 22;
    var col = b === 0 ? cur.n1 : cur.n2;
    var grad = ctx.createLinearGradient(0, yy - 62, 0, yy + 78);
    grad.addColorStop(0, rgb(col, 0));
    grad.addColorStop(0.48, rgb(col, 0.15 * strength));
    grad.addColorStop(1, rgb(col, 0));
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-10, yy + Math.sin(t * 0.55 + b) * 18);
    ctx.quadraticCurveTo(W * 0.34, yy - 46 + Math.cos(t * 0.48 + b) * 16,
      W * 0.68, yy + 10 + Math.sin(t * 0.42 + b) * 16);
    ctx.quadraticCurveTo(W * 0.88, yy + 34, W + 10, yy - 10 + Math.cos(t * 0.38 + b) * 12);
    ctx.lineTo(W + 10, yy + 82);
    ctx.lineTo(-10, yy + 82);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/** 斜向星河带：旋转坐标下的星云光带 + 密集微星 */
function drawGalaxy(ctx, t, strength) {
  if (strength <= 0.02) return;
  ctx.save();
  ctx.translate(W * 0.5, H * 0.45);
  ctx.rotate(-0.46);
  var grad = ctx.createRadialGradient(0, 0, 10, 0, 0, W * 0.78);
  grad.addColorStop(0, rgb(cur.star, 0.12 * strength));
  grad.addColorStop(0.45, rgb(cur.n1, 0.08 * strength));
  grad.addColorStop(1, rgb(cur.n1, 0));
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse ? ctx.ellipse(0, 0, W * 0.78, 74, 0, 0, Math.PI * 2) : ctx.arc(0, 0, W * 0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = rgb(cur.star, 0.28 * strength);
  for (var i = 0; i < 26; i++) {
    var sx = ((i * 73.13) % (W * 1.3)) - W * 0.65;
    var sy = ((i * 29.71) % 110) - 55;
    var tw = 0.35 + 0.65 * Math.abs(Math.sin(t * (1.2 + i % 5 * 0.3) + i));
    ctx.globalAlpha = tw;
    ctx.fillRect(sx, sy, 1.4, 1.4);
  }
  ctx.restore();
}

/** 旋转祥云法阵：双层圆弧 + 符点，低透明不压前景 */
function drawRune(ctx, t, strength) {
  if (strength <= 0.02) return;
  var cx = W * 0.5, cy = H * 0.42;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(t * 0.06);
  ctx.strokeStyle = rgb(cur.dust, 0.09 * strength);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(0, 0, 130, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 108, 0, Math.PI * 2);
  ctx.stroke();
  for (var i = 0; i < 8; i++) {
    var a = i * Math.PI / 4;
    ctx.beginPath();
    ctx.arc(0, 0, 119, a + 0.08, a + 0.55);
    ctx.strokeStyle = rgb(cur.midStar, 0.16 * strength);
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.fillStyle = rgb(cur.midStar, 0.22 * strength);
    ctx.fillRect(Math.cos(a) * 141 - 1.5, Math.sin(a) * 141 - 1.5, 3, 3);
  }
  ctx.restore();
}

/** 福袋王帝星日晕：赤金脉动光环 + 放射芒 + 边缘呼吸暗角 */
function drawBossAura(ctx, t, strength) {
  if (strength <= 0.02) return;
  var pulse = 0.72 + 0.28 * Math.sin(t * 2.6);
  var cx = W * 0.5, cy = H * 0.28;
  ctx.save();
  var halo = ctx.createRadialGradient(cx, cy, 8, cx, cy, 220);
  halo.addColorStop(0, 'rgba(255,214,120,' + (0.22 * strength * pulse).toFixed(3) + ')');
  halo.addColorStop(0.42, 'rgba(217,43,43,' + (0.16 * strength * pulse).toFixed(3) + ')');
  halo.addColorStop(1, 'rgba(217,43,43,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, W, H);

  ctx.translate(cx, cy);
  ctx.rotate(t * 0.12);
  for (var i = 0; i < 12; i++) {
    var a = i * Math.PI / 6;
    var len = (i % 2 === 0 ? 150 : 105) * pulse;
    ctx.strokeStyle = 'rgba(255,206,110,' + (0.09 * strength * pulse).toFixed(3) + ')';
    ctx.lineWidth = i % 2 === 0 ? 2 : 1;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 34, Math.sin(a) * 34);
    ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
    ctx.stroke();
  }
  ctx.restore();

  var edge = ctx.createRadialGradient(W * 0.5, H * 0.5, H * 0.28, W * 0.5, H * 0.5, H * 0.72);
  edge.addColorStop(0, 'rgba(160,16,26,0)');
  edge.addColorStop(1, 'rgba(160,16,26,' + (0.22 * strength * pulse).toFixed(3) + ')');
  ctx.fillStyle = edge;
  ctx.fillRect(0, 0, W, H);
}

function draw(ctx, t) {
  if (!cur.top) init();
  var g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, rgb(cur.top));
  g.addColorStop(0.55, rgb(cur.mid));
  g.addColorStop(1, rgb(cur.bottom));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  var n1 = ctx.createRadialGradient(
    W * 0.24 + Math.sin(t * 0.22) * 28, H * 0.24 + Math.cos(t * 0.17) * 18, 6,
    W * 0.24, H * 0.24, 185
  );
  n1.addColorStop(0, rgb(cur.n1, 0.20));
  n1.addColorStop(1, rgb(cur.n1, 0));
  ctx.fillStyle = n1;
  ctx.fillRect(0, 0, W, H);

  var n2 = ctx.createRadialGradient(
    W * 0.78 + Math.cos(t * 0.18) * 24, H * 0.72 + Math.sin(t * 0.2) * 20, 6,
    W * 0.78, H * 0.72, 200
  );
  n2.addColorStop(0, rgb(cur.n2, 0.15));
  n2.addColorStop(1, rgb(cur.n2, 0));
  ctx.fillStyle = n2;
  ctx.fillRect(0, 0, W, H);

  drawAurora(ctx, t, cur.aurora);
  drawGalaxy(ctx, t, cur.galaxy);
  drawRune(ctx, t, cur.rune);

  for (var i = 0; i < starsFar.length; i++) {
    var sf = starsFar[i];
    var a = 0.28 + 0.62 * Math.abs(Math.sin(t * sf.tw + sf.ph));
    ctx.fillStyle = rgb(cur.star, a);
    ctx.fillRect(sf.x, sf.y, sf.s, sf.s);
  }
  for (var j = 0; j < starsMid.length; j++) {
    var sm = starsMid[j];
    var am = 0.35 + 0.65 * Math.abs(Math.sin(t * sm.tw + sm.ph));
    ctx.fillStyle = rgb(cur.midStar, am);
    ctx.fillRect(sm.x - sm.s * 0.5, sm.y, sm.s, 1.2);
    ctx.fillRect(sm.x, sm.y - sm.s * 0.5, 1.2, sm.s);
  }
  for (var k = 0; k < dust.length; k++) {
    var d = dust[k];
    var ad = 0.18 + 0.42 * Math.abs(Math.sin(d.ph));
    ctx.fillStyle = rgb(cur.dust, ad);
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
    ctx.fill();
  }

  drawBossAura(ctx, t, cur.bossAura);

  if (shooting) {
    ctx.save();
    var tail = cur.midStar;
    var lg = ctx.createLinearGradient(
      shooting.x, shooting.y,
      shooting.x - shooting.vx * 8, shooting.y - shooting.vy * 8
    );
    lg.addColorStop(0, rgb(tail, Math.max(0, shooting.life)));
    lg.addColorStop(1, rgb(tail, 0));
    ctx.strokeStyle = lg;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(shooting.x, shooting.y);
    ctx.lineTo(shooting.x - shooting.vx * 8, shooting.y - shooting.vy * 8);
    ctx.stroke();
    if (shooting.twin) {
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(shooting.x + 10, shooting.y - 14);
      ctx.lineTo(shooting.x + 10 - shooting.vx * 6, shooting.y - 14 - shooting.vy * 6);
      ctx.stroke();
    }
    ctx.restore();
  }
}

module.exports = {
  init: init,
  update: update,
  draw: draw,
  sceneFor: sceneFor,
  getScene: function () {
    return { name: target.name, index: sceneIndex, bossAura: bossAura,
      aurora: cur.aurora, galaxy: cur.galaxy, rune: cur.rune, flow: cur.flow };
  }
};

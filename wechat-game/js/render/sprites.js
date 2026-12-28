/**
 * js/render/sprites.js — 全部角色与道具的纯 Canvas 路径绘制（零图片素材）
 * 包含：国潮瑞羊、金环护盾、红色福袋、福袋王、金符道具、金针、福珠
 */
var cfg = require('../core/config.js');
var C = cfg.C;
var FONT = cfg.FONT;

/** 椭圆路径兼容：部分小游戏基础库/机型的 Canvas 2D 未提供 ellipse，用 arc + scale 兜底 */
function ellipsePath(ctx, x, y, rx, ry, rotation, start, end) {
  if (typeof ctx.ellipse === 'function') {
    ctx.ellipse(x, y, rx, ry, rotation || 0, start, end);
    return;
  }
  ctx.save();
  ctx.translate(x, y);
  if (rotation) ctx.rotate(rotation);
  ctx.scale(rx, ry);
  ctx.arc(0, 0, 1, start, end);
  ctx.restore();
}

function cloud(ctx, cx, cy, s) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(s, s);
  ctx.beginPath();
  ctx.arc(-6, 0, 4, 0, Math.PI * 2);
  ctx.arc(0, -3, 5, 0, Math.PI * 2);
  ctx.arc(7, 0, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** 蓬松羊毛球：多个花瓣圆叠出云朵轮廓，只描外缘弧线 */
function woolPuff(ctx, cx, cy, r, lobes) {
  var i, a;
  ctx.fillStyle = C.cream;
  for (i = 0; i < lobes; i++) {
    a = i / lobes * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * r * 0.66, cy + Math.sin(a) * r * 0.66, r * 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.84, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(158,27,27,.55)';
  ctx.lineWidth = 1;
  for (i = 0; i < lobes; i++) {
    a = i / lobes * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * r * 0.66, cy + Math.sin(a) * r * 0.66, r * 0.5, a - 0.72, a + 0.72);
    ctx.stroke();
  }
}

/** 2027 丁未羊年国潮瑞羊 */
function drawSheep(ctx, x, y, t) {
  var dir;
  ctx.save();
  ctx.translate(x, y);
  var wig = Math.sin(t * 0.09) * 0.07;

  // 月轮光晕
  var hg = ctx.createRadialGradient(0, 0, 4, 0, 0, 32);
  hg.addColorStop(0, 'rgba(245,197,66,.32)');
  hg.addColorStop(1, 'rgba(245,197,66,0)');
  ctx.fillStyle = hg;
  ctx.beginPath();
  ctx.arc(0, 0, 32, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(245,197,66,.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 25, 0, Math.PI * 2);
  ctx.stroke();

  // 祥云尾焰
  ctx.fillStyle = 'rgba(255,224,138,.75)';
  cloud(ctx, -12, 27, 0.7);
  cloud(ctx, 12, 27, 0.7);

  // 鎏金螺旋羊角
  for (dir = -1; dir <= 1; dir += 2) {
    ctx.save();
    ctx.translate(dir * 11, -14);
    ctx.scale(dir, 1);
    ctx.rotate(-0.1 + dir * wig);
    ctx.lineCap = 'round';
    ctx.strokeStyle = C.deepRed;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(3, -1, 7.2, -Math.PI * 0.88, Math.PI * 0.5);
    ctx.stroke();
    ctx.strokeStyle = C.gold;
    ctx.lineWidth = 3.8;
    ctx.beginPath();
    ctx.arc(3, -1, 7.2, -Math.PI * 0.88, Math.PI * 0.5);
    ctx.stroke();
    ctx.fillStyle = C.lightGold;
    ctx.beginPath();
    ctx.arc(6.8, 2.8, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 垂耳
  for (dir = -1; dir <= 1; dir += 2) {
    ctx.save();
    ctx.translate(dir * 13, -10);
    ctx.rotate(dir * (0.35 + wig));
    ctx.fillStyle = C.cream;
    ctx.strokeStyle = C.deepRed;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ellipsePath(ctx, 0, 4, 4.2, 7.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = C.blush;
    ctx.beginPath();
    ellipsePath(ctx, 0, 5, 2, 4.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 蓬松羊毛身体 + 卷毛纹
  woolPuff(ctx, 0, 9, 13.5, 8);
  ctx.strokeStyle = 'rgba(158,27,27,.4)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(-8, 4, 2.8, 0.4, Math.PI * 1.7);
  ctx.moveTo(8, 4);
  ctx.arc(8, 4, 2.8, -0.4, Math.PI * 1.3);
  ctx.stroke();

  // 朱红肚兜 + 鎏金边 + 铜钱纹
  ctx.fillStyle = C.red;
  ctx.beginPath();
  ctx.moveTo(-8, 3);
  ctx.quadraticCurveTo(0, -2, 8, 3);
  ctx.lineTo(7, 16);
  ctx.quadraticCurveTo(0, 20, -7, 16);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = C.gold;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = C.gold;
  ctx.beginPath();
  ctx.arc(0, 10, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = C.deepRed;
  ctx.fillRect(-1.2, 8.8, 2.4, 2.4);

  // 头 + 额前卷毛
  ctx.fillStyle = C.cream;
  ctx.strokeStyle = C.deepRed;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ellipsePath(ctx, 0, -9, 11.5, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  woolPuff(ctx, 0, -18, 7.5, 5);

  // 花钿（朱红三瓣梅）
  ctx.fillStyle = C.red;
  var petals = [-0.8, 0, 0.8];
  for (var p = 0; p < petals.length; p++) {
    ctx.beginPath();
    ctx.arc(Math.sin(petals[p]) * 2.8, -14 + Math.cos(petals[p]) * 1.2, 1.4, 0, Math.PI * 2);
    ctx.fill();
  }

  // 眼睛
  ctx.fillStyle = C.ink;
  ctx.beginPath();
  ctx.arc(-4.6, -8.5, 1.9, 0, Math.PI * 2);
  ctx.arc(4.6, -8.5, 1.9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.fillRect(-5.1, -9.4, 1.1, 1.1);
  ctx.fillRect(4.1, -9.4, 1.1, 1.1);

  // 鼻与嘴
  ctx.fillStyle = C.blush;
  ctx.beginPath();
  ellipsePath(ctx, 0, -5.6, 2, 1.4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = C.deepRed;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, -4.2);
  ctx.quadraticCurveTo(-2, -2.8, -3.4, -3.8);
  ctx.moveTo(0, -4.2);
  ctx.quadraticCurveTo(2, -2.8, 3.4, -3.8);
  ctx.stroke();

  // 前蹄
  ctx.fillStyle = C.hoof;
  ctx.strokeStyle = C.deepRed;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ellipsePath(ctx, -9, 19, 4, 3, 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ellipsePath(ctx, 9, 19, 4, 3, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 金针发射口（如意金尖）
  ctx.fillStyle = C.gold;
  ctx.fillRect(-2, -23, 4, 5);
  ctx.beginPath();
  ctx.moveTo(-3, -23);
  ctx.lineTo(0, -29);
  ctx.lineTo(3, -23);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** 旋转金环护盾 */
function drawShield(ctx, x, y, t, frame) {
  var a;
  ctx.save();
  ctx.translate(x, y + 2);
  ctx.rotate(t * 0.03);
  ctx.strokeStyle = (frame >> 2) % 2 ? C.gold : C.lightGold;
  ctx.lineWidth = 2.5;
  for (a = 0; a < 12; a++) {
    var ang = a / 12 * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(0, 0, 27, ang, ang + 0.28);
    ctx.stroke();
  }
  ctx.restore();
}

/** 红色福袋（普通 / 福袋王共用，big 为福袋王） */
function drawFuBag(ctx, e, big) {
  var s = e.r / 16;
  ctx.save();
  ctx.translate(e.x, e.y);
  ctx.rotate(Math.sin(e.t * 0.07) * (big ? 0.05 : 0.12));
  ctx.scale(s, s);
  var bg = ctx.createLinearGradient(0, -14, 0, 17);
  bg.addColorStop(0, e.maxhp > 1 ? '#c8222c' : C.brightRed);
  bg.addColorStop(1, '#8c141c');
  ctx.fillStyle = bg;
  ctx.strokeStyle = C.gold;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-7, -10);
  ctx.bezierCurveTo(-16, -4, -16, 12, -9, 15);
  ctx.quadraticCurveTo(0, 18, 9, 15);
  ctx.bezierCurveTo(16, 12, 16, -4, 7, -10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 束口金带
  ctx.fillStyle = C.gold;
  ctx.fillRect(-8, -11, 16, 4);
  ctx.strokeStyle = C.lightGold;
  ctx.lineWidth = 1;
  ctx.strokeRect(-8, -11, 16, 4);

  // 袋口褶皱
  ctx.fillStyle = '#c8222c';
  ctx.beginPath();
  ctx.moveTo(-8, -11);
  ctx.lineTo(-10, -17);
  ctx.lineTo(-3, -13);
  ctx.lineTo(0, -18);
  ctx.lineTo(3, -13);
  ctx.lineTo(10, -17);
  ctx.lineTo(8, -11);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 蝴蝶结与流苏
  ctx.strokeStyle = C.gold;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(0, -10);
  ctx.quadraticCurveTo(-7, -16, -9, -10);
  ctx.quadraticCurveTo(-5, -8, 0, -10);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, -10);
  ctx.quadraticCurveTo(7, -16, 9, -10);
  ctx.quadraticCurveTo(5, -8, 0, -10);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-2, -9);
  ctx.lineTo(-4, -2);
  ctx.moveTo(2, -9);
  ctx.lineTo(4, -2);
  ctx.stroke();

  // 福字
  ctx.fillStyle = C.lightGold;
  ctx.font = 'bold 13px ' + FONT;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('福', 0, 4);
  if (e.maxhp > 1) {
    ctx.strokeStyle = C.lightGold;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, -3);
    ctx.lineTo(10, 5);
    ctx.lineTo(0, 13);
    ctx.lineTo(-10, 5);
    ctx.closePath();
    ctx.stroke();
  }
  ctx.restore();
}

/** 福袋王（福袋 + 金冠 + 顶部血条） */
function drawBoss(ctx, bo, W) {
  drawFuBag(ctx, bo, true);
  ctx.save();
  ctx.translate(bo.x, bo.y - bo.r - 14);
  ctx.fillStyle = C.gold;
  ctx.strokeStyle = C.lightGold;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-20, 8);
  ctx.lineTo(-16, -6);
  ctx.lineTo(-7, 2);
  ctx.lineTo(0, -10);
  ctx.lineTo(7, 2);
  ctx.lineTo(16, -6);
  ctx.lineTo(20, 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  var segs = 20, w = W * 0.7, x = (W - w) / 2, sw = w / segs;
  var on = Math.ceil(segs * Math.max(0, bo.hp / bo.maxhp));
  for (var i = 0; i < segs; i++) {
    ctx.fillStyle = i < on ? (i < segs * 0.3 ? C.brightRed : C.gold) : '#3a1520';
    ctx.fillRect(Math.round(x + i * sw), 14, Math.round(sw - 2), 7);
  }
}

function powerColor(type) {
  return type === 'rapid' ? C.lightGold : (type === 'triple' ? C.green : C.cyan);
}

/** 金符道具 */
function drawPower(ctx, p) {
  var c = powerColor(p.type), s = 22;
  var x = Math.round(p.x - s / 2), y = Math.round(p.y - s / 2);
  ctx.fillStyle = C.ink;
  ctx.fillRect(x - 2, y - 2, s + 4, s + 4);
  ctx.strokeStyle = c;
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, s, s);
  ctx.fillStyle = c;
  ctx.font = 'bold 14px ' + FONT;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(p.type === 'rapid' ? '连' : (p.type === 'triple' ? '三' : '盾'),
    Math.round(p.x), Math.round(p.y + 1));
}

/** 玩家金针 */
function drawBullet(ctx, bl) {
  var x = Math.round(bl.x - 1), y = Math.round(bl.y - 10);
  ctx.fillStyle = C.cream;
  ctx.fillRect(x, y, 3, 10);
  ctx.fillStyle = C.gold;
  ctx.fillRect(x, Math.round(bl.y - 4), 3, 6);
}

/** 福袋王发射的福珠 */
function drawEBullet(ctx, eb) {
  var x = Math.round(eb.x), y = Math.round(eb.y);
  ctx.fillStyle = C.brightRed;
  ctx.beginPath();
  ctx.arc(x, y, eb.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = C.lightGold;
  ctx.beginPath();
  ctx.arc(x, y, eb.r * 0.45, 0, Math.PI * 2);
  ctx.fill();
}

module.exports = {
  drawSheep: drawSheep,
  drawShield: drawShield,
  drawFuBag: drawFuBag,
  drawBoss: drawBoss,
  drawPower: drawPower,
  drawBullet: drawBullet,
  drawEBullet: drawEBullet,
  powerColor: powerColor
};

/**
 * js/render/sprites.js — 全部角色与道具的纯 Canvas 路径绘制（零图片素材）
 * 包含：国潮瑞羊、金环护盾、红色福袋、福袋王、金符道具、金针、福珠
 */
var cfg = require('../core/config.js');
var wp = require('../core/weapons.js');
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

  // 面部：定稿头像「星亮眼」同款喜庆表情（其余部件保持原图不变）
  // 粉嫩脸晕 + 双颊腮红
  var faceBlush = ctx.createRadialGradient(0, -8, 1, 0, -8, 11);
  faceBlush.addColorStop(0, 'rgba(247,140,168,.38)');
  faceBlush.addColorStop(1, 'rgba(247,140,168,0)');
  ctx.fillStyle = faceBlush;
  ctx.beginPath();
  ellipsePath(ctx, 0, -8, 10.5, 8.5, 0, 0, Math.PI * 2);
  ctx.fill();
  for (dir = -1; dir <= 1; dir += 2) {
    var cheek = ctx.createRadialGradient(dir * 6.8, -6.6, 0.4, dir * 6.8, -6.6, 4.6);
    cheek.addColorStop(0, 'rgba(244,118,150,.65)');
    cheek.addColorStop(1, 'rgba(244,118,150,0)');
    ctx.fillStyle = cheek;
    ctx.beginPath();
    ctx.arc(dir * 6.8, -6.6, 4.6, 0, Math.PI * 2);
    ctx.fill();
  }

  // 弯月笑眉
  ctx.strokeStyle = C.deepRed;
  ctx.lineWidth = 1.1;
  ctx.lineCap = 'round';
  for (dir = -1; dir <= 1; dir += 2) {
    ctx.beginPath();
    ctx.moveTo(dir * 2.4, -11.6);
    ctx.quadraticCurveTo(dir * 5, -14.2, dir * 7.6, -11.8);
    ctx.stroke();
  }

  // 星亮眼：大圆黑瞳 + 双点高光 + 眼角金色星芒
  var twinkle = 0.78 + 0.22 * Math.sin(t * 0.12);
  for (dir = -1; dir <= 1; dir += 2) {
    var ex = dir * 4.5, ey = -8.2;
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(ex, ey, 3.05, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = C.ink;
    ctx.beginPath();
    ctx.arc(ex, ey, 2.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(ex - 0.8, ey - 0.9, 0.85, 0, Math.PI * 2);
    ctx.arc(ex + 0.85, ey + 0.8, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.globalAlpha = twinkle;
    ctx.translate(dir * 8.4, -10.4);
    ctx.fillStyle = C.lightGold;
    ctx.beginPath();
    ctx.moveTo(0, -2.3);
    ctx.quadraticCurveTo(0.45, -0.45, 2.3, 0);
    ctx.quadraticCurveTo(0.45, 0.45, 0, 2.3);
    ctx.quadraticCurveTo(-0.45, 0.45, -2.3, 0);
    ctx.quadraticCurveTo(-0.45, -0.45, 0, -2.3);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // 粉鼻与喜庆笑嘴
  ctx.fillStyle = '#f48aa4';
  ctx.beginPath();
  ellipsePath(ctx, 0, -5.5, 1.6, 1.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = C.deepRed;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(-3.9, -4.4);
  ctx.quadraticCurveTo(-1.9, -1.9, 0, -3.5);
  ctx.quadraticCurveTo(1.9, -1.9, 3.9, -4.4);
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
  return wp.WMAP[type] ? wp.WMAP[type].color : C.gold;
}

/** 兵谱金符道具（带已持有阶数角标） */
function drawPower(ctx, p, curLv) {
  var w = wp.WMAP[p.type], c = w ? w.color : C.gold, s = 24;
  var x = Math.round(p.x - s / 2), y = Math.round(p.y - s / 2);
  ctx.save();
  ctx.shadowColor = c;
  ctx.shadowBlur = 8;
  ctx.fillStyle = C.ink;
  ctx.fillRect(x - 2, y - 2, s + 4, s + 4);
  ctx.strokeStyle = c;
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, s, s);
  ctx.shadowBlur = 0;
  ctx.fillStyle = c;
  ctx.font = 'bold 15px ' + FONT;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(w ? w.ch : '福', Math.round(p.x), Math.round(p.y + 1));
  if (curLv > 0) {
    ctx.fillStyle = C.lightGold;
    ctx.font = 'bold 9px Georgia,serif';
    ctx.fillText('↑' + curLv, Math.round(p.x + s / 2 + 3), Math.round(y - 2));
  }
  ctx.restore();
}

/** 玩家弹药：金针 / 镇福重锤 / 火凤火羽 */
function drawBullet(ctx, bl) {
  var x = Math.round(bl.x), y = Math.round(bl.y);
  ctx.save();
  if (bl.kind === 'hammer') {
    ctx.translate(x, y);
    ctx.rotate(Math.sin(bl.y * 0.18) * 0.15);
    ctx.shadowColor = '#ff6b7a';
    ctx.shadowBlur = 10;
    ctx.fillStyle = C.red;
    ctx.strokeStyle = C.lightGold;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, bl.r + 1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = C.lightGold;
    ctx.font = 'bold 10px ' + FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('福', 0, 0);
  } else if (bl.kind === 'feather') {
    ctx.shadowColor = '#ff4d6d';
    ctx.shadowBlur = 10;
    ctx.fillStyle = '#ff6b4d';
    ctx.beginPath();
    ctx.moveTo(x, y - 11);
    ctx.quadraticCurveTo(x + bl.r + 3, y, x, y + 8);
    ctx.quadraticCurveTo(x - bl.r - 3, y, x, y - 11);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = C.lightGold;
    ctx.beginPath();
    ctx.arc(x, y - 2, 2, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.shadowColor = C.gold;
    ctx.shadowBlur = 6;
    ctx.fillStyle = C.cream;
    ctx.fillRect(x - 1, y - 10, 3, 10);
    ctx.fillStyle = C.gold;
    ctx.fillRect(x - 1, y - 4, 3, 6);
  }
  ctx.restore();
}

/** 祥云副炮 */
function drawWing(ctx, sheep) {
  for (var s = -1; s <= 1; s += 2) {
    var x = sheep.x + s * 34, y = sheep.y + 4;
    ctx.fillStyle = 'rgba(124,246,255,.9)';
    ctx.strokeStyle = C.lightGold;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + s * 12, y - 7);
    ctx.lineTo(x + s * 9, y + 3);
    ctx.lineTo(x + s * 15, y + 8);
    ctx.lineTo(x, y + 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = C.gold;
    ctx.fillRect(x - 2, y - 4, 4, 3);
  }
}

/** 乾坤法轮 */
function drawOrb(ctx, sheep, frame, lv) {
  ctx.save();
  ctx.shadowColor = '#ff9f43';
  ctx.shadowBlur = 10;
  for (var i = 0; i < lv; i++) {
    var a = frame * 0.08 + i * Math.PI * 2 / lv;
    var x = sheep.x + Math.cos(a) * 46, y = sheep.y + Math.sin(a) * 46;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-a);
    ctx.strokeStyle = '#ff9f43';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = C.lightGold;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, 5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = C.lightGold;
    ctx.fillRect(-1.2, -11, 2.4, 3);
    ctx.fillRect(-1.2, 8, 2.4, 3);
    ctx.restore();
  }
  ctx.restore();
}

/** 落雷、爆裂、火凤与冰封霜雾 */
function drawEffects(ctx, W, H, bolts, blasts, phoenixes, frostLv, frame) {
  for (var i = 0; i < bolts.length; i++) {
    var b = bolts[i];
    ctx.save();
    ctx.strokeStyle = '#e5d4ff';
    ctx.lineWidth = 3 * b.life + 1;
    ctx.shadowColor = '#c79bff';
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.moveTo(b.x1, 0);
    for (var k = 1; k < 7; k++) {
      var jx = Math.sin(frame * 0.9 + k * 3.7) * 13;
      ctx.lineTo(b.x1 + jx, b.y2 * k / 7);
    }
    ctx.lineTo(b.x2, b.y2);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(230,220,255,' + (b.life * 0.5).toFixed(2) + ')';
    ctx.beginPath();
    ctx.arc(b.x2, b.y2, 18 * b.life + 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  for (var j = 0; j < blasts.length; j++) {
    var e = blasts[j];
    ctx.save();
    ctx.strokeStyle = '#ff9f43';
    ctx.lineWidth = 3 * e.life;
    ctx.globalAlpha = e.life * 0.85;
    ctx.beginPath();
    ctx.arc(e.x, e.y, e.r * (1.2 - e.life * 0.4), 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,123,84,' + (e.life * 0.25).toFixed(2) + ')';
    ctx.beginPath();
    ctx.arc(e.x, e.y, e.r * (1.1 - e.life * 0.4), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  for (var p = 0; p < phoenixes.length; p++) {
    var ph = phoenixes[p], fl = Math.sin(ph.t * 0.45) * 10;
    ctx.save();
    ctx.translate(ph.x, ph.y);
    ctx.scale(ph.dir, 1);
    ctx.shadowColor = '#ff4d6d';
    ctx.shadowBlur = 18;
    ctx.fillStyle = '#ff5c4d';
    ctx.strokeStyle = C.lightGold;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(16, 0);
    ctx.quadraticCurveTo(-4, -18, -24, -22 - fl);
    ctx.lineTo(-12, -4);
    ctx.lineTo(-40, 2);
    ctx.lineTo(-12, 7);
    ctx.lineTo(-24, 20 + fl);
    ctx.quadraticCurveTo(-4, 15, 16, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = C.lightGold;
    ctx.beginPath();
    ctx.arc(9, -2, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  if (frostLv > 0) {
    var g = ctx.createRadialGradient(W / 2, H / 2, H * 0.25, W / 2, H / 2, H * 0.72);
    g.addColorStop(0, 'rgba(155,231,255,0)');
    g.addColorStop(1, 'rgba(155,231,255,' + (0.08 * frostLv).toFixed(2) + ')');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }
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
  drawWing: drawWing,
  drawOrb: drawOrb,
  drawEffects: drawEffects,
  powerColor: powerColor
};

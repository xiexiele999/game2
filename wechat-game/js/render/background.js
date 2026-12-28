/**
 * js/render/background.js — 动态星空粒子背景（远星 / 近星十字光 / 鎏金浮尘 / 流星 / 流动星云）
 */
var cfg = require('../core/config.js');
var W = cfg.W, H = cfg.H;

var starsFar = [];
var starsMid = [];
var dust = [];
var shooting = null;
var shootTimer = 180;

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
}

function scrollStars(arr) {
  for (var i = 0; i < arr.length; i++) {
    var s = arr[i];
    s.y += s.sp;
    if (s.y > H + 4) { s.y = -4; s.x = Math.random() * W | 0; }
  }
}

function update(boost) {
  scrollStars(starsFar);
  scrollStars(starsMid);
  for (var i = 0; i < dust.length; i++) {
    var d = dust[i];
    d.y += d.sp * boost;
    d.x += d.drift * boost;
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
      life: 1
    };
    shootTimer = 220 + Math.random() * 260;
  }
  if (shooting) {
    shooting.x += shooting.vx * boost;
    shooting.y += shooting.vy * boost;
    shooting.life -= 0.018 * boost;
    if (shooting.life <= 0 || shooting.x > W + 60 || shooting.y > H + 60) shooting = null;
  }
}

function draw(ctx, t) {
  var g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#0b0a1f');
  g.addColorStop(0.55, '#1c1233');
  g.addColorStop(1, '#2b1226');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  var n1 = ctx.createRadialGradient(
    W * 0.24 + Math.sin(t * 0.22) * 28, H * 0.24 + Math.cos(t * 0.17) * 18, 6,
    W * 0.24, H * 0.24, 185
  );
  n1.addColorStop(0, 'rgba(155,70,165,.20)');
  n1.addColorStop(1, 'rgba(155,70,165,0)');
  ctx.fillStyle = n1;
  ctx.fillRect(0, 0, W, H);

  var n2 = ctx.createRadialGradient(
    W * 0.78 + Math.cos(t * 0.18) * 24, H * 0.72 + Math.sin(t * 0.2) * 20, 6,
    W * 0.78, H * 0.72, 200
  );
  n2.addColorStop(0, 'rgba(217,43,43,.15)');
  n2.addColorStop(1, 'rgba(217,43,43,0)');
  ctx.fillStyle = n2;
  ctx.fillRect(0, 0, W, H);

  for (var i = 0; i < starsFar.length; i++) {
    var sf = starsFar[i];
    var a = 0.28 + 0.62 * Math.abs(Math.sin(t * sf.tw + sf.ph));
    ctx.fillStyle = 'rgba(220,225,255,' + a.toFixed(2) + ')';
    ctx.fillRect(sf.x, sf.y, sf.s, sf.s);
  }
  for (var j = 0; j < starsMid.length; j++) {
    var sm = starsMid[j];
    var am = 0.35 + 0.65 * Math.abs(Math.sin(t * sm.tw + sm.ph));
    ctx.fillStyle = 'rgba(255,224,138,' + am.toFixed(2) + ')';
    ctx.fillRect(sm.x - sm.s * 0.5, sm.y, sm.s, 1.2);
    ctx.fillRect(sm.x, sm.y - sm.s * 0.5, 1.2, sm.s);
  }
  for (var k = 0; k < dust.length; k++) {
    var d = dust[k];
    var ad = 0.18 + 0.42 * Math.abs(Math.sin(d.ph));
    ctx.fillStyle = 'rgba(245,197,66,' + ad.toFixed(2) + ')';
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
    ctx.fill();
  }
  if (shooting) {
    ctx.save();
    var lg = ctx.createLinearGradient(
      shooting.x, shooting.y,
      shooting.x - shooting.vx * 8, shooting.y - shooting.vy * 8
    );
    lg.addColorStop(0, 'rgba(255,248,220,' + Math.max(0, shooting.life).toFixed(2) + ')');
    lg.addColorStop(1, 'rgba(255,248,220,0)');
    ctx.strokeStyle = lg;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(shooting.x, shooting.y);
    ctx.lineTo(shooting.x - shooting.vx * 8, shooting.y - shooting.vy * 8);
    ctx.stroke();
    ctx.restore();
  }
}

module.exports = {
  init: init,
  update: update,
  draw: draw
};

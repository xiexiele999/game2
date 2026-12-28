/**
 * js/render/background.js — 一关一星域：12 套专属国潮太空主题 + 太虚新纪演进
 * 纯 Canvas 代码绘制，零外部素材；每关配色与标志特效各不相同，平滑插值过渡。
 * 1 子夜星垣 / 2 朱雀赤霄 / 3 碧落星河 / 4 玄霄雷纹 / 5 帝星临世 /
 * 6 瑶池冰镜 / 7 蓬莱青霭 / 8 紫微北斗 / 9 金乌耀日 / 10 幽冥蚀月 /
 * 11 天工星轨 / 12 九霄鼎盛；13 关起色相旋转、节奏加快，Boss 关叠加帝星日晕。
 */
var cfg = require('../core/config.js');
var W = cfg.W, H = cfg.H, BOSS_EVERY = cfg.BOSS_EVERY;
var ctx = null;

  // 每关独立星域：12 套专属主题，13 关起进入「太虚新纪」色相与节奏持续演进
  var SCENES = [
    { // 1 关：子夜星垣 · 紫夜鎏金 + 慢掠双尾流星
      name: '子夜星垣', top: [11, 10, 31], mid: [28, 18, 51], bottom: [43, 18, 38],
      n1: [155, 70, 165], n2: [217, 43, 43],
      star: [220, 225, 255], midStar: [255, 224, 138], dust: [245, 197, 66],
      comet: 1, shootEvery: 250, flow: 1.00
    },
    { // 2 关：朱雀赤霄 · 赤金极光 + 升腾余烬
      name: '朱雀赤霄', top: [30, 8, 24], mid: [72, 18, 34], bottom: [104, 30, 26],
      n1: [242, 112, 52], n2: [225, 52, 46],
      star: [255, 228, 198], midStar: [255, 206, 116], dust: [255, 158, 72],
      aurora: 0.95, ember: 1, shootEvery: 200, flow: 1.07
    },
    { // 3 关：碧落星河 · 墨青靛蓝 + 斜向银河星团
      name: '碧落星河', top: [5, 16, 36], mid: [12, 42, 72], bottom: [24, 32, 66],
      n1: [56, 196, 224], n2: [118, 98, 228],
      star: [205, 240, 255], midStar: [160, 245, 255], dust: [245, 218, 128],
      galaxy: 1, aurora: 0.38, shootEvery: 175, flow: 1.12
    },
    { // 4 关：玄霄雷纹 · 深蓝紫 + 旋转祥云法阵
      name: '玄霄雷纹', top: [10, 9, 36], mid: [30, 22, 72], bottom: [48, 18, 58],
      n1: [126, 88, 238], n2: [232, 66, 150],
      star: [226, 220, 255], midStar: [255, 200, 152], dust: [220, 188, 255],
      rune: 1, aurora: 0.55, galaxy: 0.30, shootEvery: 150, flow: 1.18
    },
    { // 5 关：帝星临世 · 玄金绛红 + 帝星日晕（福袋王）
      name: '帝星临世', top: [32, 11, 22], mid: [68, 24, 30], bottom: [48, 18, 40],
      n1: [248, 174, 56], n2: [225, 50, 50],
      star: [255, 240, 206], midStar: [255, 214, 108], dust: [255, 198, 88],
      aurora: 0.65, rune: 0.55, bossAura: 1, shootEvery: 130, flow: 1.22
    },
    { // 6 关：瑶池冰镜 · 冰青雪白 + 六角冰晶与折射光柱
      name: '瑶池冰镜', top: [6, 22, 40], mid: [16, 52, 78], bottom: [22, 42, 68],
      n1: [92, 214, 250], n2: [168, 226, 255],
      star: [232, 250, 255], midStar: [176, 244, 255], dust: [212, 242, 255],
      ice: 1, aurora: 0.40, shootEvery: 150, flow: 1.15
    },
    { // 7 关：蓬莱青霭 · 翡翠青绿 + 漩涡星云与萤光灵点
      name: '蓬莱青霭', top: [4, 26, 30], mid: [10, 58, 58], bottom: [16, 44, 52],
      n1: [56, 226, 178], n2: [126, 232, 206],
      star: [216, 255, 238], midStar: [140, 255, 210], dust: [245, 224, 130],
      jade: 1, galaxy: 0.42, shootEvery: 140, flow: 1.20
    },
    { // 8 关：紫微北斗 · 深靛星银 + 北斗星图与星轨刻度
      name: '紫微北斗', top: [8, 10, 38], mid: [20, 22, 66], bottom: [34, 24, 58],
      n1: [94, 108, 224], n2: [186, 132, 240],
      star: [232, 236, 255], midStar: [255, 232, 166], dust: [190, 205, 255],
      constellation: 1, rune: 0.45, shootEvery: 132, flow: 1.22
    },
    { // 9 关：金乌耀日 · 金橙赤金 + 巨大日轮与脉动日珥
      name: '金乌耀日', top: [38, 16, 12], mid: [82, 38, 16], bottom: [66, 24, 22],
      n1: [255, 152, 46], n2: [232, 72, 40],
      star: [255, 240, 206], midStar: [255, 214, 110], dust: [255, 178, 72],
      sun: 1, ember: 0.55, shootEvery: 124, flow: 1.26
    },
    { // 10 关：幽冥蚀月 · 墨紫暗红 + 血月蚀轮与贝利珠（福袋王）
      name: '幽冥蚀月', top: [14, 8, 26], mid: [40, 14, 38], bottom: [30, 12, 34],
      n1: [190, 48, 86], n2: [122, 62, 192],
      star: [236, 218, 232], midStar: [255, 146, 146], dust: [220, 104, 132],
      eclipse: 1, galaxy: 0.40, bossAura: 1, shootEvery: 120, flow: 1.28
    },
    { // 11 关：天工星轨 · 玄青鎏金 + 同心齿轮星轨
      name: '天工星轨', top: [6, 16, 28], mid: [14, 34, 52], bottom: [24, 28, 44],
      n1: [72, 172, 198], n2: [228, 176, 74],
      star: [220, 238, 245], midStar: [255, 212, 126], dust: [245, 192, 92],
      orbit: 1, rune: 0.50, shootEvery: 115, flow: 1.30
    },
    { // 12 关：九霄鼎盛 · 玄金绛红 + 诸天异象齐鸣
      name: '九霄鼎盛', top: [28, 10, 26], mid: [64, 24, 36], bottom: [46, 20, 48],
      n1: [246, 172, 62], n2: [228, 52, 72],
      star: [255, 242, 214], midStar: [255, 218, 116], dust: [255, 202, 98],
      aurora: 0.80, galaxy: 0.55, rune: 0.65, comet: 0.70, sun: 0.55, orbit: 0.55,
      shootEvery: 105, flow: 1.34
    }
  ];
  var FX = ['aurora', 'galaxy', 'rune', 'comet', 'ember', 'ice', 'jade', 'constellation', 'sun', 'eclipse', 'orbit'];
  var BG_FIELDS = ['top', 'mid', 'bottom', 'n1', 'n2', 'star', 'midStar', 'dust', 'shootEvery', 'flow'].concat(FX);
  var BG_COLORS = ['top', 'mid', 'bottom', 'n1', 'n2', 'star', 'midStar', 'dust'];

  function cloneScene(s) {
    var o = {}, i;
    for (i = 0; i < BG_FIELDS.length; i++) {
      var f = BG_FIELDS[i];
      o[f] = s[f] && s[f].length ? s[f].slice() : (s[f] || 0);
    }
    o.bossAura = s.bossAura || 0;
    o.name = s.name || '';
    return o;
  }

  function hueShift(c, deg) {
    var r = c[0] / 255, g = c[1] / 255, b = c[2] / 255;
    var mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
    if (!d) return c.slice();
    var l = (mx + mn) / 2;
    var s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
    var h = mx === r ? ((g - b) / d + (g < b ? 6 : 0))
      : (mx === g ? (b - r) / d + 2 : (r - g) / d + 4);
    h = ((h / 6 + deg / 360) % 1 + 1) % 1;
    function h2rgb(p, q, t) {
      if (t < 0) t += 1;
      if (t > 1) t -= 1;
      if (t < 1 / 6) return p + (q - p) * 6 * t;
      if (t < 0.5) return q;
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
      return p;
    }
    var q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
    return [Math.round(h2rgb(p, q, h + 1 / 3) * 255),
      Math.round(h2rgb(p, q, h) * 255),
      Math.round(h2rgb(p, q, h - 1 / 3) * 255)];
  }

  function sceneFor(level, boss) {
    var lv = Math.max(1, level || 1);
    var idx = (lv - 1) % SCENES.length;
    var era = Math.floor((lv - 1) / SCENES.length);
    var o = cloneScene(SCENES[idx]);
    if (era > 0) {
      var deg = era * 37, i, q;
      for (i = 0; i < BG_COLORS.length; i++) o[BG_COLORS[i]] = hueShift(o[BG_COLORS[i]], deg);
      o.flow = Math.min(2.0, o.flow + era * 0.08);
      o.shootEvery = Math.max(78, o.shootEvery - era * 12);
      // 每个新纪元叠加额外异象，保证跨纪元关卡的视觉组合也不重复
      for (var e = 0; e < era; e++) {
        for (q = 0; q < FX.length; q++) {
          var cand = FX[(idx + era * 2 + e * 5 + q) % FX.length];
          if (!o[cand] || o[cand] < 0.05) { o[cand] = 0.5 + e * 0.08; break; }
        }
      }
    }
    o.name = (era > 0 ? '太虚' + era + '·' : '') + SCENES[idx].name;
    o.bossAura = Math.max(o.bossAura || 0, (boss || lv % BOSS_EVERY === 0) ? 1 : 0);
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
    for (var i = 0; i < BG_FIELDS.length; i++) dst[BG_FIELDS[i]] = blendField(dst[BG_FIELDS[i]], src[BG_FIELDS[i]], k);
    dst.bossAura += (src.bossAura - dst.bossAura) * k;
  }
  function rgb(c, a) {
    var r = Math.round(Math.max(0, Math.min(255, c[0])));
    var g = Math.round(Math.max(0, Math.min(255, c[1])));
    var b = Math.round(Math.max(0, Math.min(255, c[2])));
    return a === undefined ? 'rgb(' + r + ',' + g + ',' + b + ')'
      : 'rgba(' + r + ',' + g + ',' + b + ',' + Math.max(0, Math.min(1, a)).toFixed(3) + ')';
  }

  var starsFar = [], starsMid = [], dust = [], shooting = null, shootTimer = 180;
  var cur = cloneScene(SCENES[0]), target = cloneScene(SCENES[0]);
  var sceneIndex = 0;

  function initBg() {
    starsFar = []; starsMid = []; dust = [];
    shooting = null; shootTimer = 180;
    for (var i = 0; i < 64; i++) {
      starsFar.push({ x: Math.random() * W, y: Math.random() * H,
        s: 1 + Math.random() * 1.4, sp: 0.25 + Math.random() * 0.35,
        ph: Math.random() * 6.28, tw: 1.2 + Math.random() * 2.2 });
    }
    for (var j = 0; j < 30; j++) {
      starsMid.push({ x: Math.random() * W, y: Math.random() * H,
        s: 2 + Math.random() * 1.6, sp: 0.7 + Math.random() * 0.7,
        ph: Math.random() * 6.28, tw: 1.8 + Math.random() * 2.4 });
    }
    for (var k = 0; k < 26; k++) {
      dust.push({ x: Math.random() * W, y: Math.random() * H,
        r: 1 + Math.random() * 2, sp: 0.25 + Math.random() * 0.5,
        ph: Math.random() * 6.28, drift: (Math.random() - 0.5) * 0.45 });
    }
    cur = cloneScene(SCENES[0]);
    target = cloneScene(SCENES[0]);
    sceneIndex = 0;
  }

  function rndStar(arr, sp) {
    for (var i = 0; i < arr.length; i++) {
      var s = arr[i];
      s.y += s.sp * sp;
      if (s.y > H + 4) { s.y = -4; s.x = Math.random() * W | 0; }
    }
  }

  function updateBg(boost, lv, boss) {
    var b = boost === undefined ? 1 : boost;
    target = sceneFor(lv, boss);
    sceneIndex = (Math.max(1, lv || 1) - 1) % SCENES.length;
    blendTo(cur, target, 0.035);
    var flow = b * cur.flow;
    rndStar(starsFar, flow);
    rndStar(starsMid, flow);
    for (var i = 0; i < dust.length; i++) {
      var d = dust[i];
      d.y += d.sp * flow; d.x += d.drift * flow; d.ph += 0.03;
      if (d.y > H + 4) { d.y = -4; d.x = Math.random() * W | 0; }
      if (d.x < -4) d.x = W + 4;
      if (d.x > W + 4) d.x = -4;
    }
    if (--shootTimer <= 0) {
      shooting = {
        x: Math.random() * W * 0.75, y: Math.random() * H * 0.25,
        vx: 5 + Math.random() * 3, vy: 2.2 + Math.random() * 2,
        life: 1, twin: Math.random() < Math.min(0.7, cur.rune * 0.45 + cur.bossAura * 0.3)
      };
      shootTimer = cur.shootEvery * (0.75 + Math.random() * 0.55);
    }
    if (shooting) {
      shooting.x += shooting.vx * flow; shooting.y += shooting.vy * flow;
      shooting.life -= 0.018 * flow;
      if (shooting.life <= 0 || shooting.x > W + 60 || shooting.y > H + 60) shooting = null;
    }
  }

  /** 双尾流星：周期性斜掠（区别于单发 shooting） */
  function drawComet(t, k) {
    if (k <= 0.02) return;
    ctx.save();
    for (var i = 0; i < 3; i++) {
      var period = 5.4 + i * 1.6;
      var u = ((t / period) + i * 0.37) % 1;
      var x = W * 1.15 - u * (W * 1.5), y = -36 + u * (H * 0.72) + i * 58;
      var len = 58 + (i % 2) * 26;
      var g = ctx.createLinearGradient(x, y, x + len, y - len * 0.45);
      g.addColorStop(0, rgb(cur.midStar, 0.82 * k));
      g.addColorStop(1, rgb(cur.midStar, 0));
      ctx.strokeStyle = g; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + len, y - len * 0.45); ctx.stroke();
      if (i === 1) {
        ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(x + 8, y + 9); ctx.lineTo(x + len * 0.7 + 8, y - len * 0.32 + 9); ctx.stroke();
      }
      var glow = ctx.createRadialGradient(x, y, 0, x, y, 10);
      glow.addColorStop(0, rgb(cur.star, 0.55 * k));
      glow.addColorStop(1, rgb(cur.star, 0));
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(x, y, 10, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = rgb(cur.star, 0.90 * k);
      ctx.beginPath(); ctx.arc(x, y, 2.1, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  /** 赤金余烬：自下而上飘升的火星 */
  function drawEmber(t, k) {
    if (k <= 0.02) return;
    ctx.save();
    for (var i = 0; i < 24; i++) {
      var u = (t * (0.075 + (i % 5) * 0.016) + i * 0.137) % 1;
      var x = ((i * 97.3) % W) + Math.sin(t * 1.2 + i) * 14;
      var y = H + 10 - u * (H + 40);
      var a = Math.sin(u * Math.PI) * 0.48 * k;
      ctx.fillStyle = rgb(i % 3 === 0 ? cur.midStar : cur.n1, a);
      ctx.beginPath(); ctx.arc(x, y, 1.2 + (i % 4) * 0.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  /** 六角冰晶 + 斜向冰蓝折射光柱 */
  function drawIce(t, k) {
    if (k <= 0.02) return;
    ctx.save();
    for (var b = 0; b < 2; b++) {
      var gx = W * (0.28 + b * 0.44) + Math.sin(t * 0.3 + b) * 18;
      var lg = ctx.createLinearGradient(gx - 46, 0, gx + 46, H);
      lg.addColorStop(0, rgb(cur.star, 0));
      lg.addColorStop(0.5, rgb(cur.star, 0.08 * k));
      lg.addColorStop(1, rgb(cur.star, 0));
      ctx.fillStyle = lg; ctx.fillRect(gx - 46, 0, 92, H);
    }
    for (var i = 0; i < 16; i++) {
      var u = (t * (0.05 + (i % 4) * 0.012) + i * 0.19) % 1;
      var x = ((i * 71.7) % W) + Math.sin(t * 0.9 + i) * 12;
      var y = -12 + u * (H + 24), r = 4 + (i % 3) * 1.8;
      ctx.save(); ctx.translate(x, y); ctx.rotate(t * 0.6 + i);
      ctx.strokeStyle = rgb(cur.midStar, 0.38 * k * Math.sin(u * Math.PI));
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (var a = 0; a < 6; a++) {
        var ang = a * Math.PI / 3, px = Math.cos(ang) * r, py = Math.sin(ang) * r;
        if (a === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath(); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-r, 0); ctx.lineTo(r, 0);
      ctx.moveTo(-r * 0.5, -r * 0.866); ctx.lineTo(r * 0.5, r * 0.866);
      ctx.stroke();
      ctx.fillStyle = rgb(cur.star, 0.30 * k * Math.sin(u * Math.PI));
      ctx.beginPath(); ctx.arc(0, 0, 1.2, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  /** 翡翠漩涡星云 + 萤光灵点 */
  function drawJade(t, k) {
    if (k <= 0.02) return;
    ctx.save(); ctx.translate(W * 0.5, H * 0.42);
    for (var ring = 0; ring < 3; ring++) {
      ctx.save();
      ctx.rotate(t * (0.08 + ring * 0.04) * (ring % 2 ? -1 : 1));
      ctx.scale(1, 0.52 + ring * 0.08);
      var rad = 88 + ring * 48;
      var g = ctx.createRadialGradient(0, 0, rad * 0.55, 0, 0, rad * 1.12);
      g.addColorStop(0, rgb(cur.n1, 0));
      g.addColorStop(0.6, rgb(cur.n1, 0.12 * k));
      g.addColorStop(1, rgb(cur.n1, 0));
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(0, 0, rad * 1.12, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = rgb(cur.midStar, 0.16 * k); ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(0, 0, rad, 0.30, 2.20); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, rad, 3.40, 5.30); ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
    for (var i = 0; i < 24; i++) {
      var a = i * 0.7 + t * 0.18, rad2 = 30 + (i * 17) % 190;
      ctx.fillStyle = rgb(cur.dust, (0.18 + 0.28 * Math.abs(Math.sin(t * 2 + i))) * k);
      ctx.beginPath();
      ctx.arc(W * 0.5 + Math.cos(a) * rad2, H * 0.42 + Math.sin(a) * rad2 * 0.7, 1.2 + (i % 3) * 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  /** 北斗七星连线 + 旋转星盘刻度 */
  function drawConstellation(t, k) {
    if (k <= 0.02) return;
    var pts = [[0.18, 0.24], [0.29, 0.19], [0.40, 0.25], [0.48, 0.33], [0.58, 0.35], [0.68, 0.30], [0.78, 0.20]];
    ctx.save();
    ctx.strokeStyle = rgb(cur.dust, 0.24 * k); ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (var i = 0; i < pts.length; i++) {
      var x = pts[i][0] * W, y = pts[i][1] * H;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
    for (var j = 0; j < pts.length; j++) {
      var px = pts[j][0] * W, py = pts[j][1] * H;
      var tw = 0.75 + 0.25 * Math.sin(t * 2.4 + j);
      var halo = ctx.createRadialGradient(px, py, 1, px, py, 16);
      halo.addColorStop(0, rgb(cur.midStar, 0.42 * k * tw));
      halo.addColorStop(1, rgb(cur.midStar, 0));
      ctx.fillStyle = halo;
      ctx.beginPath(); ctx.arc(px, py, 16, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = rgb(cur.star, 0.78 * k * tw);
      ctx.beginPath(); ctx.arc(px, py, 2.2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.translate(W * 0.5, H * 0.45); ctx.rotate(t * 0.04);
    ctx.strokeStyle = rgb(cur.star, 0.08 * k); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(0, 0, 186, 0, Math.PI * 2); ctx.stroke();
    for (var m = 0; m < 36; m++) {
      var a = m * Math.PI / 18;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * (m % 3 === 0 ? 178 : 182), Math.sin(a) * (m % 3 === 0 ? 178 : 182));
      ctx.lineTo(Math.cos(a) * 190, Math.sin(a) * 190);
      ctx.stroke();
    }
    ctx.restore();
  }

  /** 金乌日轮 + 脉动日珥 + 日冕光环 */
  function drawSun(t, k) {
    if (k <= 0.02) return;
    var cx = W * 0.5, cy = H * 0.27, pulse = 0.94 + 0.06 * Math.sin(t * 2.1);
    ctx.save();
    var halo = ctx.createRadialGradient(cx, cy, 10, cx, cy, 190 * pulse);
    halo.addColorStop(0, rgb(cur.midStar, 0.26 * k));
    halo.addColorStop(0.45, rgb(cur.n1, 0.13 * k));
    halo.addColorStop(1, rgb(cur.n1, 0));
    ctx.fillStyle = halo; ctx.fillRect(0, 0, W, H);
    ctx.translate(cx, cy); ctx.rotate(t * 0.08);
    for (var i = 0; i < 16; i++) {
      var a = i * Math.PI / 8, len = (i % 2 ? 82 : 108) * (0.9 + 0.1 * Math.sin(t * 3 + i));
      ctx.strokeStyle = rgb(cur.midStar, 0.16 * k); ctx.lineWidth = i % 2 ? 1.2 : 2;
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * 48, Math.sin(a) * 48);
      ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len); ctx.stroke();
    }
    ctx.fillStyle = rgb(cur.midStar, 0.10 * k);
    ctx.beginPath(); ctx.arc(0, 0, 52 * pulse, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = rgb(cur.midStar, 0.30 * k); ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(0, 0, 56 * pulse, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }

  /** 血月蚀轮 + 贝利珠 + 暗影射线 */
  function drawEclipse(t, k) {
    if (k <= 0.02) return;
    var cx = W * 0.5, cy = H * 0.29, r = 62;
    ctx.save();
    var halo = ctx.createRadialGradient(cx, cy, r * 0.7, cx, cy, r * 2.4);
    halo.addColorStop(0, rgb(cur.n2, 0.22 * k));
    halo.addColorStop(0.4, rgb(cur.n1, 0.10 * k));
    halo.addColorStop(1, rgb(cur.n1, 0));
    ctx.fillStyle = halo; ctx.fillRect(0, 0, W, H);
    var ring = ctx.createRadialGradient(cx, cy, r * 0.80, cx, cy, r * 1.34);
    ring.addColorStop(0, 'rgba(0,0,0,0)');
    ring.addColorStop(0.38, rgb(cur.midStar, 0.34 * k));
    ring.addColorStop(1, rgb(cur.n1, 0));
    ctx.fillStyle = ring;
    ctx.beginPath(); ctx.arc(cx, cy, r * 1.34, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(6,4,16,0.72)';
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = rgb(cur.midStar, 0.62 * k);
    ctx.beginPath(); ctx.arc(cx + r * 0.92, cy - r * 0.22, 3, 0, Math.PI * 2); ctx.fill();
    ctx.translate(cx, cy); ctx.rotate(-t * 0.05);
    for (var i = 0; i < 12; i++) {
      var a = i * Math.PI / 6;
      ctx.strokeStyle = rgb(cur.n1, 0.07 * k); ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * (r + 6), Math.sin(a) * (r + 6));
      ctx.lineTo(Math.cos(a) * (r + 130), Math.sin(a) * (r + 130)); ctx.stroke();
    }
    ctx.restore();
  }

  /** 天工星轨：经纬网格 + 同心齿轮刻度 + 循轨光点 */
  function drawOrbit(t, k) {
    if (k <= 0.02) return;
    ctx.save(); ctx.translate(W * 0.5, H * 0.44);
    ctx.strokeStyle = rgb(cur.dust, 0.06 * k); ctx.lineWidth = 1;
    for (var gx = -2; gx <= 2; gx++) {
      ctx.beginPath(); ctx.moveTo(gx * 96, -H); ctx.lineTo(gx * 96, H); ctx.stroke();
    }
    for (var gy = -3; gy <= 3; gy++) {
      ctx.beginPath(); ctx.moveTo(-W, gy * 96); ctx.lineTo(W, gy * 96); ctx.stroke();
    }
    for (var i = 0; i < 4; i++) {
      var r = 52 + i * 38, ticks = 12 + i * 4;
      ctx.strokeStyle = rgb(cur.dust, (0.17 - i * 0.02) * k);
      ctx.lineWidth = i % 2 ? 1 : 1.4;
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
      for (var j = 0; j < ticks; j++) {
        var a = j * Math.PI * 2 / ticks + t * (i % 2 ? -0.06 : 0.05);
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * (r - 4), Math.sin(a) * (r - 4));
        ctx.lineTo(Math.cos(a) * (r + 4), Math.sin(a) * (r + 4));
        ctx.stroke();
      }
    }
    for (var q = 0; q < 6; q++) {
      var rr = 52 + (q % 4) * 38, aa = t * (0.25 + q * 0.06) + q * 1.1;
      ctx.fillStyle = rgb(cur.midStar, 0.80 * k);
      ctx.beginPath(); ctx.arc(Math.cos(aa) * rr, Math.sin(aa) * rr, 2.6, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  /** 赤金极光带 */
  function drawAurora(t, k) {
    if (k <= 0.02) return;
    ctx.save();
    for (var b = 0; b < 2; b++) {
      var yy = H * (0.20 + b * 0.34) + Math.sin(t * 0.32 + b * 2.1) * 22;
      var col = b === 0 ? cur.n1 : cur.n2;
      var grad = ctx.createLinearGradient(0, yy - 62, 0, yy + 78);
      grad.addColorStop(0, rgb(col, 0));
      grad.addColorStop(0.48, rgb(col, 0.15 * k));
      grad.addColorStop(1, rgb(col, 0));
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(-10, yy + Math.sin(t * 0.55 + b) * 18);
      ctx.quadraticCurveTo(W * 0.34, yy - 46 + Math.cos(t * 0.48 + b) * 16,
        W * 0.68, yy + 10 + Math.sin(t * 0.42 + b) * 16);
      ctx.quadraticCurveTo(W * 0.88, yy + 34, W + 10, yy - 10 + Math.cos(t * 0.38 + b) * 12);
      ctx.lineTo(W + 10, yy + 82);
      ctx.lineTo(-10, yy + 82);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }

  /** 斜向星河带：旋转坐标下的星云光带 + 密集微星 */
  function drawGalaxy(t, k) {
    if (k <= 0.02) return;
    ctx.save(); ctx.translate(W * 0.5, H * 0.45); ctx.rotate(-0.46);
    var grad = ctx.createRadialGradient(0, 0, 10, 0, 0, W * 0.78);
    grad.addColorStop(0, rgb(cur.star, 0.12 * k));
    grad.addColorStop(0.45, rgb(cur.n1, 0.08 * k));
    grad.addColorStop(1, rgb(cur.n1, 0));
    ctx.fillStyle = grad;
    ctx.save(); ctx.scale(1, 74 / (W * 0.78));
    ctx.beginPath(); ctx.arc(0, 0, W * 0.78, 0, Math.PI * 2);
    ctx.fill(); ctx.restore();
    ctx.fillStyle = rgb(cur.star, 0.28 * k);
    for (var i = 0; i < 26; i++) {
      var sx = ((i * 73.13) % (W * 1.3)) - W * 0.65;
      var sy = ((i * 29.71) % 110) - 55;
      ctx.globalAlpha = 0.35 + 0.65 * Math.abs(Math.sin(t * (1.2 + i % 5 * 0.3) + i));
      ctx.fillRect(sx, sy, 1.4, 1.4);
    }
    ctx.restore();
  }

  /** 旋转祥云法阵 */
  function drawRune(t, k) {
    if (k <= 0.02) return;
    ctx.save(); ctx.translate(W * 0.5, H * 0.42); ctx.rotate(t * 0.06);
    ctx.strokeStyle = rgb(cur.dust, 0.09 * k); ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(0, 0, 130, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, 108, 0, Math.PI * 2); ctx.stroke();
    for (var i = 0; i < 8; i++) {
      var a = i * Math.PI / 4;
      ctx.beginPath(); ctx.arc(0, 0, 119, a + 0.08, a + 0.55);
      ctx.strokeStyle = rgb(cur.midStar, 0.16 * k); ctx.lineWidth = 2.2; ctx.stroke();
      ctx.fillStyle = rgb(cur.midStar, 0.22 * k);
      ctx.fillRect(Math.cos(a) * 141 - 1.5, Math.sin(a) * 141 - 1.5, 3, 3);
    }
    ctx.restore();
  }

  /** 福袋王帝星日晕 */
  function drawBossAura(t, k) {
    if (k <= 0.02) return;
    var pulse = 0.72 + 0.28 * Math.sin(t * 2.6), cx = W * 0.5, cy = H * 0.28;
    ctx.save();
    var halo = ctx.createRadialGradient(cx, cy, 8, cx, cy, 220);
    halo.addColorStop(0, 'rgba(255,214,120,' + (0.22 * k * pulse).toFixed(3) + ')');
    halo.addColorStop(0.42, 'rgba(217,43,43,' + (0.16 * k * pulse).toFixed(3) + ')');
    halo.addColorStop(1, 'rgba(217,43,43,0)');
    ctx.fillStyle = halo; ctx.fillRect(0, 0, W, H);
    ctx.translate(cx, cy); ctx.rotate(t * 0.12);
    for (var i = 0; i < 12; i++) {
      var a = i * Math.PI / 6, len = (i % 2 === 0 ? 150 : 105) * pulse;
      ctx.strokeStyle = 'rgba(255,206,110,' + (0.09 * k * pulse).toFixed(3) + ')';
      ctx.lineWidth = i % 2 === 0 ? 2 : 1;
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * 34, Math.sin(a) * 34);
      ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len); ctx.stroke();
    }
    ctx.restore();
    var edge = ctx.createRadialGradient(W * 0.5, H * 0.5, H * 0.28, W * 0.5, H * 0.5, H * 0.72);
    edge.addColorStop(0, 'rgba(160,16,26,0)');
    edge.addColorStop(1, 'rgba(160,16,26,' + (0.22 * k * pulse).toFixed(3) + ')');
    ctx.fillStyle = edge; ctx.fillRect(0, 0, W, H);
  }

  function drawBg(t) {
    var g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, rgb(cur.top));
    g.addColorStop(0.55, rgb(cur.mid));
    g.addColorStop(1, rgb(cur.bottom));
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

    var n1 = ctx.createRadialGradient(
      W * 0.24 + Math.sin(t * 0.22) * 28, H * 0.24 + Math.cos(t * 0.17) * 18, 6,
      W * 0.24, H * 0.24, 185);
    n1.addColorStop(0, rgb(cur.n1, 0.20)); n1.addColorStop(1, rgb(cur.n1, 0));
    ctx.fillStyle = n1; ctx.fillRect(0, 0, W, H);

    var n2 = ctx.createRadialGradient(
      W * 0.78 + Math.cos(t * 0.18) * 24, H * 0.72 + Math.sin(t * 0.2) * 20, 6,
      W * 0.78, H * 0.72, 200);
    n2.addColorStop(0, rgb(cur.n2, 0.15)); n2.addColorStop(1, rgb(cur.n2, 0));
    ctx.fillStyle = n2; ctx.fillRect(0, 0, W, H);

    drawAurora(t, cur.aurora);
    drawGalaxy(t, cur.galaxy);
    drawJade(t, cur.jade);
    drawSun(t, cur.sun);
    drawEclipse(t, cur.eclipse);
    drawOrbit(t, cur.orbit);
    drawConstellation(t, cur.constellation);
    drawIce(t, cur.ice);
    drawRune(t, cur.rune);
    drawComet(t, cur.comet);

    for (var i = 0; i < starsFar.length; i++) {
      var sf = starsFar[i];
      ctx.fillStyle = rgb(cur.star, 0.28 + 0.62 * Math.abs(Math.sin(t * sf.tw + sf.ph)));
      ctx.fillRect(sf.x, sf.y, sf.s, sf.s);
    }
    for (var j = 0; j < starsMid.length; j++) {
      var sm = starsMid[j];
      ctx.fillStyle = rgb(cur.midStar, 0.35 + 0.65 * Math.abs(Math.sin(t * sm.tw + sm.ph)));
      ctx.fillRect(sm.x - sm.s * 0.5, sm.y, sm.s, 1.2);
      ctx.fillRect(sm.x, sm.y - sm.s * 0.5, 1.2, sm.s);
    }
    for (var k = 0; k < dust.length; k++) {
      var d = dust[k];
      ctx.fillStyle = rgb(cur.dust, 0.18 + 0.42 * Math.abs(Math.sin(d.ph)));
      ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2); ctx.fill();
    }
    drawEmber(t, cur.ember);
    drawBossAura(t, cur.bossAura);

    if (shooting) {
      ctx.save();
      var lg = ctx.createLinearGradient(shooting.x, shooting.y,
        shooting.x - shooting.vx * 8, shooting.y - shooting.vy * 8);
      lg.addColorStop(0, rgb(cur.midStar, Math.max(0, shooting.life)));
      lg.addColorStop(1, rgb(cur.midStar, 0));
      ctx.strokeStyle = lg; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(shooting.x, shooting.y);
      ctx.lineTo(shooting.x - shooting.vx * 8, shooting.y - shooting.vy * 8); ctx.stroke();
      if (shooting.twin) {
        ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(shooting.x + 10, shooting.y - 14);
        ctx.lineTo(shooting.x + 10 - shooting.vx * 6, shooting.y - 14 - shooting.vy * 6); ctx.stroke();
      }
      ctx.restore();
    }
  }

  function getBgScene() {
    var out = { name: target.name, index: sceneIndex, bossAura: cur.bossAura, flow: cur.flow };
    for (var i = 0; i < FX.length; i++) out[FX[i]] = cur[FX[i]];
    return out;
  }
  initBg();

function draw(c, t) {
  ctx = c;
  drawBg(t);
}

module.exports = {
  init: initBg,
  update: updateBg,
  draw: draw,
  sceneFor: sceneFor,
  getScene: getBgScene
};

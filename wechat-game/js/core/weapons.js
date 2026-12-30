/**
 * js/core/weapons.js — 兵谱定义与掉落规则
 * 与网页版 game.html 的 WEAPONS 表保持同步：12 种武器随关卡逐步解锁，重复拾取可升至 3 阶。
 */
var WEAPONS = [
  { id: 'rapid',   ch: '连', name: '连发金针', color: '#ffe08a', unlock: 1,  desc: '射速大幅提升' },
  { id: 'triple',  ch: '三', name: '三向散射', color: '#5cff9b', unlock: 1,  desc: '扇形多道金针' },
  { id: 'shield',  ch: '盾', name: '护体金光', color: '#3ce6ff', unlock: 1,  desc: '护盾抵挡伤害' },
  { id: 'pierce',  ch: '穿', name: '穿云金针', color: '#ffb86c', unlock: 2,  desc: '金针穿透福袋' },
  { id: 'heavy',   ch: '重', name: '镇福重锤', color: '#ff6b7a', unlock: 3,  desc: '重锤镇福，福气加倍' },
  { id: 'thunder', ch: '雷', name: '九霄落雷', color: '#c79bff', unlock: 4,  desc: '天雷自动劈击' },
  { id: 'wing',    ch: '翼', name: '祥云副炮', color: '#7cf6ff', unlock: 5,  desc: '双翼协同射击' },
  { id: 'homing',  ch: '引', name: '灵犀追踪', color: '#ffd166', unlock: 6,  desc: '金针自动追击' },
  { id: 'orb',     ch: '轮', name: '乾坤法轮', color: '#ff9f43', unlock: 7,  desc: '法轮护身纳福' },
  { id: 'boom',    ch: '爆', name: '爆竹连爆', color: '#ff7b54', unlock: 8,  desc: '命中范围爆裂' },
  { id: 'frost',   ch: '缓', name: '冰封玉符', color: '#9be7ff', unlock: 9,  desc: '福袋福珠减速' },
  { id: 'phoenix', ch: '凰', name: '火凤九霄', color: '#ff4d6d', unlock: 10, desc: '火凤贯穿火羽' }
];

var WMAP = {};
for (var i = 0; i < WEAPONS.length; i++) WMAP[WEAPONS[i].id] = WEAPONS[i];

var MAX_LV = 3;
var BASE_DUR = 480;

function wlv(sheep, id) {
  return sheep.weapons && sheep.weapons[id] ? sheep.weapons[id].lv : 0;
}
function wdur(id) {
  return BASE_DUR + (WMAP[id].unlock - 1) * 24;
}
function pool(level) {
  var out = [];
  for (var i = 0; i < WEAPONS.length; i++) {
    if (level >= WEAPONS[i].unlock) out.push(WEAPONS[i]);
  }
  return out;
}
function unlocksAt(level) {
  var out = [];
  for (var i = 0; i < WEAPONS.length; i++) {
    if (WEAPONS[i].unlock === level) out.push(WEAPONS[i]);
  }
  return out;
}
function pick(level, lastWeapon) {
  var p = pool(level), weights = [], total = 0;
  for (var i = 0; i < p.length; i++) {
    var boost = (level - p[i].unlock <= 1) ? 2.2 : 1; // 新解锁兵谱短期加权
    var wt = boost + (p[i].unlock - 1) * 0.06;
    weights.push(wt); total += wt;
  }
  var r = Math.random() * total, chosen = p[p.length - 1];
  for (var j = 0; j < p.length; j++) {
    r -= weights[j];
    if (r <= 0) { chosen = p[j]; break; }
  }
  if (p.length > 1 && chosen.id === lastWeapon && Math.random() < 0.75) {
    chosen = p[(p.indexOf(chosen) + 1 + (Math.random() * 2 | 0)) % p.length];
  }
  return chosen.id;
}

module.exports = {
  WEAPONS: WEAPONS,
  WMAP: WMAP,
  MAX_LV: MAX_LV,
  wlv: wlv,
  wdur: wdur,
  pool: pool,
  unlocksAt: unlocksAt,
  pick: pick
};

/**
 * js/platform/config.js — 平台能力配置（广告位 / 排行榜 / 分享）
 * 上线前在此填入平台后台创建的真实广告位 ID；留空时对应功能自动降级隐藏，不会报错或误发奖励。
 */
module.exports = {
  // 与开放数据域 open-data-context/index.js 保持一致的排行榜数据 key
  rankKey: 'score',

  ads: {
    // 微信：MP 后台「流量主 → 广告管理」创建；抖音：开放平台「商业化 → 流量主 → 广告管理」创建
    rewardUnitId: '',
    interstitialUnitId: '',
    // 抖音插屏限制：启动 15s 内不可展示，两次间隔 ≥30s；本作统一按 30s 节流
    interstitialMinIntervalMs: 30000,
    interstitialMaxPerSession: 1
  },

  share: {
    title: '瑞羊迎福 · 2027 丁未羊年 30 秒接福挑战',
    query: ''
  }
};

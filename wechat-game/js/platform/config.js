/**
 * js/platform/config.js — 平台能力配置（唯一激励视频广告位 / 排行榜 / 分享）
 * 广告位 ID 来自微信公众平台「功能 → 流量主 → 广告管理 → 激励视频」，格式 adunit- 开头。
 * 未填入真实 ID 时：不创建广告实例，复活与双倍分数按钮自动隐藏，游戏流程不受影响。
 */
module.exports = {
  // 与开放数据域 open-data-context/index.js 保持一致的排行榜数据 key
  rankKey: 'score',

  ads: {
    // 将真实激励视频广告位 ID 填入此处，例如：'adunit-xxxxxxxxxxxxxxxx'
    // 两个场景（死亡复活、双倍分数）共用这一个官方激励视频广告位
    rewardUnitId: ''
  },

  share: {
    title: '瑞羊迎福 · 2027 丁未羊年无尽闯关接福',
    query: ''
  }
};

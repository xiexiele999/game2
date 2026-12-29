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
    rewardUnitId: '',
    // 本地联调预览开关：默认 false；仅在需要本地验证奖励流程时临时改为 true。
    // 为 true 且未配置真实广告位 ID、非正式版（envVersion !== 'release'）时，
    // 结算页显示「看广告复活」「看广告得双倍分数」，点击弹出本地模拟层，不调用广告接口。
    // 正式版始终忽略此开关；填入真实 adunit- ID 后真实广告优先生效。
    debugPreview: false
  },

  // 分享卡片标题统一取 app.json / app.js 的游戏名称，确保与微信后台注册名称完全一致；
  // 不附加副标题，以避免分享卡片与正式名称不一致被判违规。
  share: {
    title: '',
    query: ''
  }
};

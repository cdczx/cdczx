# v2rayN（Xray 核心）分流规则

- [科研 / Research](./Research.json)：局域网和原配置列出的大陆/本地科研站点直连；Google、GitHub 和 Scholar 走当前代理。
- [成人站点 / Adult](./Adult.json)：局域网直连；Google 和原配置列出的成人站点走当前代理，不是屏蔽规则。
- 两份规则均默认直连。`proxy` 指 v2rayN 当前活动服务器，不绑定或携带任何节点。
- 原 Shadowrocket 配置不变；这两份 JSON 是可重新生成的快照，不是滚动更新订阅。

## macOS 导入

1. 先从剪贴板导入节点链接，设为活动服务器，并使用 Xray 核心。
2. 在「设置 → 路由设置」添加独立规则集，在 URL 栏填 GitHub Raw 地址，再点「从 URL 导入规则」；亦可下载 JSON 后从文件导入。两个配置分别建立，不要追加到同一套。
3. 保存并在主窗口切换路由。确认「最终出站」为 direct（较新的 v2rayN 会把末尾兼容规则转换为该设置）。域名策略建议 AsIs，避免 IP 规则主动触发 DNS 解析。
4. 浏览器用「自动配置系统代理」，不要同时开启另一款系统代理。

v2rayN 路由只能在流量进入客户端后分流；Shadowrocket 的系统级 SkipLAN / TUN 路由排除、DNS 和 IPv6 全局选项不包含在可导入规则数组里。已保留可表达的局域网域名和 IP 直连。原 Google 列表中 3 条 USER-AGENT 匹配无法转换，Google 域名/IP 规则保留。

## 来源与更新

原配置：[`SR_blacklist_Research.conf`](../SR_blacklist_Research.conf)、[`SR_blacklist_Adult.conf`](../SR_blacklist_Adult.conf)。
Lan、Google、GitHub、Scholar 来自 [blackmatrix7/ios_rule_script](https://github.com/blackmatrix7/ios_rule_script/tree/master/rule/Shadowrocket)。派生列表依照 [GPL-2.0](./LICENSE-GPL-2.0.txt) 分发。生成版本的上游列表 blob SHA 如下：

- Lan: `81866b6422b5aae05cd96b3c0daf8ef4efad8daa`
- Google: `9e02506e6c11c029cd11ff7fe0f4a964d9c9252e`
- GitHub: `1e40581e8ac89fe6aa5e739978dbc22d38c03b96`
- Scholar: `c7dbefc13586005443b0c68441f380e57ea15d96`

在仓库目录运行 `node v2rayn/build.mjs` 可从原配置和上游重建两个 JSON（Node.js 18+）；然后在 v2rayN 对原规则集重新导入，选择替换，不要追加。

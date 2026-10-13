# 待确认的问题

Codex 在实现中遇到文档没写清楚的地方，按下面的格式追加。设计方在「状态」下面直接回复。

```
## Qn 一句话问题
- 位置：文件和行号，或 DESIGN.md 章节
- 我的选择：…
- 理由：…
- 状态：待确认
```

---

## Q1 原型的颜色字面量与 token 限制冲突

- 位置：prototype/hum.html 的 .round.light:hover、.dial[aria-current]、.card、.orb、.sub-top、.dock；AGENTS.md §3.7、§4。
- 我的选择：#fff 改用 --fg；白色 0.45 光晕改用 --glow；白色 0.08 卡片光与 0.06 内阴影改用最接近的 --line；透明黑改用 transparent。不增加或修改 token。
- 理由：硬规则优先于 T1 的逐条复制要求；这些是明确列出的迁移差异，CSS 回归检查不能将它们冒充为原样一致。
- 状态：待确认

## Q2 原型部分动效没有使用规定的时间与缓动 token

- 位置：prototype/hum.html 的 .mark svg、.dial .ic、.card、.ear.ping::after、.splash、.wisdom、.c-item、.toast；AGENTS.md §4。
- 我的选择：已有同值时间直接引用 token；其余时间用现有 token 的 calc 倍数表达，保留原时长（350/300/600/900/3200ms）；breathe 的 ease-in-out 改用 --ease。可见性开关的零延迟保留为零，不是可见动画。
- 理由：既不新增 token，又尽量保留原型节奏；减少动效的 0.01ms 覆盖保持不变。
- 状态：待确认

## Q3 原型部分字号不在硬规则指定的阶梯内

- 位置：prototype/hum.html 的 .dial、.tag、.scn .sub、.ear b、.splash h1、.mini-st、.dock-meta、.p-meta、.mix-row small；AGENTS.md §4、DESIGN.md §4.2。
- 我的选择：13.5→14、10.5→11、11.5→12、12.5→13、28→32、启动页 46→display 36（单位均为 px）。其余字号、字体栈、设计 token 保持原值。
- 理由：原型与 DESIGN.md §6 的局部字号说明不能覆盖 AGENTS.md 的字号阶梯约束，先采用现有阶梯里最接近的值。
- 状态：待确认

## Q4 四个 CSS 文件容不下格式化后的完整原型规则

- 位置：TASKS.md T1 步骤 5、AGENTS.md §10。
- 我的选择：保留 tokens.css、base.css、components.css、screens.css 四个入口；组件和页面入口用本地 @import 分到语义明确的子文件，每个代码文件不超过 300 行。
- 理由：既保留要求的入口与全部选择器，又满足文件长度限制；不添加依赖。
- 状态：待确认

## Q5 浏览器自动化无法提供人耳试听结论

- 位置：AGENTS.md §1 的每个声景至少听 30 秒。
- 我的选择：通过用户手势逐个播放 7 个声景至少 30 秒，核对播放状态和对应画面；记录实际浏览结果，不宣称已完成人耳听感验证。
- 理由：当前工具没有将扬声器输出提供给模型的音频感知接口；T1 不迁移声音。T3 的主观对照仍需要实际试听，不能以计时替代。
- 状态：待确认

## Q6 白名单缺少测试所需的 Node 类型且 axe 自动解析了不同的 Playwright 版本

- 位置：AGENTS.md §11；@axe-core/playwright 的 playwright-core peer dependency；tests/types/node-test.d.ts。
- 我的选择：直接开发依赖保持八项及指定版本不变，用 overrides 将传递依赖 playwright-core 固定为 1.48.2；仅为测试使用的 fs/path/url/crypto API 提供窄类型声明，不安装 @types/node。
- 理由：安装结果中 axe 使用 1.64.0、测试运行器使用 1.48.2，造成 Page 类型冲突。统一传递依赖即可修正，不需要类型强转或增加白名单外包。
- 状态：待确认

## Q7 种子冲突、耗尽和旧存储缺少边界规则

- 位置：TASKS.md T2；audio/rng.ts、audio/bias.ts、app/store.ts。
- 我的选择：同一编号既喜欢又不喜欢时优先回避；所有 9999 个种子均被排除时明确返回异常，由调用层显示可处理的结果，不悄悄重用；未知存储版本重置默认值；seedPrefs 作为反馈派生缓存，不信任导入值。反馈计算忽略未来时间、去重单条原因并按时间取最近 10 条。
- 理由：避免悄悄违反回避规则、死循环或导入不一致状态；当前反馈最多 200 条，正常使用不会耗尽种子。
- 状态：待确认

## Q8 原型的和弦音吸附会违反摇篮曲步进上限

- 位置：prototype/hum.html 的 cradle.phrase/snap；DESIGN.md §8.8；audio/lullaby.ts。
- 我的选择：保留随机调用次数、随机步进候选、节奏和音域；普通强拍优先沿用原吸附顺序，同时限制在上一音级 ±2 内。若两个限制没有交集，选上一音级 ±2 内距离随机目标最近的和弦音。第 7 小节末尾与第 8 小节的强制归属仍按原型。只修正违反文档性质的音高，不修改原型文件。
- 理由：按原型逐行迁移的测试在种子 2、第 6 小节出现 8→5，差为 3；与文档“相邻音级差 ≤2”无法同时满足。优先落实文档并保留最小差异；受影响种子的旋律可能与原型不同，不能宣称全部同种子声音完全一致。
- 状态：待确认

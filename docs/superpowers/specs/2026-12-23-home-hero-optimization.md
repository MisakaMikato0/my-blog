# 首页首屏（白玉楼庭院 Hero）优化清单

- 日期：2026-12-23
- 范围：`/` 首屏庭院场景（`HomeHero.astro` → `HeroCourtyard.astro` / `HeroContact.astro`、`home-courtyard-controller.ts`、`home-hero.css`、`homeConfig.hero`）
- 依据：线上截图（1024 宽桌面视口）+ 源码走查
- 状态：只是分析，还没改代码

## 结论速览

| 优先级 | 项 | 类型 | 预估收益 |
| --- | --- | --- | --- |
| P0 | 移动端也在下载 hero 图片（约 650 KB） | 性能 | 移动端首屏流量和 LCP 明显下降 |
| P0 | 离开首屏后 rAF 循环仍每帧运行 | 性能 / 耗电 | 滚到下面后 CPU/GPU 占用下降 |
| P1 | 首屏字体走 jsDelivr 外链 CSS，会阻塞渲染 | 性能 / 稳定性 | 国内访问更稳，FCP 提前 |
| P1 | 背景图只有 1344×756，大屏和 2x 屏会糊 | 视觉 | 大屏清晰度 |
| P1 | 联系卡片不可点击，还挡住右下角角色 | UX / 视觉 | 转化 + 画面整洁 |
| P2 | 每帧写背景 `filter: blur()` | 性能 | 降低合成/重绘成本 |
| P2 | resize 没有节流，每次都重建 canvas | 性能 | 拖窗口时更顺 |
| P2 | 7 个小人按钮带来 7 个 Tab 焦点，读屏会念两遍名字 | 无障碍 | 键盘 / 读屏体验 |
| P2 | 标题和副标题的可读性、文案 | 视觉 / 文案 | 首屏辨识度 |
| P3 | 废弃的马赛克/雨滴 Hero 代码和配置还留着 | 维护 | 代码量和心智负担 |

---

## P0-1 移动端也在下载桌面 hero 资源

**现状**

- `home-hero.css` 在 `max-width: 768px` 时给 `.home-hero` 加了 `display: none`。
- `HeroCourtyard.astro` 里的 `<img>` 都是 `loading="eager"`，背景图和问候帧还加了 `fetchpriority="high"`。
- 浏览器**仍然会下载**位于 `display:none` 容器里的 eager 图片，移动端因此白白多出：

| 资源 | 大小 |
| --- | --- |
| `courtyard-bg.webp` | 197 KB |
| `yuyuko-greet/left/right.webp` | 54 + 54 + 55 KB |
| 7 张 Q 版小人 | 约 293 KB |
| **合计** | **约 650 KB**，其中 2 张还是 high priority，会和移动端真正的首屏资源抢带宽 |

**建议**

1. 背景图换成 `<picture>`，加一条 `<source media="(max-width: 768px)" srcset="data:,">`（或者 1×1 透明图），让移动端不再请求。
2. 小人和幽幽子的帧改成 `data-src`，由 `mountHomeCourtyard()` 在通过 `mobileQuery` 判断后再赋给 `src`。或者干脆用 `loading="lazy"`，因为 `display:none` 下 lazy 图不会加载。
3. `fetchpriority="high"` 只留给背景图（LCP 候选），问候帧去掉。

## P0-2 rAF 循环常驻，离开首屏也不停

**现状**（`home-courtyard-controller.ts` 中的 `startLoop`）

- `tick` 每帧都会跑 `renderStrollers` + `renderCanvas`（32 片花瓣 + 最多 90 个粒子）+ `applyWalkProgress`。
- 循环从挂载开始一直跑到页面卸载。用户滚到百叶窗、展示层、作品快门这些重动效区域时，首屏的循环还在后台抢帧。
- `applyWalkProgress` 在 `onUpdate`（滚动）和 `tick` 里各调用一次，同一帧可能写两遍样式。

**建议**

1. 用 `IntersectionObserver`（或者 ScrollTrigger 的 `onLeave` / `onEnterBack`）判断 hero 是否可见，不可见时 `cancelAnimationFrame`，回来再 `startLoop()`。
2. 加一个 `document.visibilitychange` 监听，标签页切到后台时暂停。
3. `tick` 里只在 `currentProgress` 变化或者处于 idle 动画阶段时才调用 `applyWalkProgress`，`onUpdate` 只更新 `currentProgress`，写样式统一交给 rAF 去做。

## P1-1 首屏字体走外链 CDN

**现状**：`index.astro` 的 head 里同步引入了
`https://cdn.jsdelivr.net/npm/@fontsource/zcool-kuaile@5/index.css`。

- 这是第三方域名上的**阻塞渲染 CSS**。jsDelivr 在国内经常不稳定，一卡住整个首屏就白屏或者延迟。
- 首屏真正用到这个字体的文字其实很少：「幽幽子」「[搬砖/打螺丝]」「欢迎来到白玉楼呀」、小人台词、联系卡片、滚动提示。

**建议**

- 按首屏文案（加上 `COURTYARD_STROLLERS[].line`）在构建时用 `fonttools`/`glyphhanger` 做**子集化**，自托管到 `/assets/fonts/zcool-kuaile-hero.woff2`（预计 < 30 KB），然后 `<link rel="preload" as="font" crossorigin>`，`font-display: swap`。
- 如果暂时不想动构建流程，至少改成 `media="print" onload="this.media='all'"` 异步加载，并且同站自托管。
- 移动端 `home-mobile.css` 也用到了这个字体，子集要把移动端首屏文案一起算进去。

## P1-2 背景图分辨率不够

**现状**：`courtyard-bg.webp` 是 1344×756，CSS 用 `object-fit: cover` 铺满 `100vw × 100svh`，滚动时还会 `scale()` 放大。

- 1920 宽屏要放大约 1.43 倍，2560 或 2x DPR 屏要放大 2 倍以上，屋檐、灯笼的线条会明显发糊。

**建议**：出 1920 和 2560 两档（AVIF 优先、WebP 兜底），用 `srcset` + `sizes="100vw"`，并保留 1344 作为最小档。体积可以靠 AVIF 压回 200 KB 左右。

> [!NOTE]
> 首屏定位是纯观赏的展示场景，不加内容入口或 CTA，也不缩短 pin 的滚动距离；入场动画只由滚动驱动，不做自动播放。

## P1-3 联系卡片：不可点击，还遮挡角色

**现状**

- `homeConfig.hero.contact` 只有 `platform` / `handle`，没有 `href`，所以 `HeroContact` 渲染成了 `<p>`，不能点。
- 截图右下角卡片「御坂17017」正好盖在蕾米莉亚的行走路线和石灯笼上（卡片 z-index 26，小人层是 4）。
- 「B站：」这一行字号 0.88rem，又叠在暗色毛玻璃上，截图里几乎看不出来。

**建议**

1. 配置里补上 `href: "https://space.bilibili.com/38595557"`（`links` 里已经有这个地址），再加 `target="_blank" rel="noopener"`。
2. 平台名换成 `fa7-brands:bilibili` 图标，比文字更容易认。
3. 卡片下移或者缩小。也可以调整 `COURTYARD_STROLLERS` 里最右侧角色的 `baseBottomPercent` 和活动区间，让角色不走到卡片下面。

## P2-1 每帧动态 `filter: blur()`

`applyWalkProgress` 每帧都会给背景图写 `transform` 和 `filter: blur(Npx)`。对全屏图片做动态 blur 开销很高，每次值变化都要重新栅格化。

**建议**：准备一个预先模糊好的背景层（同一张图，叠一层静态 `filter: blur(8px)`），用 `opacity` 在清晰层和模糊层之间交叉淡入，只动 `opacity`/`transform`，都能走合成器。

## P2-2 resize 没有节流

`handleResize` 直接调用 `resizeCanvas()`，每次都会重设 `canvas.width/height`（会清空并重新分配位图）。拖动窗口时每个事件都会触发一次。

**建议**：用 `ResizeObserver(hero)` 加 rAF 合并，尺寸真的变了才重建。

## P2-3 无障碍

- 每个小人是一个 `<button aria-label={name}>`，里面的 `<img alt={name}>` 又写了一遍名字，读屏会念两次 → `img` 改成 `alt=""`。
- 7 个小人按钮排在主内容前面，键盘用户要多按 7 次 Tab → 加 `tabindex="-1"`（它们只是彩蛋），或者包成一个 `role="group" aria-label="庭院里的角色"`，内部用方向键切换。
- `courtyard-speech` 用了 `role="status" aria-live="polite"`，但文字是**逐字打出来**的，读屏可能每个字都播报一次 → 打字过程中设 `aria-busy="true"`，打完再改成 `false`。或者 live 区域只放完整句子，打字动画用 `aria-hidden` 的副本。
- `prefers-reduced-motion` 现在只隐藏了花瓣和光标，pin 还在（`reducedMotion` 分支没有创建 ScrollTrigger，这一点是对的）。可以确认一下这个分支下 `scroll-hint` 是否也应该隐藏。

## P2-4 标题和副标题的视觉 / 文案

- 「幽幽子」用浅粉 `#ffe2ec`，背景正好是粉色樱花枝，对比度偏低，主要靠阴影撑着。可以试试在标题背后加一个很淡的径向暗角，或者把描边阴影 `0 3px 0` 的不透明度调高。
- 「[搬砖/打螺丝]」带方括号，看起来像没替换的占位符。可以考虑去掉括号，或者换成「Java 后端 · AI 折腾中」这种更有信息量的标签，和下面百叶窗里的技能叙事呼应。
- `homeConfig.bio`（「且视他人之疑目如盏盏鬼火……」）首屏没有展示，可以作为一行小字放到副标题下面，用打字效果出现。

## P3 清理废弃代码和配置

现在的首屏已经换成庭院方案，下面这些**已经没有任何地方 import 了**：

- `src/components/layout/HeroMosaic.astro`
- `src/utils/home-hero-controller.ts`、`src/utils/home-hero-rain.ts`（以及对应的样式和测试，如果有的话）
- `homeConfig.hero` 里的 `backgroundImage`、`backgroundImages`、`backgroundImageMobile`、`mosaic`、`signature`、`rain`，以及 `types/config.ts` 里对应的类型
- `public/assets/images/home/hero-home3.webp`（427 KB）、`hero-home4.webp`（149 KB）只被上面的废弃配置引用

**建议**：删除之前全局 grep 一遍，再跑 `pnpm check && pnpm test`。`hero-home.webp`、`hero-home1.webp`、`hero-home2.webp` 还被百叶窗 `scenes` 用着，**要保留**。

---

## 特效重设计：冥界 · 白玉楼的黄昏

### 现状问题

现在的特效是“每个角色发一种通用粒子 + 满屏樱花”，问题在于：

1. **主角没有专属特效。** 幽幽子是站点人设，走到镜头前的过程只有缩放和换帧，身上没有任何特效；配角反而各有一套。
2. **粒子不贴人设，像通用素材。** 妖梦是 `wind`（风痕）、灵梦是 `petal-glow`（粉色矩形）、爱丽丝是 `magic`（蓝黄闪点）、蕾米莉亚是 `mist`（红色圆点），换成任何一个角色都说得通。
3. **配色互相打架。** `#fde047` 亮黄、`#c084fc` 霓虹紫、`#e11d48` 正红、`#93c5fd` 天蓝同时出现，像游乐园；和背景的黄昏暖紫调不统一，也没有“冥界”的幽冷感。
4. **没有叙事。** 滚动只会让花瓣下得更快（`rushFactor`），首屏缺少“从黄昏到入夜、亡灵公主现身”的情绪推进。
5. **画法偏糙。** 花瓣每帧 `createLinearGradient`，粒子全部实时画路径；没有发光（加法混合），所以在暗背景上显得平、脏。

### 设计原则

- **主题词**：冥界、亡灵、西行妖、反魂蝶、人魂、黄昏转夜。要优雅、缓慢、通透，不要热闹。
- **主角优先**：画面里视觉最强的特效只属于幽幽子；配角的特效收敛成“小彩蛋”，透明度和数量都压低。
- **只由滚动驱动**：关键演出全部绑定 `progress`，往回滚就倒放；没有时间触发的自动演出。环境层只做缓慢漂浮的 idle 动效，节奏也随 `progress` 变化。
- **统一色板**：所有粒子只从下面 5 个颜色里取，发光统一用 `globalCompositeOperation = "lighter"`。

| 名称 | 颜色 | 用途 |
| --- | --- | --- |
| 樱粉 | `#ffc4d6` | 樱花、幽幽子的主色 |
| 墨樱 | `#d98fb5` | 西行妖花瓣（偏暗、带紫） |
| 蝶紫 | `#c9a7ff` | 反魂蝶、隙间 |
| 魂蓝 | `#bfe0ff` | 人魂、半灵、冰 |
| 灯金 | `#ffd9a0` | 石灯笼、星、符札 |

### 一、环境层（全屏，常驻）

| 层 | 现在 | 改为 |
| --- | --- | --- |
| 落樱 | 32 片同质粉色花瓣，滚动时加速 | 分成 **远 / 中 / 近三层景深**：远层小、模糊、慢；近层大、半透明、偶尔划过镜头。另外混入约 10% **墨樱**花瓣（西行妖），随 `progress` 逐渐增多，暗示“越靠近，冥界越深”。 |
| 人魂（新） | 无 | 4~6 团淡蓝色鬼火在庭院两侧低空缓慢漂浮，带一条短拖尾、轻微呼吸闪烁。`progress` 越大越亮（入夜）。 |
| 石灯笼（新） | 背景图里画死的 | 在两侧石灯笼的位置叠加 CSS 径向光晕（`mix-blend-mode: screen`）。`progress` 0 → 1 时亮度 0.2 → 0.9，并伴有微弱的火光抖动。 |
| 天色（新） | `courtyard-shade` 固定渐变 | 再叠一层由 `progress` 驱动的色调：从黄昏暖紫过渡到夜晚冷蓝紫，顶部加深，营造“日落—入夜”。只改 `opacity`，两层渐变交叉淡入。 |

### 二、主角：幽幽子（按滚动进度分段）

`progress` 阈值沿用现有的 `computeYuyukoWalkState`（0.72 为 `arrived`）。

| 进度 | 演出 | 说明 |
| --- | --- | --- |
| 0 – 0.15 | **蝶影初现** | 西行妖树下（画面中央深处）亮起 3~4 只淡紫色的蝶，慢慢飞向幽幽子出现的位置。 |
| 0.15 – 0.72 | **随行蝶群 + 花瓣卷流** | 幽幽子身边绕着 5~7 只反魂蝶，沿着围绕她的椭圆轨道飞，翅膀开合。步伐落地时，脚边轻轻扬起一圈樱瓣。花瓣层在她周围产生轻微的绕流（向两侧让开），不再是单纯的整体加速。 |
| 0.60 – 0.72 | **展扇** | 在 `greet` 帧前，从她身后展开一道半透明的扇形光弧（用 conic-gradient 画出扇骨纹样，`clip-path` 控制展开角度 0° → 140°），扇面上漂着樱瓣纹。 |
| 0.72 – 0.85 | **反魂蝶 · 绽放** | 问候气泡出现的同时，蝶群向外扩散成一个圆环（致敬符卡「反魂蝶」），停留后逐只化作墨樱花瓣飘落；墨樱在这一段达到峰值。 |
| 0.85 – 1 | **余韵** | 扇面收起，只留 2~3 只蝶停在气泡边缘，随后跟着画面离场淡出。 |

补充：

- 问候气泡的光标已经是花瓣形，保留。气泡外框可以加一圈极细的蝶紫描边光，和蝶群呼应。
- 标题「幽幽子」加一个很淡的鬼火呼吸光（`text-shadow` 的不透明度在 0.45 和 0.6 之间周期变化），亮度也受 `progress` 控制，滚动后随 UI 一起淡出。

### 三、配角（贴合原作设定，数量和亮度都低于主角）

| 角色 | 现在 | 改为 |
| --- | --- | --- |
| 魂魄妖梦 | `wind` 绿白风痕 | **半灵随行**：身旁跟着一团带尾巴的白色半灵，用弹簧阻尼延迟跟随。巡逻转身时，以楼观剑划出一道细长的银白剑光弧。 |
| 八云紫 | 霓虹粉边框隙间 + 紫色四芒星 | 隙间改成**两端系红色蝴蝶结**的细长裂缝，内部是深紫底色，里面的眼睛缓慢眨动。开合时边缘溢出蝶紫色碎屑，代替四芒星。 |
| 琪露诺 | 三线雪花 | **⑨ 冰晶**：六角冰晶 + 偶发的小冰块落地碎裂；路过时，脚下的石板短暂结一层霜（半透明白色椭圆，1 秒内消失）。 |
| 雾雨魔理沙 | 亮黄四芒星 | **彩色星屑拖尾**：用 5 个颜色循环的小星星，饱和度要降低以适配色板。点击她时扫帚尾部喷出一小段迷你魔炮光束（细、短、0.4 秒）。 |
| 博丽灵梦 | 粉色小矩形 | **御札 + 阴阳玉**：身边环绕两颗小阴阳玉，偶尔飘落一张写着朱红纹样的白色符札，会翻转着下落。 |
| 爱丽丝 | 蓝黄闪点 | **上海人偶与丝线**：身侧悬浮一个小人偶，用几乎看不见的细丝连着她的手；粒子换成线轴状的金色光点。 |
| 蕾米莉亚 | 红色圆点 | **小蝙蝠 + 红雾**：滑翔时洒出 2~3 只剪影小蝙蝠扑翅飞走，地面贴着一层很淡的红雾（降饱和的 `#c25b7a`），不要大红。 |

### 四、点击彩蛋（保留现有的 `is-chatting` 机制）

点击配角时，除了气泡和跳跃，再触发一次专属的小爆发：妖梦挥一道剑光、紫开一个小隙间然后瞬移、琪露诺冻住一小片花瓣、魔理沙放迷你魔炮、灵梦掷出一张符札、爱丽丝的人偶鞠躬、蕾米莉亚化作蝙蝠散开再聚拢。每次爆发 ≤ 12 个粒子，时长 ≤ 0.8 秒。

### 五、实现要点

- **贴图缓存**：花瓣、蝶（翅膀开合 4 帧）、人魂、星、冰晶、符札等在挂载时用 `OffscreenCanvas` 预渲染成 sprite，绘制时只用 `drawImage` + `setTransform`。不再每帧创建 gradient 或画 path。
- **分层**：`courtyard-petals` 拆成“后景 canvas（远樱、人魂、配角粒子）”和“前景 canvas（近樱、主角蝶群）”，幽幽子夹在两层中间，形成真实的前后遮挡。
- **类型**：`ParticleKind` 换成按角色命名的联合类型，比如 `youmu-slash | yukari-ribbon | cirno-ice | marisa-stardust | reimu-ofuda | alice-thread | remilia-bat`。主角演出单独放到 `home-courtyard-yuyuko-vfx.ts`，输入是 `progress`，输出是确定性的状态，方便写单元测试。
- **预算**：总粒子数 ≤ 140（环境 70，蝶群 20，配角 50）。
- **降级**：`prefers-reduced-motion` 下只保留一个静态终态：几只停住的蝶、点亮的灯笼、少量静止的花瓣，不做任何粒子运动。
- **和性能项联动**：P0-2（离开首屏时暂停 rAF）必须先做，新特效更重。

---

## 建议的实施顺序

1. P0-1 + P0-2：改动集中在 `HeroCourtyard.astro` 和 controller，风险低、收益大。
2. P1-3 联系卡片补链接 + P2-3 无障碍：基本是改配置和属性。
3. P1-1 字体子集化：需要加一个构建脚本。
4. P1-2 背景高清图：需要出新素材。
5. P3 清理。
6. 特效重设计，按这个顺序做：贴图缓存和分层 → 色板统一 → 幽幽子主角演出 → 环境层（人魂、灯笼、天色） → 配角特效 → 点击彩蛋。

## 验证方式

- Lighthouse（Mobile + Desktop）对比 LCP、TBT、传输体积。
- DevTools → Network，移动端模拟时确认 `home-courtyard/*` 不再被请求。
- DevTools → Performance，滚到百叶窗区域录 5 秒，确认 `home-courtyard-controller` 的 `tick` 不再出现。
- 键盘从页面顶部按 Tab，确认焦点不会在 7 个小人上停留。
- 访问 2560 宽或 2x 屏，目测背景清晰度。

<script lang="ts">
import LiuyaoPanel from "./LiuyaoPanel.svelte";
import LotteryPanel from "./LotteryPanel.svelte";
import Luopan from "./Luopan.svelte";
import MeihuaPanel from "./MeihuaPanel.svelte";
import TarotPanel from "./TarotPanel.svelte";
import XiaoliurenPanel from "./XiaoliurenPanel.svelte";

interface Props {
	title?: string;
	subtitle?: string;
}

let { title = "卜筮", subtitle = "观象玩占，叩问流年与心绪的回响" }: Props =
	$props();

type MethodId = "liuyao" | "meihua" | "xiaoliuren" | "lottery" | "tarot";

const methods: {
	id: MethodId;
	glyph: string;
	tag: string;
	label: string;
	desc: string;
}[] = [
	{
		id: "liuyao",
		glyph: "☰",
		tag: "HEXAGRAM",
		label: "六爻",
		desc: "京房八宫 · 火珠林纳甲",
	},
	{
		id: "meihua",
		glyph: "✿",
		tag: "PLUM ORACLE",
		label: "梅花易数",
		desc: "邵氏心易 · 体用生克",
	},
	{
		id: "xiaoliuren",
		glyph: "◈",
		tag: "SIX PALACES",
		label: "小六壬",
		desc: "六宫掌诀 · 时日定位",
	},
	{
		id: "lottery",
		glyph: "籤",
		tag: "OMIKUJI",
		label: "观音灵签",
		desc: "三山国王 92 签",
	},
	{
		id: "tarot",
		glyph: "✦",
		tag: "ARCANA",
		label: "塔罗",
		desc: "Rider-Waite 体系",
	},
];

let active = $state<MethodId>("liuyao");
</script>

<div class="divination-app">
	<!-- 顶部：白玉楼占星卜筮祭坛横幅（左文案礼法 + 右旋转星象罗盘） -->
	<header class="divination-hero">
		<div class="divination-hero__main">
			<div class="divination-hero__eyebrow-row">
				<span class="divination-hero__pill">
					<span class="divination-hero__dot" aria-hidden="true"></span>
					<span>ORACLE SALON // 占星茶席</span>
				</span>
				<span class="divination-hero__jp" lang="ja" aria-hidden="true">
					幻想郷・卜筮処
				</span>
			</div>

			<div class="divination-hero__title-row">
				<h1 class="divination-hero__title">{title}</h1>
				<span class="divination-hero__seal" aria-hidden="true">无疑不占</span>
			</div>

			<p class="divination-hero__subtitle">{subtitle}</p>

			<p class="divination-hero__disclaimer">
				<span class="divination-hero__disclaimer-tag" aria-hidden="true">✦ 占前礼法</span>
				<span>本站卜筮功能仅供传统文化研究与娱乐参考，不构成任何决策建议，请理性看待结果。</span>
			</p>
		</div>

		<div class="divination-hero__altar">
			<Luopan size={248} />
		</div>
	</header>

	<!-- 五法灵符切换栏（手机端支持横向顺滑滑动） -->
	<div class="divination-app__tabs" role="tablist" aria-label="占卜方法">
		{#each methods as m (m.id)}
			<button
				type="button"
				role="tab"
				aria-selected={active === m.id}
				class="divination-app__tab"
				class:divination-app__tab--active={active === m.id}
				onclick={() => (active = m.id)}
			>
				<span class="divination-app__tab-top" aria-hidden="true">
					<span class="divination-app__tab-glyph">{m.glyph}</span>
					<span class="divination-app__tab-tag">{m.tag}</span>
				</span>
				<span class="divination-app__tab-label">{m.label}</span>
				<span class="divination-app__tab-desc">{m.desc}</span>
			</button>
		{/each}
	</div>

	<!-- 当前法门主操作台 -->
	<div class="divination-app__panel">
		{#if active === "liuyao"}
			<LiuyaoPanel />
		{:else if active === "meihua"}
			<MeihuaPanel />
		{:else if active === "xiaoliuren"}
			<XiaoliurenPanel />
		{:else if active === "lottery"}
			<LotteryPanel />
		{:else if active === "tarot"}
			<TarotPanel />
		{/if}
	</div>
</div>

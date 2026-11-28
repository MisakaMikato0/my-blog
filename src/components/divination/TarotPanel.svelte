<script lang="ts">
import type { TarotResult, TarotSpreadType } from "@/utils/divination";
import { createTarotReading } from "@/utils/divination";
import AiInterpretBox from "./AiInterpretBox.svelte";
import CustomSelect, { type SelectOption } from "./CustomSelect.svelte";

const spreadOptions: SelectOption<TarotSpreadType>[] = [
	{
		id: "single",
		label: "单牌指引",
		badge: "1 张",
		desc: "每日灵光与直觉叩问",
	},
	{
		id: "three",
		label: "时间流（三张）",
		badge: "3 张",
		desc: "过去 · 现在 · 未来脉络",
	},
	{
		id: "love",
		label: "爱情牌阵",
		badge: "情感",
		desc: "心意、阻碍与羁绊走向",
	},
	{
		id: "career",
		label: "事业牌阵",
		badge: "前程",
		desc: "现状、机遇与行动指引",
	},
	{
		id: "decision",
		label: "选择牌阵",
		badge: "二选一",
		desc: "两条分岔路径的对照权衡",
	},
	{
		id: "celtic",
		label: "凯尔特十字",
		badge: "10 张",
		desc: "经典全景深度剖析牌阵",
	},
	{ id: "year", label: "年运牌阵", badge: "12 宫", desc: "十二月流年主题全览" },
];

let spreadType = $state<TarotSpreadType>("three");
let question = $state("");
let result = $state<TarotResult | null>(null);

function cast() {
	result = createTarotReading({ spreadType });
}

function formatDate(ts: number): string {
	return new Date(ts).toLocaleString("zh-CN", { hour12: false });
}
</script>

<div class="panel">
	<div class="panel__form">
		<div class="field">
			<label class="field__label" for="tarot-spread">牌阵选择</label>
			<CustomSelect
				id="tarot-spread"
				bind:value={spreadType}
				options={spreadOptions}
			/>
		</div>
		<div class="field">
			<label class="field__label" for="tarot-question">所问何事</label>
			<input
				id="tarot-question"
				type="text"
				bind:value={question}
				class="field__input"
				placeholder="如：这段感情该如何经营？（留空则以心默问）"
				maxlength="100"
			/>
			<span class="field__hint">先定所问，再行抽牌 —— 无疑不占</span>
		</div>
		<button type="button" class="panel__action" onclick={cast}>抽牌</button>
	</div>

	{#if result}
		<div class="panel__result">
			<div class="panel__result-header">
				<span class="panel__result-kicker">ARCANA SPREAD // 星芒牌阵</span>
				<h3 class="panel__result-title">{result.data.spreadName}</h3>
				<p class="panel__result-meta">
					抽牌时间 {formatDate(result.data.timestamp)}
					{#if result.data.draw?.method}
						· {result.data.draw.method}
					{/if}
				</p>
				{#if question.trim()}
					<p class="panel__result-question">所问：{question.trim()}</p>
				{/if}
			</div>

			<div
				class="tarot-grid"
				class:tarot-grid--single={result.data.cards.length === 1}
			>
				{#each result.data.cards as card, i (i)}
					<div class="tarot-card" class:tarot-card--reversed={card.reversed}>
						<div class="tarot-card__top">
							<span class="tarot-card__position">{card.position}</span>
							<span
								class="tarot-card__orientation"
								class:tarot-card__orientation--rev={card.reversed}
							>
								{card.reversed ? "逆位" : "正位"}
							</span>
						</div>
						<div class="tarot-card__image-wrap">
							<img
								class="tarot-card__image"
								class:is-reversed={card.reversed}
								src="/images/tarot/{card.id - 1}.webp"
								alt="{card.name}{card.reversed ? '（逆位）' : ''}"
								loading="lazy"
								width="180"
								height="315"
							/>
						</div>
						<span class="tarot-card__name">{card.name}</span>
						{#if card.keywords?.length}
							<span class="tarot-card__keywords">
								{card.keywords.slice(0, 4).join(" · ")}
							</span>
						{/if}
						{#if card.element}
							<span class="tarot-card__element">{card.element}</span>
						{/if}
					</div>
				{/each}
			</div>
		</div>
		<AiInterpretBox method="tarot" data={result.data} question={question.trim()} />
	{/if}
</div>

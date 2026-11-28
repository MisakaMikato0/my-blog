<script lang="ts">
import type { XiaoliurenResult } from "@/utils/divination";
import { createXiaoliurenReading } from "@/utils/divination";
import AiInterpretBox from "./AiInterpretBox.svelte";
import DateTimePicker from "./DateTimePicker.svelte";

let customTime = $state("");
let question = $state("");
let result = $state<XiaoliurenResult | null>(null);

function cast() {
	const customDate = customTime ? new Date(customTime) : undefined;
	result = createXiaoliurenReading({ customDate });
}

function formatDate(ts: number): string {
	return new Date(ts).toLocaleString("zh-CN", { hour12: false });
}
</script>

<div class="panel">
	<div class="panel__form">
		<div class="field">
			<label class="field__label" for="xlr-time">占课时间（留空为当前时间）</label>
			<DateTimePicker id="xlr-time" bind:value={customTime} />
		</div>
		<div class="field">
			<label class="field__label" for="xlr-question">所问何事</label>
			<input
				id="xlr-question"
				type="text"
				bind:value={question}
				class="field__input"
				placeholder="如：今日出行吉凶如何？（留空则以心默问）"
				maxlength="100"
			/>
			<span class="field__hint">先定所问，再行占课 —— 无疑不占</span>
		</div>
		<button type="button" class="panel__action" onclick={cast}>起课</button>
	</div>

	{#if result}
		<div class="panel__result">
			<div class="panel__result-header">
				<span class="panel__result-kicker">SIX PALACES // 掌中六宫</span>
				<h3 class="panel__result-title">
					占得：{result.data.primary.name}
				</h3>
				<p class="panel__result-meta">
					农历 {result.data.lunarMonth}月 {result.data.lunarDay}日
					{result.data.isLeapMonth ? "（闰月）" : ""} · {result.data.hourLabel} ·
					干支 {result.data.ganzhi.year} {result.data.ganzhi.month}
					{result.data.ganzhi.day} {result.data.ganzhi.hour} · 占课时间
					{formatDate(result.data.timestamp)}
				</p>
				{#if question.trim()}
					<p class="panel__result-question">所问：{question.trim()}</p>
				{/if}
			</div>

			<div class="xlr-flow">
				{#each result.data.palaceOrder as palace, i (i)}
					<div
						class="xlr-node"
						class:xlr-node--primary={palace.name === result.data.primary.name}
					>
						<span class="xlr-node__name">{palace.name}</span>
						<span class="xlr-node__verse">{palace.verse}</span>
					</div>
					{#if i < result.data.palaceOrder.length - 1}
						<span class="xlr-flow__arrow" aria-hidden="true">→</span>
					{/if}
				{/each}
			</div>

			<div class="panel__grid">
				<div class="panel__block">
					<h4>三盘定位</h4>
					<ul class="panel__list">
						<li>月位：{result.data.sequence.month.name}</li>
						<li>日位：{result.data.sequence.day.name}</li>
						<li>
							时位：{result.data.sequence.hour.name}
							{#if result.data.primary.name === result.data.sequence.hour.name}
								（占得宫）
							{/if}
						</li>
					</ul>
				</div>
				<div class="panel__block">
					<h4>占得宫诀</h4>
					<p class="panel__verse">{result.data.primary.verse}</p>
				</div>
			</div>
		</div>
		<AiInterpretBox method="xiaoliuren" data={result.data} question={question.trim()} />
	{/if}
</div>

<script lang="ts">
import type { LotteryResult } from "@/utils/divination";
import { createLotteryReading } from "@/utils/divination";
import AiInterpretBox from "./AiInterpretBox.svelte";
import DateTimePicker from "./DateTimePicker.svelte";

type Mode = "random" | "number";

let mode = $state<Mode>("random");
let customTime = $state("");
let numberInput = $state("1");
let question = $state("");
let result = $state<LotteryResult | null>(null);
let error = $state("");

function cast() {
	error = "";
	const customDate = customTime ? new Date(customTime) : undefined;
	if (mode === "number") {
		const num = Number.parseInt(numberInput, 10);
		if (!Number.isFinite(num) || num < 1 || num > 92) {
			error = "请输入 1-92 之间的签号";
			return;
		}
		result = createLotteryReading({ customDate, number: num });
	} else {
		result = createLotteryReading({ customDate });
	}
}

function formatDate(ts: number): string {
	return new Date(ts).toLocaleString("zh-CN", { hour12: false });
}
</script>

<div class="panel">
	<div class="panel__form">
		<div class="panel__form-row">
			<div class="field">
				<span class="field__label">求签方式</span>
				<div class="field__seg" role="group" aria-label="求签方式">
					<button
						type="button"
						class:field__seg-item={true}
						class:field__seg-item--active={mode === "random"}
						onclick={() => (mode = "random")}
					>
						随机抽签
					</button>
					<button
						type="button"
						class:field__seg-item={true}
						class:field__seg-item--active={mode === "number"}
						onclick={() => (mode = "number")}
					>
						按签号查签
					</button>
				</div>
			</div>

			<div class="field">
				<label class="field__label" for="lottery-time">求签时间（留空为当前时间）</label>
				<DateTimePicker id="lottery-time" bind:value={customTime} />
			</div>
		</div>

		{#if mode === "number"}
			<div class="field">
				<label class="field__label" for="lottery-number">签号（1-92）</label>
				<input
					id="lottery-number"
					type="number"
					min="1"
					max="92"
					bind:value={numberInput}
					class="field__input"
				/>
			</div>
		{/if}

		<div class="field">
			<label class="field__label" for="lottery-question">所问何事</label>
			<input
				id="lottery-question"
				type="text"
				bind:value={question}
				class="field__input"
				placeholder="如：姻缘何时可成？（留空则以心默问）"
				maxlength="100"
			/>
			<span class="field__hint">先定所问，再行求签 —— 无疑不占</span>
		</div>

		<button type="button" class="panel__action" onclick={cast}>
			{mode === "random" ? "求签" : "查签"}
		</button>
		{#if error}
			<p class="panel__error">{error}</p>
		{/if}
	</div>

	{#if result}
		<div class="panel__result">
			<div class="panel__result-header">
				<span class="panel__result-kicker">OMIKUJI // 御神籤 · 第 {result.data.number} 番</span>
				<h3 class="panel__result-title">{result.data.title}</h3>
				<p class="panel__result-meta">
					第 {result.data.number} 签 · 求签时间 {formatDate(result.data.timestamp)}
					（干支 {result.data.ganzhi.year} {result.data.ganzhi.month}
					{result.data.ganzhi.day} {result.data.ganzhi.hour}）
				</p>
				{#if question.trim()}
					<p class="panel__result-question">所问：{question.trim()}</p>
				{/if}
			</div>

			<div class="omikuji-slip">
				<div class="omikuji-slip__head">
					<span>✿ 灵签诗偈</span>
					<span>NO.{String(result.data.number).padStart(2, "0")}</span>
				</div>
				<pre class="panel__poem">{result.data.poem}</pre>
			</div>

			{#if result.data.story}
				<div class="panel__block">
					<h4>典故</h4>
					<p class="panel__text">{result.data.story}</p>
				</div>
			{/if}

			{#if result.data.details && Object.keys(result.data.details).length > 0}
				<div class="panel__block">
					<h4>解签</h4>
					<ul class="panel__list">
						{#each Object.entries(result.data.details) as [key, value] (key)}
							<li>
								<strong>{key}：</strong>{value}
							</li>
						{/each}
					</ul>
				</div>
			{/if}
		</div>
		<AiInterpretBox method="ssgw" data={result.data} question={question.trim()} />
	{/if}
</div>

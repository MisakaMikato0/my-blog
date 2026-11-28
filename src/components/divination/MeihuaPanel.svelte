<script lang="ts">
import type { MeihuaResult } from "@/utils/divination";
import { createMeihuaReading } from "@/utils/divination";
import {
	deriveChangedLines,
	deriveInterLines,
	type HexagramDiagramItem,
	linesFromYaosDetail,
} from "@/utils/divination/hexagram-diagram";
import AiInterpretBox from "./AiInterpretBox.svelte";
import DateTimePicker from "./DateTimePicker.svelte";
import HexagramDiagram from "./HexagramDiagram.svelte";

type Method = "time" | "number";

let method = $state<Method>("time");
let customTime = $state("");
let numberInput = $state("123");
let question = $state("");
let result = $state<MeihuaResult | null>(null);
let error = $state("");

function cast() {
	error = "";
	const customDate = customTime ? new Date(customTime) : undefined;
	if (method === "number") {
		const num = Number.parseInt(numberInput, 10);
		if (!Number.isFinite(num) || num < 1 || num > 9999) {
			error = "请输入 1-9999 之间的数字";
			return;
		}
		result = createMeihuaReading({ customDate, method, number: num });
	} else {
		result = createMeihuaReading({ customDate });
	}
}

function formatDate(ts: number): string {
	return new Date(ts).toLocaleString("zh-CN", { hour12: false });
}

function buildHexagramItems(data: MeihuaResult["data"]): HexagramDiagramItem[] {
	const original = linesFromYaosDetail(data.yaosDetail);
	const items: HexagramDiagramItem[] = [
		{ name: data.mainHexagram.name, note: "本卦", lines: original },
	];
	if (data.interHexagram) {
		items.push({
			name: data.interHexagram.name,
			note: "互卦",
			lines: deriveInterLines(original),
		});
	}
	if (data.changedHexagram) {
		items.push({
			name: data.changedHexagram.name,
			note: "变卦",
			lines: deriveChangedLines(original),
		});
	}
	return items;
}
</script>

<div class="panel">
	<div class="panel__form">
		<div class="panel__form-row">
			<div class="field">
				<span class="field__label">起卦方式</span>
				<div class="field__seg" role="group" aria-label="起卦方式">
					<button
						type="button"
						class:field__seg-item={true}
						class:field__seg-item--active={method === "time"}
						onclick={() => (method = "time")}
					>
						年月日时起卦
					</button>
					<button
						type="button"
						class:field__seg-item={true}
						class:field__seg-item--active={method === "number"}
						onclick={() => (method = "number")}
					>
						数字起卦
					</button>
				</div>
			</div>

			{#if method === "number"}
				<div class="field">
					<label class="field__label" for="meihua-number">数字（1-9999）</label>
					<input
						id="meihua-number"
						type="number"
						min="1"
						max="9999"
						bind:value={numberInput}
						class="field__input"
					/>
				</div>
			{:else}
				<div class="field">
					<label class="field__label" for="meihua-time">起卦时间（留空为当前时间）</label>
					<DateTimePicker id="meihua-time" bind:value={customTime} />
				</div>
			{/if}
		</div>

		<div class="field">
			<label class="field__label" for="meihua-question">所问何事</label>
			<input
				id="meihua-question"
				type="text"
				bind:value={question}
				class="field__input"
				placeholder="如：此事可成否？（留空则以心默问）"
				maxlength="100"
			/>
			<span class="field__hint">先定所问，再行起卦 —— 无疑不占</span>
		</div>

		<button type="button" class="panel__action" onclick={cast}>起卦</button>
		{#if error}
			<p class="panel__error">{error}</p>
		{/if}
	</div>

	{#if result}
		<div class="panel__result">
			<div class="panel__result-header">
				<span class="panel__result-kicker">PLUM ORACLE // 体用生克</span>
				<h3 class="panel__result-title">
					{result.data.mainHexagram.name}
					<span class="panel__result-arrow">
						{#if result.data.interHexagram}
							互 {result.data.interHexagram.name}
						{/if}
						{#if result.data.changedHexagram}
							→ 变 {result.data.changedHexagram.name}
						{/if}
					</span>
				</h3>
				<p class="panel__result-meta">
					干支 {result.data.ganzhi.year} {result.data.ganzhi.month}
					{result.data.ganzhi.day} {result.data.ganzhi.hour} · 起卦时间
					{formatDate(result.data.timestamp)} ·
					{result.data.calculation?.method ?? ""}
				</p>
				{#if question.trim()}
					<p class="panel__result-question">所问：{question.trim()}</p>
				{/if}
			</div>

			<HexagramDiagram hexagrams={buildHexagramItems(result.data)} />

			<div class="meihua-grid">
				<div class="meihua-card">
					<h4>体卦（{result.data.tiGua.name}）</h4>
					<p>
						{result.data.tiGua.name} · {result.data.tiGua.element} ·
						{result.data.tiGua.nature}
					</p>
					<p class="meihua-card__meta">月令状态：{result.data.analysis.tiSeasonState}</p>
				</div>
				<div class="meihua-card">
					<h4>用卦（{result.data.yongGua.name}）</h4>
					<p>
						{result.data.yongGua.name} · {result.data.yongGua.element} ·
						{result.data.yongGua.nature}
					</p>
					<p class="meihua-card__meta">月令状态：{result.data.analysis.yongSeasonState}</p>
				</div>
				<div class="meihua-card meihua-card--relation">
					<h4>体用关系</h4>
					<p class="meihua-card__relation">{result.data.analysis.tiYongRelation}</p>
					<p class="meihua-card__meta">
						互体 {result.data.interTiGua?.name ?? "-"} 与
						{result.data.analysis.inter1Relation}；互用
						{result.data.interYongGua?.name ?? "-"} 与
						{result.data.analysis.inter2Relation}
					</p>
					<p class="meihua-card__meta">
						变卦关系：{result.data.analysis.changedRelation}
						（{result.data.analysis.changedTiYongRelation}）
					</p>
				</div>
			</div>

			<div class="panel__callout">
				动爻：第 {result.data.movingYao.position}爻（{result.data.movingYao.description}）
			</div>

			{#if result.data.mainHexagram.yongCi || result.data.mainHexagram.yaoCi?.length}
				<div class="panel__block">
					<h4>卦辞 / 爻辞</h4>
					{#if result.data.mainHexagram.yongCi}
						<p class="panel__verse">{result.data.mainHexagram.yongCi}</p>
					{/if}
					{#if result.data.movingYao && result.data.movingYao.position > 0}
						<p class="panel__verse">
							{result.data.movingYao.position}爻：{result.data.mainHexagram
								.movingYaoCi ?? ""}
						</p>
					{/if}
				</div>
			{/if}
		</div>
		<AiInterpretBox method="meihua" data={result.data} question={question.trim()} />
	{/if}
</div>

<script lang="ts">
import type { HexagramDiagramItem } from "@/utils/divination/hexagram-diagram";

interface Props {
	hexagrams: HexagramDiagramItem[];
}

let { hexagrams }: Props = $props();

/** 动爻标记：阳动为老阳 ○，阴动为老阴 × */
function movingMark(line: { type: "阳" | "阴"; changing: boolean }): string {
	if (!line.changing) return "";
	return line.type === "阳" ? "○" : "×";
}
</script>

<div class="hexagram-diagram">
	{#each hexagrams as hex, i (hex.name + i)}
		<div class="hexagram">
			<div class="hexagram__name">
				{#if hex.note}<span class="hexagram__note">{hex.note}</span>{/if}
				<span class="hexagram__title">{hex.name}</span>
			</div>
			<div class="hexagram__lines">
				{#each [...hex.lines].reverse() as line, idx (idx)}
					<div class="hexagram__row">
						<span
							class="hexagram__yao"
							class:is-yang={line.type === "阳"}
							class:is-yin={line.type === "阴"}
							class:is-changing={line.changing}
						></span>
						{#if line.changing}
							<span class="hexagram__mark">{movingMark(line)}</span>
						{/if}
					</div>
				{/each}
			</div>
		</div>
	{/each}
</div>

<style>
	.hexagram-diagram {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(136px, 1fr));
		gap: 0.75rem;
		align-items: stretch;
	}

	.hexagram {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.55rem;
		padding: 0.85rem 0.9rem;
		border-radius: 0.9rem;
		border: 1.5px solid var(--div-border, rgba(255, 92, 147, 0.24));
		background: var(--div-surface-soft, rgba(255, 248, 252, 0.75));
		box-shadow: 2px 2px 0 var(--div-cel-shadow, rgba(255, 92, 147, 0.14));
	}

	.hexagram__name {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.18rem;
		text-align: center;
	}

	.hexagram__note {
		padding: 0.08rem 0.48rem;
		border-radius: 999px;
		background: var(--div-accent-soft, rgba(255, 92, 147, 0.12));
		color: var(--div-sakura, #ff5c93);
		font-family: "JetBrains Mono", ui-monospace, monospace;
		font-size: 0.66rem;
		font-weight: 800;
		letter-spacing: 0.06em;
	}

	.hexagram__title {
		font-size: 0.96rem;
		font-weight: 800;
		color: var(--deep-text);
	}

	.hexagram__lines {
		display: grid;
		gap: 0.34rem;
	}

	.hexagram__row {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: center;
		height: 0.72rem;
	}

	.hexagram__yao {
		display: block;
		height: 0.34rem;
		width: 4.1rem;
		border-radius: 999px;
		background: var(--deep-text);
		opacity: 0.86;
	}

	.hexagram__yao.is-yin {
		background: linear-gradient(
			to right,
			var(--deep-text) 0%,
			var(--deep-text) 40%,
			transparent 40%,
			transparent 60%,
			var(--deep-text) 60%,
			var(--deep-text) 100%
		);
	}

	.hexagram__yao.is-changing {
		background: var(--div-sakura, #ff5c93);
		opacity: 1;
		box-shadow: 0 0 8px rgba(255, 92, 147, 0.45);
	}

	.hexagram__yao.is-yin.is-changing {
		background: linear-gradient(
			to right,
			var(--div-sakura, #ff5c93) 0%,
			var(--div-sakura, #ff5c93) 40%,
			transparent 40%,
			transparent 60%,
			var(--div-sakura, #ff5c93) 60%,
			var(--div-sakura, #ff5c93) 100%
		);
	}

	.hexagram__mark {
		position: absolute;
		left: calc(50% + 2.35rem);
		font-family: "JetBrains Mono", ui-monospace, monospace;
		font-size: 0.72rem;
		font-weight: 800;
		line-height: 1;
		color: var(--div-sakura, #ff5c93);
	}
</style>

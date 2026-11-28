<script lang="ts">
export interface SelectOption<T extends string = string> {
	id: T;
	label: string;
	badge?: string;
	desc?: string;
}

interface Props {
	id?: string;
	value: string;
	options: SelectOption[];
}

let { id, value = $bindable(), options }: Props = $props();

let open = $state(false);
let rootEl: HTMLDivElement | undefined = $state();

const current = $derived(options.find((opt) => opt.id === value) ?? options[0]);

function selectItem(nextId: string): void {
	value = nextId;
	open = false;
}

function handleTriggerKeydown(event: KeyboardEvent): void {
	if (event.key === "ArrowDown" || event.key === "ArrowUp") {
		event.preventDefault();
		if (!open) {
			open = true;
			return;
		}
		const idx = options.findIndex((o) => o.id === value);
		const delta = event.key === "ArrowDown" ? 1 : -1;
		const nextIdx = (idx + delta + options.length) % options.length;
		value = options[nextIdx]?.id ?? value;
	}
}

$effect(() => {
	if (!open) return;
	const onPointerDown = (event: PointerEvent) => {
		if (rootEl && !rootEl.contains(event.target as Node)) {
			open = false;
		}
	};
	const onKeyDown = (event: KeyboardEvent) => {
		if (event.key === "Escape") {
			open = false;
		}
	};
	document.addEventListener("pointerdown", onPointerDown);
	document.addEventListener("keydown", onKeyDown);
	return () => {
		document.removeEventListener("pointerdown", onPointerDown);
		document.removeEventListener("keydown", onKeyDown);
	};
});
</script>

<div class="cselect" bind:this={rootEl}>
	<button
		{id}
		type="button"
		class="cselect__trigger"
		class:is-open={open}
		aria-haspopup="listbox"
		aria-expanded={open}
		onclick={() => (open = !open)}
		onkeydown={handleTriggerKeydown}
	>
		<span class="cselect__spark" aria-hidden="true">✦</span>
		<span class="cselect__current-label">{current?.label ?? ""}</span>
		{#if current?.badge}
			<span class="cselect__current-badge">{current.badge}</span>
		{/if}
		<svg
			class="cselect__chevron"
			class:is-open={open}
			viewBox="0 0 24 24"
			width="15"
			height="15"
			fill="none"
			stroke="currentColor"
			stroke-width="2.2"
			stroke-linecap="round"
			stroke-linejoin="round"
			aria-hidden="true"
		>
			<path d="m6 9 6 6 6-6" />
		</svg>
	</button>

	{#if open}
		<div class="cselect__menu" role="listbox">
			{#each options as opt (opt.id)}
				<button
					type="button"
					role="option"
					aria-selected={opt.id === value}
					class="cselect__option"
					class:is-selected={opt.id === value}
					onclick={() => selectItem(opt.id)}
				>
					<div class="cselect__option-main">
						<span class="cselect__option-label">{opt.label}</span>
						{#if opt.desc}
							<span class="cselect__option-desc">{opt.desc}</span>
						{/if}
					</div>
					<div class="cselect__option-right">
						{#if opt.badge}
							<span class="cselect__option-badge">{opt.badge}</span>
						{/if}
						<span class="cselect__option-check" aria-hidden="true">
							{opt.id === value ? "✦" : ""}
						</span>
					</div>
				</button>
			{/each}
		</div>
	{/if}
</div>

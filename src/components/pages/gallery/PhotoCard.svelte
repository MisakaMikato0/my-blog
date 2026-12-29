<script lang="ts">
interface Props {
	src: string;
	thumbSrc?: string;
	albumId: string;
	alt?: string;
	caption?: string;
	eager?: boolean;
	priority?: boolean;
}

const {
	src,
	thumbSrc = "",
	albumId,
	alt = "",
	caption = "",
	eager = false,
	priority = false,
}: Props = $props();

let container: HTMLDivElement | undefined = $state();
let visible = $state(eager);
let status = $state<"loading" | "loaded" | "error">("loading");

$effect(() => {
	if (eager || visible || !container) return;
	const observer = new IntersectionObserver(
		(entries) => {
			if (entries[0].isIntersecting) {
				visible = true;
				observer.disconnect();
			}
		},
		{ rootMargin: "200px" },
	);
	observer.observe(container);
	return () => observer.disconnect();
});

function onLoad() {
	status = "loaded";
}

function onError() {
	status = "error";
}
</script>

<div class="photo-card-item break-inside-avoid" bind:this={container}>
	<div
		data-fancybox={`gallery-${albumId}`}
		data-src={src}
		data-type="image"
		data-caption={caption || undefined}
		class="photo-card group {visible ? '' : 'invisible'}"
	>
		{#if status !== "error"}
			<div class="photo-card__stage">
				<div
					class="photo-card__skeleton {status === 'loaded' ? 'is-hidden' : ''}"
				></div>
				<img
					src={thumbSrc || src}
					alt={caption || alt}
					loading={eager ? "eager" : "lazy"}
					fetchpriority={priority ? "high" : undefined}
					decoding="async"
					onload={onLoad}
					onerror={onError}
					class="photo-card__img {status === 'loaded' ? 'is-loaded' : ''}"
				/>
				<div class="photo-card__hover" aria-hidden="true">
					<span class="photo-card__zoom-pill">✦ 查看原图</span>
				</div>
			</div>
			{#if caption}
				<div class="photo-card__caption">
					<span>{caption}</span>
				</div>
			{/if}
		{:else}
			<div class="photo-card__broken">
				<span>(｡•́︿•̀｡)</span>
			</div>
		{/if}
	</div>
</div>

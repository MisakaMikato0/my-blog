<script lang="ts">
import { onMount } from "svelte";
import { loadGalleryIndex } from "@/utils/gallery-index-client";
import PhotoCard from "./PhotoCard.svelte";
import type { GalleryIndexDto } from "./types";

interface Props {
	albumId: string;
}

let { albumId }: Props = $props();

let photos = $state<Array<{ path: string; url: string; thumbUrl: string }>>([]);

function applyIndex(data: GalleryIndexDto) {
	const cdnBase: string = data.cdnBase || "";
	const found = data.albums.find((a) => a.id === albumId);
	if (!found) return;
	photos = (found.photos || []).map((p) => ({
		path: p.path,
		url: `${cdnBase}${p.path}`,
		thumbUrl: `${cdnBase}${p.thumb || p.path}`,
	}));
}

onMount(() => {
	void loadGalleryIndex((data) => {
		applyIndex(data);
	}).catch(() => {
		// 静态相册仍有本地照片兜底，动态增量加载失败不打断页面
	});
});
</script>

{#each photos as photo (photo.path)}
	<PhotoCard
		src={photo.url}
		thumbSrc={photo.thumbUrl}
		albumId={albumId}
		alt={photo.path}
	/>
{/each}

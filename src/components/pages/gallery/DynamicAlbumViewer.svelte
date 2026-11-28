<script lang="ts">
import I18nKey from "@i18n/i18nKey";
import { i18n } from "@i18n/translation";
import { onMount } from "svelte";
import Icon from "@/components/common/Icon.svelte";
import { url } from "@/utils/url-utils";
import PhotoCard from "./PhotoCard.svelte";
import type { GalleryIndexDto } from "./types";

type Photo = { path: string; url: string };

interface Album {
	id: string;
	name: string;
	description?: string;
	date?: string;
	location?: string;
	tags?: string[];
	cover?: string;
	photos: Photo[];
}

let album = $state<Album | null>(null);
let error = $state(false);

onMount(async () => {
	const segments = window.location.pathname.split("/").filter(Boolean);
	const id =
		segments.length >= 2
			? decodeURIComponent(segments[segments.length - 1])
			: "";
	if (!id || id === "dynamic-album") {
		window.location.replace(url("/gallery/"));
		return;
	}
	try {
		const res = await fetch("/api/gallery/index");
		const data = (await res.json()) as GalleryIndexDto;
		if (!res.ok || !data?.albums) throw new Error("bad response");
		const cdnBase: string = data.cdnBase || "";
		const found = data.albums.find((a) => a.id === id);
		if (!found) {
			error = true;
			return;
		}
		album = {
			id: found.id,
			name: found.name,
			description: found.description,
			date: found.date,
			location: found.location,
			tags: found.tags,
			cover: found.cover,
			photos: (found.photos || []).map((p) => ({
				path: p.path,
				url: `${cdnBase}${p.path}`,
			})),
		};
		syncPageMeta(found.name);
	} catch {
		error = true;
	}
});

function syncPageMeta(name: string): void {
	const sep = " - ";
	const idx = document.title.lastIndexOf(sep);
	document.title = idx >= 0 ? `${name}${document.title.slice(idx)}` : name;

	const crumb = document.querySelector<HTMLElement>(
		"[data-breadcrumb-current-label]",
	);
	if (crumb) crumb.textContent = name;

	const h1 = document.querySelector<HTMLElement>("h1.sr-only");
	if (h1) h1.textContent = name;
}

const coverUrl = $derived(
	album
		? album.cover
			? album.photos.find((p) => p.path === album.cover)?.url ||
				album.photos[0]?.url ||
				""
			: album.photos[0]?.url || ""
		: "",
);
</script>

<div class="dynamic-viewer gallery-detail-showcase">
	{#if error}
		<div class="gallery-board gallery-panel">
			<div class="gallery-empty-box">
				<p class="gallery-empty-kaomoji" aria-hidden="true">(´；ω；｀)</p>
				<p class="gallery-empty-title">{i18n(I18nKey.galleryAlbumNotFound)}</p>
				<a class="album-hero__back album-hero__back--plain mt-3" href={url("/gallery/")}>
					{i18n(I18nKey.galleryAdminBackToGallery)}
				</a>
			</div>
		</div>
	{:else if !album}
		<div class="gallery-board gallery-panel">
			<div class="admin-loading">
				<Icon name="svg-spinners:ring-resize" size="sm" />
				<span>{i18n(I18nKey.galleryAdminLoading)}</span>
			</div>
		</div>
	{:else}
		<header class="album-hero gallery-panel">
			{#if coverUrl}
				<div class="album-hero__cover-stage">
					<img src={coverUrl} alt={album.name} class="album-hero__cover-img" />
					<div class="album-hero__scrim" aria-hidden="true"></div>
					<a href={url("/gallery/")} class="album-hero__back">
						<Icon name="material-symbols:arrow-back" class="text-base" />
						<span>{i18n(I18nKey.galleryBackToAlbums)}</span>
					</a>
					<div class="album-hero__content">
						<span class="album-hero__kicker">CLOUD ALBUM // 云端留影 ✿</span>
						<h1 class="album-hero__title">{album.name}</h1>
						{#if album.description}
							<p class="album-hero__desc">{album.description}</p>
						{/if}
						<div class="album-hero__meta">
							{#if album.date}
								<span class="album-hero__chip">
									<Icon name="material-symbols:calendar-today" class="text-sm" />
									<span>{album.date}</span>
								</span>
							{/if}
							{#if album.location}
								<span class="album-hero__chip">
									<Icon name="material-symbols:location-on" class="text-sm" />
									<span>{album.location}</span>
								</span>
							{/if}
							<span class="album-hero__chip album-hero__chip--accent">
								<Icon name="material-symbols:photo-library" class="text-sm" />
								<span>{album.photos.length} {i18n(I18nKey.galleryPhotos)}</span>
							</span>
						</div>
						{#if album.tags && album.tags.length > 0}
							<div class="album-hero__tags">
								{#each album.tags as tag (tag)}
									<span class="album-hero__tag">#{tag}</span>
								{/each}
							</div>
						{/if}
					</div>
				</div>
			{:else}
				<div class="album-hero__plain">
					<a href={url("/gallery/")} class="album-hero__back album-hero__back--plain">
						<Icon name="material-symbols:arrow-back" class="text-base" />
						<span>{i18n(I18nKey.galleryBackToAlbums)}</span>
					</a>
					<h1 class="album-hero__plain-title">{album.name}</h1>
				</div>
			{/if}
		</header>

		<div class="gallery-board gallery-panel">
			{#if album.photos.length > 0}
				<div class="gallery-masonry" style="column-count: 2; column-gap: 0.75rem;">
					{#each album.photos as photo (photo.path)}
						<PhotoCard src={photo.url} albumId={album.id} alt={photo.path} />
					{/each}
				</div>
			{:else}
				<div class="gallery-empty-box">
					<p class="gallery-empty-kaomoji" aria-hidden="true">(｡•́︿•̀｡)</p>
					<p class="gallery-empty-title">{i18n(I18nKey.galleryNoAlbums)}</p>
				</div>
			{/if}
		</div>
	{/if}
</div>

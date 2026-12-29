<script lang="ts">
import type { Fancybox as FancyboxApi } from "@fancyapps/ui";
import I18nKey from "@i18n/i18nKey";
import { i18n } from "@i18n/translation";
import dayjs from "dayjs";
import { onMount } from "svelte";
import Icon from "@/components/common/Icon.svelte";
import { dynamicConfig } from "@/config";
import {
	type DynamicFeedItem as FeedItem,
	loadDynamicFeed,
} from "@/utils/dynamic-feed-client";
import { url } from "@/utils/url-utils";

interface Props {
	initialItems?: FeedItem[] | null;
}

const { initialItems = null }: Props = $props();

let items = $state<FeedItem[]>(initialItems ? [...initialItems] : []);
let loading = $state(!initialItems);
let error = $state(false);
let year = $state("all");
let visibleCount = $state(dynamicConfig.itemsPerPage);
let Fancybox: typeof FancyboxApi | undefined;

const years = $derived(
	[...new Set(items.map((i) => dayjs(i.published).year()))].sort(
		(a, b) => b - a,
	),
);

const filtered = $derived(
	year === "all"
		? items
		: items.filter((i) => dayjs(i.published).year() === Number(year)),
);

const visibleItems = $derived(filtered.slice(0, visibleCount));

const hasMore = $derived(visibleCount < filtered.length);

function formatDate(timestamp: number): string {
	return dayjs(timestamp).format("YYYY-MM-DD");
}

function formatClock(timestamp: number): string {
	return dayjs(timestamp).format("HH:mm");
}

function selectYear(nextYear: string) {
	year = nextYear;
	visibleCount = dynamicConfig.itemsPerPage;
}

async function load(force = false) {
	if (items.length === 0) {
		loading = true;
	}
	error = false;
	try {
		await loadDynamicFeed(
			dynamicConfig.apiUrl,
			(data, fromCache) => {
				if (!fromCache || data.length > 0 || items.length === 0) {
					items = data;
					visibleCount = dynamicConfig.itemsPerPage;
				}
				loading = false;
			},
			{ force },
		);
	} catch {
		if (items.length === 0) {
			error = true;
		}
	} finally {
		loading = false;
	}
}

function loadMore() {
	visibleCount += dynamicConfig.itemsPerPage;
}

async function openLightbox(item: FeedItem, startIndex: number) {
	if (!Fancybox) {
		const mod = await import("@fancyapps/ui");
		Fancybox = mod.Fancybox;
	}
	Fancybox.show(
		item.images.map((img) => ({
			src: img.src,
			type: "image",
			caption: img.alt,
		})),
		{ startIndex },
	);
}

onMount(() => {
	void load();
});
</script>

<div class="dynamic-page">
	<div class="dynamic-toolbar" role="region" aria-label="动态年份筛选">
		<div class="dynamic-year-pills" role="tablist" aria-label={i18n(I18nKey.dynamicAllYears)}>
			<button
				type="button"
				role="tab"
				aria-selected={year === "all"}
				class="dynamic-year-pill"
				class:is-active={year === "all"}
				onclick={() => selectYear("all")}
			>
				<span aria-hidden="true">✿</span>
				<span>{i18n(I18nKey.dynamicAllYears)}</span>
			</button>
			{#each years as y (y)}
				<button
					type="button"
					role="tab"
					aria-selected={year === String(y)}
					class="dynamic-year-pill"
					class:is-active={year === String(y)}
					onclick={() => selectYear(String(y))}
				>
					<span>{y} 年</span>
				</button>
			{/each}
		</div>

		{#if !loading && !error}
			<div class="dynamic-count-pill">
				<span class="dynamic-count-pill__num">{filtered.length}</span>
				<span>条碎碎念</span>
			</div>
		{/if}
	</div>

	{#if loading}
		<div class="dynamic-state-card dynamic-state-card--loading" role="status">
			<span class="dynamic-state-card__icon">
				<Icon name="svg-spinners:ring-resize" size="md" />
			</span>
			<div class="dynamic-state-card__text">
				<p class="dynamic-state-card__title">{i18n(I18nKey.dynamicLoading)}</p>
				<p class="dynamic-state-card__sub">正在翻开碎碎念手帐，请稍等一下喵～</p>
			</div>
		</div>
	{:else if error}
		<div class="dynamic-state-card dynamic-state-card--error">
			<span class="dynamic-state-card__icon">
				<Icon name="material-symbols:error-rounded" size="lg" />
			</span>
			<p class="dynamic-state-card__title">{i18n(I18nKey.dynamicLoadError)}</p>
			<p class="dynamic-state-card__sub">手帐暂时没连上，点下面重新试一次吧～</p>
			<button type="button" class="dynamic-btn dynamic-btn--primary" onclick={() => load(true)}>
				<Icon name="material-symbols:refresh-rounded" size="sm" />
				<span>{i18n(I18nKey.dynamicAdminRefresh)}</span>
			</button>
		</div>
	{:else if visibleItems.length === 0}
		<div class="dynamic-state-card">
			<span class="dynamic-state-card__icon">
				<Icon name="material-symbols:dynamic-feed-rounded" size="lg" />
			</span>
			<p class="dynamic-state-card__title">{i18n(I18nKey.dynamicEmpty)}</p>
			<p class="dynamic-state-card__sub">这一页还是空白的，等待主人写下第一条心情喵～</p>
		</div>
	{:else}
		<div class="dynamic-feed">
			{#each visibleItems as item, index (item.id)}
				<article
					class="dynamic-entry"
					class:is-pinned={item.pinned}
					style={`--entry-i: ${Math.min(index, 8)};`}
				>
					<header class="dynamic-entry__header">
						<a
							href={url(dynamicConfig.profileUrl)}
							class="dynamic-avatar"
							aria-label={dynamicConfig.name}
						>
							<img
								src={dynamicConfig.avatar}
								alt={dynamicConfig.name}
								width="48"
								height="48"
							/>
							<span class="dynamic-avatar__badge" aria-hidden="true">✿</span>
						</a>

						<div class="dynamic-entry__meta">
							<div class="dynamic-entry__name-row">
								<a href={url(dynamicConfig.profileUrl)} class="dynamic-entry__name">
									{dynamicConfig.name}
								</a>
								<span class="dynamic-entry__role">手帐主人</span>
							</div>
							<time
								class="dynamic-entry__time"
								datetime={new Date(item.published).toISOString()}
							>
								<span class="dynamic-entry__date">{formatDate(item.published)}</span>
								<span class="dynamic-entry__time-sep" aria-hidden="true">·</span>
								<span>{formatClock(item.published)}</span>
							</time>
						</div>

						{#if item.pinned}
							<span class="dynamic-entry__pin">
								<Icon name="material-symbols:pinboard" size="xs" />
								<span>{i18n(I18nKey.dynamicPinned)}</span>
							</span>
						{/if}
					</header>

					<div class="dynamic-entry__body dynamic-md">{@html item.html}</div>

					{#if item.images.length > 0}
						<div class="dynamic-gallery" data-count={Math.min(item.images.length, 6)}>
							{#each item.images.slice(0, 6) as img, idx (img.src)}
								<button
									type="button"
									class="dynamic-gallery__item"
									aria-label={img.alt || `动态配图 ${idx + 1}`}
									onclick={() => openLightbox(item, idx)}
								>
									<img
										src={img.src}
										alt={img.alt || `动态配图 ${idx + 1}`}
										loading={index < 2 ? "eager" : "lazy"}
										fetchpriority={index === 0 && idx === 0 ? "high" : undefined}
										decoding="async"
									/>
									<span class="dynamic-gallery__zoom" aria-hidden="true">
										<Icon name="material-symbols:zoom-in-rounded" size="xs" />
									</span>
									{#if item.images.length > 6 && idx === 5}
										<span class="dynamic-gallery__more">+{item.images.length - 6}</span>
									{/if}
								</button>
							{/each}
						</div>
					{/if}

					{#if item.location}
						<footer class="dynamic-entry__footer">
							<span class="dynamic-location-pill">
								<Icon name="material-symbols:location-on-rounded" size="xs" />
								<span>{item.location}</span>
							</span>
						</footer>
					{/if}
				</article>
			{/each}
		</div>

		{#if hasMore}
			<div class="dynamic-page__more">
				<button type="button" class="dynamic-btn dynamic-btn--primary" onclick={loadMore}>
					<span aria-hidden="true">✿</span>
					<span>{i18n(I18nKey.dynamicLoadMore)}</span>
				</button>
			</div>
		{:else if items.length > 0}
			<div class="dynamic-page__end">
				<span class="dynamic-end-pill">
					✿ {i18n(I18nKey.dynamicNoMore)} · 期待下一次碎碎念 ✿
				</span>
			</div>
		{/if}
	{/if}
</div>

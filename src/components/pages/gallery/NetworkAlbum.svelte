<script lang="ts">
import I18nKey from "@i18n/i18nKey";
import { i18n } from "@i18n/translation";
import { onDestroy } from "svelte";
import Icon from "@/components/common/Icon.svelte";
import { galleryConfig } from "@/config/galleryConfig";

const NETWORK_FETCH_TIMEOUT_MS = 8_000;

const categories = [
	{ value: "pc", label: "PC 横屏" },
	{ value: "moe", label: "萌系 Moe" },
	{ value: "ai", label: "AI 绘卷" },
	{ value: "fj", label: "二次元风景" },
	{ value: "ys", label: "原神 YS" },
	{ value: "mp", label: "竖屏 MP" },
	{ value: "moemp", label: "萌系竖屏" },
	{ value: "aimp", label: "AI 竖屏" },
	{ value: "fjmp", label: "风景竖屏" },
	{ value: "ysmp", label: "原神竖屏" },
	{ value: "bd", label: "邦邦 BD" },
	{ value: "lai", label: "LAI" },
	{ value: "tx", label: "头像 TX" },
	{ value: "xhl", label: "XHL" },
];

const networkAlbumConfig = galleryConfig.networkAlbum ?? {
	maxQuantity: 10,
	defaultQuantity: 6,
};
const maxQuantity = networkAlbumConfig.maxQuantity ?? 10;
const defaultQuantity = networkAlbumConfig.defaultQuantity ?? 6;

let selectedCategory = $state("pc");
let quantity = $state(defaultQuantity);
let images: Array<{ id: string; link: string }> = $state([]);
let fetching = $state(false);
let error = $state(false);
let cooldown = $state(0);
let cooldownTimer: ReturnType<typeof setInterval> | undefined;

function stepQuantity(delta: number) {
	quantity = Math.min(maxQuantity, Math.max(1, quantity + delta));
}

async function fetchImages() {
	fetching = true;
	error = false;
	const limitedQuantity = Math.min(Math.max(quantity, 1), maxQuantity);
	const controller = new AbortController();
	const timer = setTimeout(() => controller.abort(), NETWORK_FETCH_TIMEOUT_MS);
	let succeeded = false;
	try {
		const url = `https://t.alcy.cc/json?${selectedCategory}${limitedQuantity > 1 ? `=${limitedQuantity}` : ""}`;
		const response = await fetch(url, { signal: controller.signal });
		if (!response.ok) throw new Error("Fetch failed");
		const data = await response.json();
		if (data.code === 200) {
			if (Array.isArray(data.data)) {
				images = data.data;
			} else if (data.data) {
				images = [data.data];
			} else {
				images = [];
			}
			succeeded = true;
		} else {
			throw new Error("API error");
		}
	} catch {
		error = true;
	} finally {
		clearTimeout(timer);
		fetching = false;
		if (succeeded) {
			startCooldown();
		}
	}
}

onDestroy(() => {
	if (cooldownTimer) {
		clearInterval(cooldownTimer);
		cooldownTimer = undefined;
	}
});

function startCooldown() {
	cooldown = 5;
	if (cooldownTimer) clearInterval(cooldownTimer);
	cooldownTimer = setInterval(() => {
		cooldown -= 1;
		if (cooldown <= 0) {
			cooldown = 0;
			if (cooldownTimer) clearInterval(cooldownTimer);
			cooldownTimer = undefined;
		}
	}, 1000);
}
</script>

<div class="network-album">
	<!-- 二次元壁纸扭蛋控制台 -->
	<div class="net-gacha-panel">
		<div class="net-gacha-head">
			<span class="net-gacha-kicker">✦ GACHA GALLERY // 随机壁纸机</span>
			<div class="net-gacha-actions">
				<div class="net-stepper" role="group" aria-label={i18n(I18nKey.galleryQuantity)}>
					<button
						type="button"
						class="net-stepper__btn"
						aria-label="减少张数"
						disabled={quantity <= 1}
						onclick={() => stepQuantity(-1)}
					>
						−
					</button>
					<span class="net-stepper__val">{quantity} 张</span>
					<button
						type="button"
						class="net-stepper__btn"
						aria-label="增加张数"
						disabled={quantity >= maxQuantity}
						onclick={() => stepQuantity(1)}
					>
						+
					</button>
				</div>

				<button
					type="button"
					class="net-fetch-btn"
					class:is-loading={fetching}
					class:is-cooldown={cooldown > 0}
					onclick={fetchImages}
					disabled={fetching || cooldown > 0}
				>
					{#if fetching}
						<Icon name="svg-spinners:ring-resize" />
						<span>{i18n(I18nKey.galleryFetching)}</span>
					{:else if cooldown > 0}
						<span class="net-cooldown-num">{cooldown}s</span>
						<span>冷却中</span>
					{:else}
						<span aria-hidden="true">✦</span>
						<span>{i18n(I18nKey.galleryRandomFetch)}</span>
					{/if}
				</button>
			</div>
		</div>

		<!-- 分类标签直选胶囊（替代原生系统灰框下拉） -->
		<div class="net-cat-strip" role="radiogroup" aria-label={i18n(I18nKey.galleryCategory)}>
			{#each categories as cat (cat.value)}
				<button
					type="button"
					role="radio"
					aria-checked={selectedCategory === cat.value}
					class="net-cat-chip"
					class:is-active={selectedCategory === cat.value}
					onclick={() => (selectedCategory = cat.value)}
				>
					{cat.label}
				</button>
			{/each}
		</div>
	</div>

	{#if error}
		<div class="net-error">
			<Icon name="material-symbols:info-outline-rounded" />
			<span>{i18n(I18nKey.galleryFetchError)}</span>
		</div>
	{/if}

	{#if images.length > 0}
		<div class="net-image-grid">
			{#each images as img, idx (img.id)}
				<a
					href={img.link}
					data-fancybox="network-gallery"
					data-src={img.link}
					data-type="image"
					class="image-item net-card"
				>
					<div class="net-card__frame">
						<img src={img.link} alt={`壁纸抽卡 #${idx + 1}`} loading="eager" decoding="async" />
						<span class="net-card__num" aria-hidden="true">#{String(idx + 1).padStart(2, "0")}</span>
						<div class="net-card__overlay">
							<span class="net-card__zoom">✦ 放大预览</span>
						</div>
					</div>
				</a>
			{/each}
		</div>
	{:else if !fetching}
		<div class="gallery-empty-box">
			<p class="gallery-empty-kaomoji" aria-hidden="true">(ﾉ◕ヮ◕)ﾉ*:･ﾟ✧</p>
			<p class="gallery-empty-title">{i18n(I18nKey.galleryNoImages)}</p>
			<p class="gallery-empty-sub">挑一个喜欢的分类，点上方「{i18n(I18nKey.galleryRandomFetch)}」试试手气吧</p>
		</div>
	{/if}
</div>

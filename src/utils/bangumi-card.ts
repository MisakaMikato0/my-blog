/**
 * 追番 / 书籍卡片的唯一渲染真相。
 *
 * 服务端（`BangumiGrid.astro` 首屏）与客户端（刷新后重建网格）共用这一个函数，
 * 卡片 HTML 不再被抄成两份 —— 改样式只需要改这里。
 *
 * 本模块刻意保持纯净：不 import `siteConfig`、不 import i18n，所有文案由调用方注入，
 * 因此构建期（Node）、浏览器运行期与 vitest 里行为完全一致，也不会把配置拖进客户端包。
 */

import type { UserSubjectCollection } from "@/types/bangumi";
import { toBangumiCoverProxyUrl } from "@/utils/bangumi-image";

/** bgm 收藏状态：1=想看 2=看过 3=在看 4=搁置 5=抛弃 */
const STATUS_MAP: Record<number, string> = {
	1: "wish",
	2: "collect",
	3: "doing",
	4: "on_hold",
	5: "dropped",
};

/** 默认排序权重：在看 → 看过 → 想看 → 搁置 → 抛弃 */
const STATUS_ORDER: Record<string, number> = {
	doing: 0,
	collect: 1,
	wish: 2,
	on_hold: 3,
	dropped: 4,
};

/** 状态键 → 徽章底色（保留基础类名兼容契约，视觉表现由 bangumi.css 细化） */
const STATUS_COLORS: Record<string, string> = {
	wish: "bg-blue-500",
	collect: "bg-green-500",
	doing: "bg-yellow-500",
	on_hold: "bg-orange-500",
	dropped: "bg-red-500",
};

/** 未知收藏类型的兜底状态键 */
export const BANGUMI_UNKNOWN_STATUS = "unknown";

/** 未知状态排到最后 */
const UNKNOWN_STATUS_ORDER = 5;

const UNKNOWN_STATUS_COLOR = "bg-gray-500";

/** 筛选按钮顺序（不含 all），与 STATUS_ORDER 一致 */
export const BANGUMI_STATUS_KEYS = [
	"doing",
	"collect",
	"wish",
	"on_hold",
	"dropped",
] as const;

const SUBJECT_BASE_URL = "https://bgm.tv/subject/";

/** 卡片里出现的全部文案，由调用方注入（服务端走 i18n，客户端走页面 JSON 配置） */
export interface BangumiCardTexts {
	/** 状态键 → 左上角徽章文案 */
	readonly status: Readonly<Record<string, string>>;
}

/** 收藏类型 → 状态键 */
export function getCollectionStatusKey(type: number): string {
	return STATUS_MAP[type] ?? BANGUMI_UNKNOWN_STATUS;
}

/** 状态键 → 排序权重 */
export function getStatusOrder(statusKey: string): number {
	return STATUS_ORDER[statusKey] ?? UNKNOWN_STATUS_ORDER;
}

/** 状态键 → 徽章底色 */
export function getStatusColorClass(statusKey: string): string {
	return STATUS_COLORS[statusKey] ?? UNKNOWN_STATUS_COLOR;
}

/** 转义后插入 HTML：文本节点与属性值都走这里 */
export function escapeHtml(value: string): string {
	return value
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;")
		.replace(/'/g, "&#39;");
}

/** 展示用标签：优先收藏自带标签，回落条目标签，最多 3 个 */
export function getDisplayTags(item: UserSubjectCollection): string[] {
	const tags = item.tags?.length
		? item.tags
		: (item.subject.tags || []).map((tag) => tag.name);
	return tags.slice(0, 3);
}

/** 按默认顺序排序，不改动入参 */
export function sortCollections(
	items: readonly UserSubjectCollection[],
): UserSubjectCollection[] {
	return [...items].sort(
		(a, b) =>
			getStatusOrder(getCollectionStatusKey(a.type)) -
			getStatusOrder(getCollectionStatusKey(b.type)),
	);
}

/** 统计各状态条目数，键为状态键 */
export function countCollectionsByStatus(
	items: readonly UserSubjectCollection[],
): Record<string, number> {
	const counts: Record<string, number> = {};
	for (const item of items) {
		const statusKey = getCollectionStatusKey(item.type);
		counts[statusKey] = (counts[statusKey] ?? 0) + 1;
	}
	return counts;
}

/** 将放送/出版日期转为番组季度标签（如 2026 · 秋番）或年份 */
export function formatSeasonLabel(
	dateStr?: string | null,
	subjectType?: number,
): string {
	if (!dateStr || dateStr.length < 4) return "";
	const year = dateStr.substring(0, 4);
	if (subjectType !== 2 || dateStr.length < 7) {
		return year;
	}
	const month = Number.parseInt(dateStr.substring(5, 7), 10);
	if (!Number.isFinite(month) || month < 1 || month > 12) {
		return year;
	}
	const season =
		month <= 3 ? "冬番" : month <= 6 ? "春番" : month <= 9 ? "夏番" : "秋番";
	return `${year} · ${season}`;
}

/** 话数 / 卷数进度文案 */
export function formatProgressBadge(item: UserSubjectCollection): string {
	const { subject, ep_status: epStatus, vol_status: volStatus } = item;
	if (subject.type === 1) {
		if (volStatus > 0 && subject.volumes > 0) {
			return `${volStatus}/${subject.volumes}卷`;
		}
		if (volStatus > 0) return `读至${volStatus}卷`;
		if (subject.volumes > 0) return `全${subject.volumes}卷`;
		return "";
	}
	if (epStatus > 0 && subject.eps > 0) {
		return `EP ${epStatus}/${subject.eps}`;
	}
	if (epStatus > 0) return `EP ${epStatus}`;
	if (subject.eps > 0) return `全${subject.eps}话`;
	return "";
}

/** 供客户端即时检索的索引串（中文名 + 原名 + 标签 + 评价 + 年份） */
export function buildBangumiSearchText(item: UserSubjectCollection): string {
	const { subject } = item;
	const parts = [
		subject.name_cn,
		subject.name,
		item.comment ?? "",
		subject.date ? subject.date.substring(0, 4) : "",
		...getDisplayTags(item),
	];
	return parts.filter(Boolean).join(" ").toLowerCase();
}

/** 挑选票根主推番组：优先「在看」，其次高分「看过」，最后高分「想看」 */
export function pickSpotlightItem(
	items: readonly UserSubjectCollection[],
): UserSubjectCollection | null {
	if (items.length === 0) return null;
	const doing = items.filter((item) => item.type === 3);
	if (doing.length > 0) {
		return [...doing].sort((a, b) => b.subject.score - a.subject.score)[0];
	}
	const watched = items.filter((item) => item.type === 2);
	if (watched.length > 0) {
		return [...watched].sort((a, b) => b.subject.score - a.subject.score)[0];
	}
	return [...items].sort((a, b) => b.subject.score - a.subject.score)[0];
}

/** 渲染票根区「当前焦点番组」迷你横卡（SSR 与刷新后客户端共用） */
export function renderBangumiSpotlight(
	item: UserSubjectCollection,
	texts: BangumiCardTexts,
): string {
	const { subject } = item;
	const statusKey = getCollectionStatusKey(item.type);
	const title = subject.name_cn || subject.name;
	const jpName =
		subject.name && subject.name !== title ? escapeHtml(subject.name) : "";
	const season = formatSeasonLabel(subject.date, subject.type);
	const progress = formatProgressBadge(item);
	const summaryRaw = (item.comment || subject.short_summary || "")
		.replace(/\s+/g, " ")
		.trim();

	const posterSrc = subject.images?.medium
		? toBangumiCoverProxyUrl(subject.images.medium)
		: "";
	const poster = posterSrc
		? `<img src="${escapeHtml(posterSrc)}" alt="${escapeHtml(title)}" class="bangumi-spotlight__img" loading="eager" decoding="async" />`
		: `<div class="bangumi-spotlight__placeholder">${subject.type === 1 ? "📖" : "🎬"}</div>`;

	const metaChips = [
		season
			? `<span class="bangumi-spotlight__meta-chip">${escapeHtml(season)}</span>`
			: "",
		progress
			? `<span class="bangumi-spotlight__meta-chip">${escapeHtml(progress)}</span>`
			: "",
		subject.score > 0
			? `<span class="bangumi-spotlight__meta-chip bangumi-spotlight__meta-chip--score">★ ${subject.score}</span>`
			: "",
	]
		.filter(Boolean)
		.join("");

	const badgeLabel =
		statusKey === "doing"
			? `ON AIR · ${texts.status[statusKey] ?? "在看"}`
			: `PICK UP · ${texts.status[statusKey] ?? ""}`;

	return [
		`<a href="${SUBJECT_BASE_URL}${subject.id}" target="_blank" rel="noopener noreferrer nofollow" class="bangumi-spotlight__card group">`,
		`<div class="bangumi-spotlight__cover">${poster}</div>`,
		'<div class="bangumi-spotlight__info">',
		'<div class="bangumi-spotlight__topline">',
		`<span class="bangumi-spotlight__kicker bangumi-spotlight__kicker--${statusKey}">${escapeHtml(badgeLabel)}</span>`,
		metaChips ? `<div class="bangumi-spotlight__meta">${metaChips}</div>` : "",
		"</div>",
		`<div class="bangumi-spotlight__title">${escapeHtml(title)}</div>`,
		jpName
			? `<div class="bangumi-spotlight__jp" lang="ja">${jpName}</div>`
			: "",
		summaryRaw
			? `<p class="bangumi-spotlight__summary">${escapeHtml(summaryRaw)}</p>`
			: "",
		"</div>",
		'<span class="bangumi-spotlight__arrow" aria-hidden="true">↗</span>',
		"</a>",
	].join("");
}

/**
 * 渲染单张卡片。
 *
 * 所有动态值都已转义，返回值可直接交给 `set:html` / `innerHTML`。
 */
export function renderBangumiCard(
	item: UserSubjectCollection,
	texts: BangumiCardTexts,
): string {
	const subject = item.subject;
	const statusKey = getCollectionStatusKey(item.type);
	const title = subject.name_cn || subject.name;
	const hasDistinctJp = Boolean(subject.name && subject.name !== title);
	const tags = getDisplayTags(item);
	const seasonLabel = formatSeasonLabel(subject.date, subject.type);
	const progressLabel = formatProgressBadge(item);

	const mediumSrc = subject.images?.medium
		? toBangumiCoverProxyUrl(subject.images.medium)
		: "";
	const largeSrc = subject.images?.large?.startsWith("http")
		? toBangumiCoverProxyUrl(subject.images.large)
		: "";
	const srcsetAttr =
		mediumSrc && largeSrc
			? ` srcset="${escapeHtml(mediumSrc)} 1x, ${escapeHtml(largeSrc)} 2x"`
			: "";

	const cover = mediumSrc
		? `<img src="${escapeHtml(mediumSrc)}"${srcsetAttr} alt="${escapeHtml(title)}" class="bangumi-card__img" loading="lazy" decoding="async" />`
		: `<div class="bangumi-card__placeholder"><span class="bangumi-card__placeholder-emoji">${subject.type === 1 ? "📖" : "🎬"}</span></div>`;

	const score =
		subject.score > 0
			? `<div class="bangumi-card__score"><span class="bangumi-card__star">⭐</span><span>${subject.score}</span></div>`
			: "";

	const statusBadge = `<div class="bangumi-card__status bangumi-card__status--${statusKey} ${getStatusColorClass(statusKey)}">${escapeHtml(texts.status[statusKey] ?? "")}</div>`;

	const posterFootItems = [
		seasonLabel
			? `<span class="bangumi-card__season">${escapeHtml(seasonLabel)}</span>`
			: "",
		progressLabel
			? `<span class="bangumi-card__eps">${escapeHtml(progressLabel)}</span>`
			: "",
	]
		.filter(Boolean)
		.join("");

	const posterFoot = posterFootItems
		? `<div class="bangumi-card__poster-foot">${posterFootItems}</div>`
		: "";

	const progressRatio =
		item.ep_status > 0 && subject.eps > 0
			? Math.min(100, Math.round((item.ep_status / subject.eps) * 100))
			: 0;
	const progressBar =
		progressRatio > 0
			? `<div class="bangumi-card__progress" aria-hidden="true"><span style="width:${progressRatio}%"></span></div>`
			: "";

	const rawSummary = (item.comment || subject.short_summary || "")
		.replace(/\s+/g, " ")
		.trim();
	const hoverCurtain =
		rawSummary || subject.rank > 0
			? [
					'<div class="bangumi-card__curtain" aria-hidden="true">',
					subject.rank > 0
						? `<span class="bangumi-card__rank">BGM #${subject.rank}</span>`
						: "",
					rawSummary
						? `<p class="bangumi-card__synopsis">${escapeHtml(rawSummary)}</p>`
						: "",
					`<span class="bangumi-card__cta">${subject.type === 1 ? "条目详情 ↗" : "番组详情 ↗"}</span>`,
					"</div>",
				]
					.filter(Boolean)
					.join("")
			: "";

	const jpSubtitle = hasDistinctJp
		? `<p class="bangumi-card__jp" lang="ja" title="${escapeHtml(subject.name)}">${escapeHtml(subject.name)}</p>`
		: "";

	const comment = item.comment
		? `<p class="bangumi-card__comment" title="${escapeHtml(item.comment)}">${escapeHtml(item.comment)}</p>`
		: "";

	const tagList =
		tags.length > 0
			? `<div class="bangumi-card__tags">${tags
					.map(
						(tag) =>
							`<span class="bangumi-card__tag">${escapeHtml(tag)}</span>`,
					)
					.join("")}</div>`
			: "";

	return [
		`<a href="${SUBJECT_BASE_URL}${subject.id}" target="_blank" rel="noopener noreferrer nofollow" class="bangumi-card group" data-status="${statusKey}">`,
		'<div class="bangumi-card__poster">',
		cover,
		statusBadge,
		score,
		'<div class="bangumi-card__scrim" aria-hidden="true"></div>',
		posterFoot,
		progressBar,
		hoverCurtain,
		"</div>",
		'<div class="bangumi-card__body">',
		`<h3 class="bangumi-card__title" title="${escapeHtml(title)}">${escapeHtml(title)}</h3>`,
		jpSubtitle,
		comment,
		tagList,
		"</div>",
		"</a>",
	].join("");
}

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

/** 状态键 → 徽章底色 */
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
	const tags = getDisplayTags(item);

	const cover = subject.images?.medium
		? `<img src="${escapeHtml(subject.images.medium)}" alt="${escapeHtml(title)}" class="w-full h-full object-cover pointer-events-none transition-transform duration-500 group-hover:scale-105" loading="lazy" decoding="async" />`
		: `<div class="w-full h-full bg-neutral-200 dark:bg-neutral-700 flex items-center justify-center"><div class="text-neutral-400 dark:text-neutral-500 text-4xl">${subject.type === 1 ? "📖" : "🎬"}</div></div>`;

	const score =
		subject.score > 0
			? `<div class="absolute top-2 right-2 px-2 py-1 rounded-full text-xs text-white font-medium bg-black/50 backdrop-blur-sm flex items-center gap-1"><span class="text-yellow-400">⭐</span>${subject.score}</div>`
			: "";

	const year = subject.date
		? `<p class="text-xs text-white/60 mt-1">${escapeHtml(subject.date.substring(0, 4))}</p>`
		: "";

	const comment = item.comment
		? `<p class="text-xs text-white/75 line-clamp-1 mt-1 leading-relaxed" title="${escapeHtml(item.comment)}">${escapeHtml(item.comment)}</p>`
		: "";

	const tagList =
		tags.length > 0
			? `<div class="flex flex-wrap gap-1 mt-1.5">${tags
					.map(
						(tag) =>
							`<span class="text-[0.6rem] px-1.5 py-0.5 rounded bg-white/20 text-white/90 backdrop-blur-sm">${escapeHtml(tag)}</span>`,
					)
					.join("")}</div>`
			: "";

	const statusBadge = `<div class="absolute top-2 left-2 px-2 py-1 rounded-full text-xs text-white font-medium ${getStatusColorClass(statusKey)}">${escapeHtml(texts.status[statusKey] ?? "")}</div>`;

	return [
		`<a href="${SUBJECT_BASE_URL}${subject.id}" target="_blank" rel="noopener noreferrer nofollow" class="group relative overflow-hidden rounded-xl border border-(--line-divider) bg-(--card-bg) block transition-all duration-300 hover:shadow-lg hover:border-(--primary)/30 hover:-translate-y-1">`,
		'<div class="aspect-[2/3] relative overflow-hidden">',
		cover,
		statusBadge,
		score,
		'<div class="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent"></div>',
		'<div class="absolute bottom-0 left-0 right-0 p-3">',
		`<h3 class="font-bold text-sm text-white line-clamp-2 drop-shadow-lg">${escapeHtml(title)}</h3>`,
		year,
		comment,
		tagList,
		"</div>",
		"</div>",
		"</a>",
	].join("");
}

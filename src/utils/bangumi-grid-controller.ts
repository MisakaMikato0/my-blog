/**
 * 追番 / 书籍网格的客户端行为：筛选、检索、排序、分页、刷新后重建。
 *
 * 这里取代了原先写在 `BangumiGrid.astro` 里的 `is:inline` IIFE。换成 module script +
 * `definePageIsland` 之后有两个实质变化：
 *
 * 1. 导航代际由 swup 生命周期统一管理。原先的 `window.__bangumiGrid_x` 守卫让内联脚本
 *    在第二次进入本页时直接 return，网格再也初始化不了；现在每次 `astro:page-load`
 *    都会重新挂载到新容器上。
 * 2. 卡片 HTML 来自 `@/utils/bangumi-card`，与服务端首屏渲染共用同一份真相。
 *
 * 状态（筛选、检索词、排序、页码）只存在实例里，`unmount` 时随 AbortController 一起丢弃。
 */

import type { UserSubjectCollection } from "@/types/bangumi";
import {
	BANGUMI_STATUS_KEYS,
	buildBangumiSearchText,
	countCollectionsByStatus,
	escapeHtml,
	getCollectionStatusKey,
	pickSpotlightItem,
	renderBangumiCard,
	renderBangumiSpotlight,
	sortCollections,
} from "@/utils/bangumi-card";
import { definePageIsland } from "@/utils/swup-lifecycle";

/** 孤岛名：整个站点只登记一次，mount 时扫描当前文档里的所有网格 */
const ISLAND_NAME = "bangumi-grid";

const CONFIG_SELECTOR = "[data-bangumi-grid-config]";
const SECTION_SELECTOR = ".bangumi-section";
const GRID_SELECTOR = "[data-bangumi-grid]";
const PAGINATION_SELECTOR = "[data-bangumi-pagination]";
const FILTER_SELECTOR = "[data-filter]";
const PAGE_SELECTOR = "[data-page]";
const SEARCH_INPUT_SELECTOR = "[data-bangumi-search]";
const SEARCH_CLEAR_SELECTOR = "[data-bangumi-search-clear]";
const SORT_BUTTON_SELECTOR = "[data-bangumi-sort]";
const EMPTY_FILTER_SELECTOR = "[data-bangumi-empty-filter]";
const RESET_FILTER_SELECTOR = "[data-bangumi-reset-filter]";

type SortMode = "default" | "score" | "date";

const ELLIPSIS = "…";

const CHEVRON_PREV =
	'<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M15.41 7.41 14 6l-6 6 6 6 1.41-1.41L10.83 12z"/></svg>';
const CHEVRON_NEXT =
	'<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M10 6 8.59 7.41 13.17 12l-4.58 4.59L10 18l6-6z"/></svg>';

/** 由 `BangumiGrid.astro` 以 JSON 注入的运行时配置 */
export interface BangumiGridConfig {
	readonly sectionId: string;
	readonly itemsPerPage: number;
	/** 状态键 → 徽章文案（同时用于卡片与筛选计数） */
	readonly statusTexts: Record<string, string>;
	readonly paginationLabels: { readonly prev: string; readonly next: string };
}

/** 网格里的一条：DOM 节点 + 它的筛选/排序元数据 */
interface GridEntry {
	readonly element: HTMLElement;
	readonly status: string;
	readonly index: number;
	readonly score: number;
	readonly date: string;
	readonly searchText: string;
}

/**
 * 生成分页序号：总数 ≤ 7 时全列，否则首尾 + 当前页 ±2，中间用省略号。
 */
export function generatePageNumbers(
	current: number,
	total: number,
): (number | string)[] {
	if (total <= 7) {
		return Array.from({ length: total }, (_, index) => index + 1);
	}

	const pages: (number | string)[] = [1];
	const left = Math.max(2, current - 2);
	const right = Math.min(total - 1, current + 2);

	if (left > 2) {
		pages.push(ELLIPSIS);
	}
	for (let page = left; page <= right; page += 1) {
		pages.push(page);
	}
	if (right < total - 1) {
		pages.push(ELLIPSIS);
	}
	pages.push(total);

	return pages;
}

function readConfig(node: Element): BangumiGridConfig | null {
	const raw = node.textContent ?? "";
	if (!raw.trim()) {
		return null;
	}
	try {
		return JSON.parse(raw) as BangumiGridConfig;
	} catch (error) {
		console.error("[bangumi-grid] 配置解析失败:", error);
		return null;
	}
}

class BangumiGridController {
	private readonly abortController = new AbortController();
	private readonly config: BangumiGridConfig;
	private readonly root: HTMLElement;
	private readonly grid: HTMLElement;
	private readonly pagination: HTMLElement;
	private readonly filterButtons: HTMLButtonElement[];
	private readonly sortButtons: HTMLButtonElement[];
	private readonly searchInput: HTMLInputElement | null;
	private readonly searchClear: HTMLButtonElement | null;
	private readonly emptyState: HTMLElement | null;

	private filter = "all";
	private query = "";
	private sortMode: SortMode = "default";
	private page = 1;

	constructor(
		root: HTMLElement,
		grid: HTMLElement,
		pagination: HTMLElement,
		config: BangumiGridConfig,
	) {
		this.root = root;
		this.grid = grid;
		this.pagination = pagination;
		this.config = config;
		this.filterButtons = Array.from(
			root.querySelectorAll<HTMLButtonElement>(FILTER_SELECTOR),
		);
		this.sortButtons = Array.from(
			root.querySelectorAll<HTMLButtonElement>(SORT_BUTTON_SELECTOR),
		);
		this.searchInput = root.querySelector<HTMLInputElement>(
			SEARCH_INPUT_SELECTOR,
		);
		this.searchClear = root.querySelector<HTMLButtonElement>(
			SEARCH_CLEAR_SELECTOR,
		);
		this.emptyState = root.querySelector<HTMLElement>(EMPTY_FILTER_SELECTOR);
	}

	public init(): boolean {
		const signal = this.abortController.signal;

		this.root.addEventListener("click", this.handleClick, { signal });
		this.searchInput?.addEventListener("input", this.handleSearchInput, {
			signal,
		});
		document.addEventListener("bangumi:refreshed", this.handleRefreshed, {
			signal,
		});

		this.render();
		return true;
	}

	public destroy(): void {
		this.abortController.abort();
	}

	/** 读取网格里现存的条目（首屏由服务端渲染，重建后由本类写入） */
	private collectEntries(): GridEntry[] {
		return Array.from(
			this.grid.querySelectorAll<HTMLElement>(".bangumi-item"),
		).map((element, domOrder) => {
			const parsedIndex = Number.parseInt(element.dataset.itemIndex ?? "", 10);
			const parsedScore = Number.parseFloat(element.dataset.itemScore ?? "0");
			return {
				element,
				status: element.dataset.itemStatus ?? "unknown",
				index: Number.isNaN(parsedIndex) ? domOrder : parsedIndex,
				score: Number.isNaN(parsedScore) ? 0 : parsedScore,
				date: element.dataset.itemDate ?? "",
				searchText:
					element.dataset.itemSearch ??
					element.textContent?.toLowerCase() ??
					"",
			};
		});
	}

	private readonly handleSearchInput = (): void => {
		this.query = (this.searchInput?.value ?? "").trim().toLowerCase();
		if (this.searchClear) {
			this.searchClear.hidden = this.query.length === 0;
		}
		this.page = 1;
		this.render();
	};

	private readonly handleClick = (event: MouseEvent): void => {
		const target = event.target;
		if (!(target instanceof Element)) {
			return;
		}

		const filterButton = target.closest<HTMLButtonElement>(FILTER_SELECTOR);
		if (filterButton && this.root.contains(filterButton)) {
			this.setFilter(filterButton.dataset.filter ?? "all");
			return;
		}

		const sortButton = target.closest<HTMLButtonElement>(SORT_BUTTON_SELECTOR);
		if (sortButton && this.root.contains(sortButton)) {
			const nextSort = (sortButton.dataset.bangumiSort ??
				"default") as SortMode;
			if (nextSort !== this.sortMode) {
				this.sortMode = nextSort;
				this.page = 1;
				this.render();
			}
			return;
		}

		const clearButton = target.closest<HTMLButtonElement>(
			SEARCH_CLEAR_SELECTOR,
		);
		if (clearButton && this.root.contains(clearButton)) {
			this.clearSearch();
			this.searchInput?.focus();
			return;
		}

		const resetButton = target.closest<HTMLButtonElement>(
			RESET_FILTER_SELECTOR,
		);
		if (resetButton && this.root.contains(resetButton)) {
			this.resetAllFilters();
			return;
		}

		const pageButton = target.closest<HTMLButtonElement>(PAGE_SELECTOR);
		if (!pageButton || pageButton.disabled || !this.root.contains(pageButton)) {
			return;
		}

		const requested = pageButton.dataset.page;
		if (!requested) {
			return;
		}

		const totalPages = this.totalPages(this.filteredEntries().length);
		if (requested === "prev") {
			this.page = Math.max(1, this.page - 1);
		} else if (requested === "next") {
			this.page = Math.min(totalPages, this.page + 1);
		} else {
			const parsed = Number.parseInt(requested, 10);
			if (!Number.isNaN(parsed)) {
				this.page = parsed;
			}
		}
		this.render();
		this.scrollSectionIntoViewIfNeeded();
	};

	private scrollSectionIntoViewIfNeeded(): void {
		if (
			typeof window === "undefined" ||
			typeof this.root.getBoundingClientRect !== "function"
		) {
			return;
		}
		const rect = this.root.getBoundingClientRect();
		if (rect.top < -32) {
			this.root.scrollIntoView({ behavior: "smooth", block: "start" });
		}
	}

	private clearSearch(): void {
		this.query = "";
		if (this.searchInput) {
			this.searchInput.value = "";
		}
		if (this.searchClear) {
			this.searchClear.hidden = true;
		}
		this.page = 1;
		this.render();
	}

	private resetAllFilters(): void {
		this.filter = "all";
		this.sortMode = "default";
		this.query = "";
		if (this.searchInput) {
			this.searchInput.value = "";
		}
		if (this.searchClear) {
			this.searchClear.hidden = true;
		}
		this.page = 1;
		this.render();
	}

	/** 刷新按钮在 document 上派发事件，这里按 sectionId 认领自己那一份 */
	private readonly handleRefreshed = (event: Event): void => {
		const detail = (event as CustomEvent<unknown>).detail;
		if (!detail || typeof detail !== "object") {
			return;
		}
		const { sectionId, items } = detail as {
			sectionId?: unknown;
			items?: unknown;
		};
		if (sectionId !== this.config.sectionId || !Array.isArray(items)) {
			return;
		}
		this.rebuild(items as UserSubjectCollection[]);
	};

	private matchesFilter(entry: GridEntry): boolean {
		if (this.filter !== "all" && entry.status !== this.filter) {
			return false;
		}
		if (this.query && !entry.searchText.includes(this.query)) {
			return false;
		}
		return true;
	}

	private sortEntries(entries: readonly GridEntry[]): GridEntry[] {
		if (this.sortMode === "score") {
			return [...entries].sort(
				(a, b) => b.score - a.score || a.index - b.index,
			);
		}
		if (this.sortMode === "date") {
			return [...entries].sort(
				(a, b) => b.date.localeCompare(a.date) || a.index - b.index,
			);
		}
		return [...entries].sort((a, b) => a.index - b.index);
	}

	private filteredEntries(): GridEntry[] {
		return this.collectEntries().filter((entry) => this.matchesFilter(entry));
	}

	private totalPages(count: number): number {
		return Math.max(1, Math.ceil(count / this.config.itemsPerPage));
	}

	private render(): void {
		const entries = this.collectEntries();
		const filtered = this.sortEntries(
			entries.filter((entry) => this.matchesFilter(entry)),
		);
		const totalPages = this.totalPages(filtered.length);

		if (this.page > totalPages) {
			this.page = totalPages;
		}

		const start = (this.page - 1) * this.config.itemsPerPage;
		const pageSlice = filtered.slice(start, start + this.config.itemsPerPage);
		const visible = new Set(pageSlice.map((entry) => entry.element));

		for (const entry of entries) {
			const isShown = visible.has(entry.element);
			entry.element.classList.toggle("hidden", !isShown);
			entry.element.style.order = "";
		}

		if (this.sortMode !== "default") {
			pageSlice.forEach((entry, orderIndex) => {
				entry.element.style.order = String(orderIndex);
			});
		}

		if (this.emptyState) {
			this.emptyState.hidden = !(entries.length > 0 && filtered.length === 0);
		}

		this.updateFilterCounts(entries);
		this.updateFilterButtonStates();
		this.updateSortButtonStates();
		this.renderPagination(filtered.length === 0 ? 1 : totalPages);
	}

	private renderPagination(totalPages: number): void {
		if (totalPages <= 1) {
			this.pagination.setAttribute("hidden", "");
			this.pagination.innerHTML = "";
			return;
		}

		this.pagination.removeAttribute("hidden");

		const parts: string[] = [
			this.pageButton("prev", CHEVRON_PREV, this.page === 1),
		];

		for (const page of generatePageNumbers(this.page, totalPages)) {
			if (typeof page === "number") {
				parts.push(this.pageButton(String(page), String(page), false, page));
			} else {
				parts.push(
					`<span class="bangumi-page-ellipsis" aria-hidden="true">${ELLIPSIS}</span>`,
				);
			}
		}

		parts.push(this.pageButton("next", CHEVRON_NEXT, this.page === totalPages));

		this.pagination.innerHTML = parts.join("");
	}

	/**
	 * 分页按钮。
	 *
	 * `aria-current` 只在当前页写 "page"，其余按钮**省略该属性** —— 之前统一写
	 * `aria-current="false"` 是不合规的（该属性没有 "false" 取值）。
	 */
	private pageButton(
		page: string,
		content: string,
		disabled: boolean,
		activePage?: number,
	): string {
		const isActive = activePage !== undefined && activePage === this.page;
		const classes = isActive
			? "bangumi-page-btn bangumi-page-btn--active"
			: "bangumi-page-btn";
		const label =
			page === "prev"
				? this.config.paginationLabels.prev
				: page === "next"
					? this.config.paginationLabels.next
					: page;
		const attributes = [
			`class="${classes}"`,
			`data-page="${escapeHtml(page)}"`,
			'type="button"',
			`aria-label="${escapeHtml(label)}"`,
			disabled ? "disabled" : "",
			isActive ? 'aria-current="page"' : "",
		]
			.filter(Boolean)
			.join(" ");

		return `<button ${attributes}>${content}</button>`;
	}

	private updateFilterCounts(entries: GridEntry[]): void {
		const counts: Record<string, number> = { all: entries.length };
		for (const entry of entries) {
			counts[entry.status] = (counts[entry.status] ?? 0) + 1;
		}

		for (const button of this.filterButtons) {
			const value = button.dataset.filter ?? "all";
			const counter = button.querySelector("span");
			if (counter) {
				counter.textContent = `(${counts[value] ?? 0})`;
			}
		}
	}

	private updateFilterButtonStates(): void {
		for (const button of this.filterButtons) {
			const isActive = (button.dataset.filter ?? "all") === this.filter;
			button.classList.toggle("is-active", isActive);
			button.setAttribute("aria-pressed", String(isActive));
		}
	}

	private updateSortButtonStates(): void {
		for (const button of this.sortButtons) {
			const isActive =
				(button.dataset.bangumiSort ?? "default") === this.sortMode;
			button.classList.toggle("is-active", isActive);
			button.setAttribute("aria-pressed", String(isActive));
		}
	}

	private setFilter(filter: string): void {
		this.filter = filter;
		this.page = 1;
		this.render();
	}

	/** 同步更新页面票根区的统计与焦点番组（若存在） */
	private syncShowcaseStats(items: readonly UserSubjectCollection[]): void {
		const scope = document.querySelector<HTMLElement>(
			`[data-bangumi-showcase="${this.config.sectionId}"]`,
		);
		if (!scope) return;

		const counts = countCollectionsByStatus(items);
		const total = items.length;

		for (const node of scope.querySelectorAll<HTMLElement>(
			"[data-bangumi-stat]",
		)) {
			const key = node.dataset.bangumiStat ?? "";
			const value = key === "all" ? total : (counts[key] ?? 0);
			node.textContent = String(value);
		}

		for (const seg of scope.querySelectorAll<HTMLElement>(
			"[data-bangumi-meter-seg]",
		)) {
			const key = seg.dataset.bangumiMeterSeg ?? "";
			const count = counts[key] ?? 0;
			const pct = total > 0 ? (count / total) * 100 : 0;
			seg.style.width = `${pct.toFixed(2)}%`;
			seg.hidden = count === 0;
		}

		// 若之前某些状态计数为 0、刷新后有了条目，显示所有筛选按钮；反之保持一致
		for (const key of BANGUMI_STATUS_KEYS) {
			const btn = this.root.querySelector<HTMLButtonElement>(
				`[data-filter="${key}"]`,
			);
			if (btn) {
				btn.hidden = (counts[key] ?? 0) === 0 && this.filter !== key;
			}
		}

		const spotlightHost = scope.querySelector<HTMLElement>(
			"[data-bangumi-spotlight]",
		);
		if (spotlightHost) {
			const picked = pickSpotlightItem(items);
			spotlightHost.innerHTML = picked
				? renderBangumiSpotlight(picked, { status: this.config.statusTexts })
				: "";
			spotlightHost.hidden = !picked;
		}
	}

	/** 刷新后整体重建：卡片与包装节点都按同一份数据重新生成 */
	private rebuild(rawItems: UserSubjectCollection[]): void {
		const items = sortCollections(rawItems);
		const sectionId = escapeHtml(this.config.sectionId);
		this.grid.innerHTML = items
			.map((item, index) => {
				const status = getCollectionStatusKey(item.type);
				const card = renderBangumiCard(item, {
					status: this.config.statusTexts,
				});
				const score = item.subject.score || 0;
				const date = escapeHtml(item.subject.date || "");
				const search = escapeHtml(buildBangumiSearchText(item));
				return `<div class="bangumi-item" data-item-section="${sectionId}" data-item-status="${status}" data-item-index="${index}" data-item-score="${score}" data-item-date="${date}" data-item-search="${search}">${card}</div>`;
			})
			.join("");

		this.syncShowcaseStats(items);
		this.resetAllFilters();
	}
}

/**
 * 登记追番网格孤岛。
 *
 * 整个模块只登记一次：`mount` 时扫描当前文档里的所有配置节点，这样同页多网格
 * （以及 swup 换页后的新容器）都能被覆盖，不需要每页重新执行脚本。
 */
export function defineBangumiGridIsland(): void {
	let controllers: BangumiGridController[] = [];

	const teardown = (): void => {
		for (const controller of controllers) {
			controller.destroy();
		}
		controllers = [];
	};

	const mount = (): void => {
		teardown();

		for (const node of document.querySelectorAll(CONFIG_SELECTOR)) {
			const root = node.closest<HTMLElement>(SECTION_SELECTOR);
			const grid = root?.querySelector<HTMLElement>(GRID_SELECTOR);
			const pagination = root?.querySelector<HTMLElement>(PAGINATION_SELECTOR);
			const config = readConfig(node);
			if (!root || !grid || !pagination || !config) {
				continue;
			}

			const controller = new BangumiGridController(
				root,
				grid,
				pagination,
				config,
			);
			if (controller.init()) {
				controllers.push(controller);
			}
		}
	};

	definePageIsland({
		name: ISLAND_NAME,
		mount,
		unmount: teardown,
	});
}

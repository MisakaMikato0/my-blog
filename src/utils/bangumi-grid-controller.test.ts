import { afterEach, describe, expect, it } from "vitest";
import type { CollectionType, UserSubjectCollection } from "@/types/bangumi";
import {
	defineBangumiGridIsland,
	generatePageNumbers,
} from "./bangumi-grid-controller";

const CONFIG = {
	sectionId: "anime",
	itemsPerPage: 12,
	statusTexts: {
		wish: "想看",
		collect: "看过",
		doing: "在看",
		on_hold: "搁置",
		dropped: "抛弃",
		unknown: "未知",
	},
	paginationLabels: { prev: "上一页", next: "下一页" },
};

function makeItem(id: number, type: CollectionType): UserSubjectCollection {
	return {
		subject_id: id,
		subject_type: 2,
		rate: 0,
		type,
		comment: null,
		tags: [],
		ep_status: 0,
		vol_status: 0,
		updated_at: "2026-01-01T00:00:00+08:00",
		private: false,
		subject: {
			id,
			type: 2,
			name: `Subject ${id}`,
			name_cn: `条目 ${id}`,
			short_summary: "",
			date: "2024-04-01",
			images: {
				large: "",
				common: "",
				medium: `https://example.com/${id}.jpg`,
				small: "",
				grid: "",
			},
			volumes: 0,
			eps: 12,
			collection_total: 0,
			score: 8,
			rank: 1,
			tags: [],
		},
	};
}

/** 按服务端产出的结构搭一个最小网格，config 与 itemsPerPage 可覆盖 */
function setupDom(
	items: UserSubjectCollection[],
	config: Partial<typeof CONFIG> = {},
): HTMLElement {
	document.body.innerHTML = `
		<div class="bangumi-section" data-section="anime">
			<div class="flex flex-wrap gap-1.5 mb-4">
				<button data-filter="all" data-section="anime" type="button">全部<span class="ml-1">(${items.length})</span></button>
				<button data-filter="doing" data-section="anime" type="button">在看<span class="ml-1">(0)</span></button>
				<button data-filter="collect" data-section="anime" type="button">看过<span class="ml-1">(0)</span></button>
			</div>
			<div class="bangumi-grid" data-bangumi-grid>
				${items
					.map(
						(item, index) => `
					<div class="bangumi-item" data-item-section="anime" data-item-status="${
						{ 1: "wish", 2: "collect", 3: "doing", 4: "on_hold", 5: "dropped" }[
							item.type
						] ?? "unknown"
					}" data-item-index="${index}">
						<a href="https://bgm.tv/subject/${item.subject_id}">${item.subject.name_cn}</a>
					</div>`,
					)
					.join("")}
			</div>
			<nav class="bangumi-pagination" data-bangumi-pagination hidden></nav>
			<script type="application/json" data-bangumi-grid-config>${JSON.stringify(
				{ ...CONFIG, ...config },
			)}</script>
		</div>
	`;
	return document.querySelector<HTMLElement>(".bangumi-section") as HTMLElement;
}

function visibleItems(): string[] {
	return Array.from(document.querySelectorAll<HTMLElement>(".bangumi-item"))
		.filter((element) => !element.classList.contains("hidden"))
		.map((element) => element.dataset.itemIndex ?? "");
}

function pagination(): HTMLElement {
	return document.querySelector<HTMLElement>(
		"[data-bangumi-pagination]",
	) as HTMLElement;
}

function clickFilter(value: string): void {
	const button = document.querySelector<HTMLButtonElement>(
		`[data-filter="${value}"]`,
	);
	button?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
}

afterEach(() => {
	document.body.innerHTML = "";
});

describe("generatePageNumbers", () => {
	it("总数不超过 7 时全部列出", () => {
		expect(generatePageNumbers(1, 1)).toEqual([1]);
		expect(generatePageNumbers(3, 5)).toEqual([1, 2, 3, 4, 5]);
		expect(generatePageNumbers(4, 7)).toEqual([1, 2, 3, 4, 5, 6, 7]);
	});

	it("靠前时省略尾部", () => {
		expect(generatePageNumbers(1, 10)).toEqual([1, 2, 3, "…", 10]);
	});

	it("居中时两侧都省略", () => {
		expect(generatePageNumbers(5, 10)).toEqual([
			1,
			"…",
			3,
			4,
			5,
			6,
			7,
			"…",
			10,
		]);
	});

	it("靠后时省略头部", () => {
		expect(generatePageNumbers(10, 10)).toEqual([1, "…", 8, 9, 10]);
	});
});

describe("网格控制器", () => {
	it("首屏按每页条数分页，并渲染分页条", () => {
		const items = Array.from({ length: 30 }, (_, index) =>
			makeItem(index + 1, 2),
		);
		setupDom(items);
		defineBangumiGridIsland();

		expect(visibleItems()).toHaveLength(12);
		expect(pagination().hasAttribute("hidden")).toBe(false);
		expect(pagination().querySelectorAll("[data-page]")).toHaveLength(5);
	});

	it("只有一页时隐藏分页条", () => {
		setupDom([makeItem(1, 2), makeItem(2, 2)]);
		defineBangumiGridIsland();

		expect(pagination().hasAttribute("hidden")).toBe(true);
		expect(visibleItems()).toHaveLength(2);
	});

	it("当前页写 aria-current，其余按钮不带该属性", () => {
		const items = Array.from({ length: 30 }, (_, index) =>
			makeItem(index + 1, 2),
		);
		setupDom(items);
		defineBangumiGridIsland();

		const current = pagination().querySelectorAll('[aria-current="page"]');
		expect(current).toHaveLength(1);
		expect(current[0]?.getAttribute("data-page")).toBe("1");
		// 之前的实现给非激活页写 aria-current="false"，这是非法取值
		expect(pagination().innerHTML).not.toContain('aria-current="false"');
	});

	it("翻页后只显示该页条目", () => {
		const items = Array.from({ length: 30 }, (_, index) =>
			makeItem(index + 1, 2),
		);
		setupDom(items);
		defineBangumiGridIsland();

		const next =
			pagination().querySelector<HTMLButtonElement>('[data-page="next"]');
		next?.dispatchEvent(new MouseEvent("click", { bubbles: true }));

		expect(visibleItems()).toEqual(
			Array.from({ length: 12 }, (_, index) => String(index + 12)),
		);
	});

	it("首页时上一页按钮禁用", () => {
		const items = Array.from({ length: 30 }, (_, index) =>
			makeItem(index + 1, 2),
		);
		setupDom(items);
		defineBangumiGridIsland();

		const prev =
			pagination().querySelector<HTMLButtonElement>('[data-page="prev"]');
		expect(prev?.disabled).toBe(true);
	});

	it("筛选后只保留该状态，并重置回第一页", () => {
		const items = [
			...Array.from({ length: 20 }, (_, index) => makeItem(index + 1, 2)),
			...Array.from({ length: 5 }, (_, index) => makeItem(index + 100, 3)),
		];
		setupDom(items);
		defineBangumiGridIsland();

		// 先翻到第 2 页，再切筛选，确认页码被重置
		pagination()
			.querySelector<HTMLButtonElement>('[data-page="next"]')
			?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
		clickFilter("doing");

		expect(visibleItems()).toEqual(["20", "21", "22", "23", "24"]);
	});

	it("切换筛选时同步更新 aria-pressed 与计数", () => {
		const items = [makeItem(1, 3), makeItem(2, 3), makeItem(3, 2)];
		setupDom(items);
		defineBangumiGridIsland();

		clickFilter("doing");

		const doing = document.querySelector<HTMLButtonElement>(
			'[data-filter="doing"]',
		);
		const all = document.querySelector<HTMLButtonElement>(
			'[data-filter="all"]',
		);
		expect(doing?.getAttribute("aria-pressed")).toBe("true");
		expect(all?.getAttribute("aria-pressed")).toBe("false");
		expect(doing?.querySelector("span")?.textContent).toBe("(2)");
		expect(all?.querySelector("span")?.textContent).toBe("(3)");
	});

	it("刷新事件按 sectionId 认领并重建网格", () => {
		setupDom([makeItem(1, 2)]);
		defineBangumiGridIsland();

		// 别的 section 的事件不应影响本网格
		document.dispatchEvent(
			new CustomEvent("bangumi:refreshed", {
				detail: { sectionId: "book", items: [makeItem(9, 3)] },
			}),
		);
		expect(document.querySelectorAll(".bangumi-item")).toHaveLength(1);

		document.dispatchEvent(
			new CustomEvent("bangumi:refreshed", {
				detail: {
					sectionId: "anime",
					items: [makeItem(7, 3), makeItem(8, 2)],
				},
			}),
		);

		const rebuilt = document.querySelectorAll<HTMLElement>(".bangumi-item");
		expect(rebuilt).toHaveLength(2);
		expect(rebuilt[0]?.dataset.itemStatus).toBe("doing");
		expect(rebuilt[1]?.dataset.itemStatus).toBe("collect");
		// 重建后卡片内容来自共享渲染模块
		expect(rebuilt[0]?.innerHTML).toContain("https://bgm.tv/subject/7");
		expect(visibleItems()).toEqual(["0", "1"]);
	});

	it("重建后筛选与页码回到初始状态", () => {
		const items = Array.from({ length: 30 }, (_, index) =>
			makeItem(index + 1, 2),
		);
		setupDom(items);
		defineBangumiGridIsland();

		clickFilter("collect");
		document.dispatchEvent(
			new CustomEvent("bangumi:refreshed", {
				detail: { sectionId: "anime", items: [makeItem(7, 3)] },
			}),
		);

		const all = document.querySelector<HTMLButtonElement>(
			'[data-filter="all"]',
		);
		expect(all?.getAttribute("aria-pressed")).toBe("true");
		expect(visibleItems()).toEqual(["0"]);
	});

	it("配置缺失时静默跳过，不抛异常", () => {
		document.body.innerHTML = `
			<div class="bangumi-section" data-section="anime">
				<div class="bangumi-grid" data-bangumi-grid></div>
				<nav class="bangumi-pagination" data-bangumi-pagination hidden></nav>
			</div>
		`;
		expect(() => defineBangumiGridIsland()).not.toThrow();
	});

	it("支持关键词实时检索与排序切换", () => {
		const itemA = makeItem(1, 2);
		itemA.subject.name_cn = "葬送的芙莉莲";
		itemA.subject.score = 9.1;
		const itemB = makeItem(2, 2);
		itemB.subject.name_cn = "孤独摇滚";
		itemB.subject.score = 9.5;

		document.body.innerHTML = `
			<div class="bangumi-section" data-section="anime">
				<button data-filter="all" data-section="anime" type="button">全部<span class="ml-1">(2)</span></button>
				<input type="search" data-bangumi-search />
				<button type="button" data-bangumi-sort="default">默认</button>
				<button type="button" data-bangumi-sort="score">高分</button>
				<div class="bangumi-grid" data-bangumi-grid>
					<div class="bangumi-item" data-item-section="anime" data-item-status="collect" data-item-index="0" data-item-score="9.1" data-item-search="葬送的芙莉莲"><a>芙莉莲</a></div>
					<div class="bangumi-item" data-item-section="anime" data-item-status="collect" data-item-index="1" data-item-score="9.5" data-item-search="孤独摇滚"><a>孤独摇滚</a></div>
				</div>
				<div data-bangumi-empty-filter hidden></div>
				<nav class="bangumi-pagination" data-bangumi-pagination hidden></nav>
				<script type="application/json" data-bangumi-grid-config>${JSON.stringify(CONFIG)}</script>
			</div>
		`;
		defineBangumiGridIsland();

		const sortScoreBtn = document.querySelector<HTMLButtonElement>(
			'[data-bangumi-sort="score"]',
		);
		sortScoreBtn?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
		const cards = document.querySelectorAll<HTMLElement>(".bangumi-item");
		expect(cards[1]?.style.order).toBe("0");
		expect(cards[0]?.style.order).toBe("1");

		const search = document.querySelector<HTMLInputElement>(
			"[data-bangumi-search]",
		) as HTMLInputElement;
		search.value = "孤独";
		search.dispatchEvent(new Event("input", { bubbles: true }));
		expect(visibleItems()).toEqual(["1"]);

		search.value = "不存在的番";
		search.dispatchEvent(new Event("input", { bubbles: true }));
		expect(visibleItems()).toEqual([]);
		expect(
			document.querySelector<HTMLElement>("[data-bangumi-empty-filter]")
				?.hidden,
		).toBe(false);
	});
});

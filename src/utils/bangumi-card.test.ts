import { describe, expect, it } from "vitest";
import type { UserSubjectCollection } from "@/types/bangumi";
import {
	buildBangumiSearchText,
	countCollectionsByStatus,
	escapeHtml,
	formatProgressBadge,
	formatSeasonLabel,
	getCollectionStatusKey,
	getDisplayTags,
	getStatusColorClass,
	getStatusOrder,
	pickSpotlightItem,
	renderBangumiCard,
	renderBangumiSpotlight,
	sortCollections,
} from "./bangumi-card";

const TEXTS = {
	status: {
		wish: "想看",
		collect: "看过",
		doing: "在看",
		on_hold: "搁置",
		dropped: "抛弃",
		unknown: "未知",
	},
};

function makeItem(
	overrides: Partial<UserSubjectCollection> = {},
): UserSubjectCollection {
	return {
		subject_id: 1,
		subject_type: 2,
		rate: 0,
		type: 2,
		comment: null,
		tags: [],
		ep_status: 0,
		vol_status: 0,
		updated_at: "2026-01-01T00:00:00+08:00",
		private: false,
		subject: {
			id: 100,
			type: 2,
			name: "Original Name",
			name_cn: "中文名",
			short_summary: "",
			date: "2024-04-01",
			images: {
				large: "l.jpg",
				common: "c.jpg",
				medium: "https://example.com/m.jpg",
				small: "s.jpg",
				grid: "g.jpg",
			},
			volumes: 0,
			eps: 12,
			collection_total: 0,
			score: 8.5,
			rank: 1,
			tags: [],
		},
		...overrides,
	};
}

describe("状态映射", () => {
	it("把 bgm 收藏类型映射为状态键", () => {
		expect(getCollectionStatusKey(1)).toBe("wish");
		expect(getCollectionStatusKey(2)).toBe("collect");
		expect(getCollectionStatusKey(3)).toBe("doing");
		expect(getCollectionStatusKey(4)).toBe("on_hold");
		expect(getCollectionStatusKey(5)).toBe("dropped");
	});

	it("未知类型回落到 unknown", () => {
		expect(getCollectionStatusKey(99)).toBe("unknown");
	});

	it("排序权重让在看排最前、未知排最后", () => {
		expect(getStatusOrder("doing")).toBeLessThan(getStatusOrder("collect"));
		expect(getStatusOrder("collect")).toBeLessThan(getStatusOrder("wish"));
		expect(getStatusOrder("wish")).toBeLessThan(getStatusOrder("on_hold"));
		expect(getStatusOrder("on_hold")).toBeLessThan(getStatusOrder("dropped"));
		expect(getStatusOrder("dropped")).toBeLessThan(getStatusOrder("unknown"));
	});

	it("每个已知状态都有配色，未知有兜底色", () => {
		for (const key of ["wish", "collect", "doing", "on_hold", "dropped"]) {
			expect(getStatusColorClass(key)).toMatch(/^bg-/);
		}
		expect(getStatusColorClass("nope")).toBe("bg-gray-500");
	});
});

describe("escapeHtml", () => {
	it("转义全部五个 HTML 敏感字符", () => {
		expect(escapeHtml(`<a href="x" title='y'>&</a>`)).toBe(
			"&lt;a href=&quot;x&quot; title=&#39;y&#39;&gt;&amp;&lt;/a&gt;",
		);
	});

	it("先转义 & 才不会二次转义", () => {
		expect(escapeHtml("&lt;")).toBe("&amp;lt;");
	});
});

describe("getDisplayTags", () => {
	it("优先使用收藏自带标签", () => {
		const item = makeItem({
			tags: ["a", "b", "c", "d"],
			subject: { ...makeItem().subject, tags: [{ name: "x" }] } as never,
		});
		expect(getDisplayTags(item)).toEqual(["a", "b", "c"]);
	});

	it("收藏无标签时回落到条目标签名", () => {
		const base = makeItem();
		const item = makeItem({
			tags: [],
			subject: {
				...base.subject,
				tags: [
					{ name: "科幻", count: 1, total_cont: 1 },
					{ name: "日本", count: 1, total_cont: 1 },
				],
			},
		});
		expect(getDisplayTags(item)).toEqual(["科幻", "日本"]);
	});

	it("最多只取 3 个", () => {
		const base = makeItem();
		const item = makeItem({
			tags: [],
			subject: {
				...base.subject,
				tags: ["1", "2", "3", "4", "5"].map((name) => ({
					name,
					count: 1,
					total_cont: 1,
				})),
			},
		});
		expect(getDisplayTags(item)).toHaveLength(3);
	});
});

describe("sortCollections", () => {
	it("按在看 → 看过 → 想看 → 搁置 → 抛弃排序", () => {
		const items = [
			makeItem({ subject_id: 1, type: 5 }),
			makeItem({ subject_id: 2, type: 3 }),
			makeItem({ subject_id: 3, type: 1 }),
			makeItem({ subject_id: 4, type: 2 }),
		];
		expect(sortCollections(items).map((item) => item.subject_id)).toEqual([
			2, 4, 3, 1,
		]);
	});

	it("不改动入参", () => {
		const items = [makeItem({ type: 5 }), makeItem({ type: 3 })];
		const snapshot = items.map((item) => item.subject_id);
		sortCollections(items);
		expect(items.map((item) => item.subject_id)).toEqual(snapshot);
	});
});

describe("countCollectionsByStatus", () => {
	it("按状态键统计条目数", () => {
		const counts = countCollectionsByStatus([
			makeItem({ type: 3 }),
			makeItem({ type: 3 }),
			makeItem({ type: 2 }),
		]);
		expect(counts).toEqual({ doing: 2, collect: 1 });
	});
});

describe("renderBangumiCard", () => {
	it("渲染标题、封面、状态徽章与评分", () => {
		const html = renderBangumiCard(makeItem(), TEXTS);
		expect(html).toContain("https://bgm.tv/subject/100");
		expect(html).toContain("中文名");
		expect(html).toContain("https://example.com/m.jpg");
		expect(html).toContain("看过");
		expect(html).toContain("bg-green-500");
		expect(html).toContain("8.5");
		expect(html).toContain("2024");
	});

	it("name_cn 为空时回落到 name", () => {
		const base = makeItem();
		const html = renderBangumiCard(
			makeItem({ subject: { ...base.subject, name_cn: "" } }),
			TEXTS,
		);
		expect(html).toContain("Original Name");
	});

	it("无评分时不渲染评分徽章", () => {
		const base = makeItem();
		const html = renderBangumiCard(
			makeItem({ subject: { ...base.subject, score: 0 } }),
			TEXTS,
		);
		expect(html).not.toContain("⭐");
	});

	it("无封面时用 emoji 占位，书籍与动画不同", () => {
		const base = makeItem();
		const anime = renderBangumiCard(
			makeItem({
				subject: {
					...base.subject,
					images: { ...base.subject.images, medium: "" },
				},
			}),
			TEXTS,
		);
		expect(anime).toContain("🎬");

		const book = renderBangumiCard(
			makeItem({
				subject: {
					...base.subject,
					type: 1,
					images: { ...base.subject.images, medium: "" },
				},
			}),
			TEXTS,
		);
		expect(book).toContain("📖");
	});

	it("转义标题与评论里的 HTML，避免注入", () => {
		const base = makeItem();
		const html = renderBangumiCard(
			makeItem({
				comment: `<script>alert("x")</script>`,
				subject: { ...base.subject, name_cn: `<img onerror="x">` },
			}),
			TEXTS,
		);
		expect(html).not.toContain("<script>");
		expect(html).not.toContain("<img onerror");
		expect(html).toContain("&lt;script&gt;");
	});

	it("无日期时省略年份", () => {
		const base = makeItem();
		const html = renderBangumiCard(
			makeItem({ subject: { ...base.subject, date: null } }),
			TEXTS,
		);
		expect(html).not.toContain("2024");
	});

	it("中文名与日文原名不同时同时输出原名副标题", () => {
		const html = renderBangumiCard(makeItem(), TEXTS);
		expect(html).toContain("Original Name");
	});

	it("把卡片与焦点卡中的 lain.bgm.tv 封面改写到站内反代路由", () => {
		const base = makeItem();
		const item = makeItem({
			subject: {
				...base.subject,
				images: {
					...base.subject.images,
					medium: "https://lain.bgm.tv/pic/cover/m/c2/0a/253_t3XWb.jpg",
					large: "https://lain.bgm.tv/pic/cover/l/c2/0a/253_t3XWb.jpg",
				},
			},
		});

		const cardHtml = renderBangumiCard(item, TEXTS);
		expect(cardHtml).toContain(
			'src="/api/bangumi-cover/pic/cover/m/c2/0a/253_t3XWb.jpg"',
		);
		expect(cardHtml).toContain(
			'srcset="/api/bangumi-cover/pic/cover/m/c2/0a/253_t3XWb.jpg 1x, /api/bangumi-cover/pic/cover/l/c2/0a/253_t3XWb.jpg 2x"',
		);
		expect(cardHtml).not.toContain("https://lain.bgm.tv/");

		const spotlightHtml = renderBangumiSpotlight(item, TEXTS);
		expect(spotlightHtml).toContain(
			'src="/api/bangumi-cover/pic/cover/m/c2/0a/253_t3XWb.jpg"',
		);
		expect(spotlightHtml).not.toContain("https://lain.bgm.tv/");
	});
});

describe("番组元数据格式化与焦点推荐", () => {
	it("将动画放送月份转换为季度标签，书籍只保留年份", () => {
		expect(formatSeasonLabel("2026-01-12", 2)).toBe("2026 · 冬番");
		expect(formatSeasonLabel("2026-04-05", 2)).toBe("2026 · 春番");
		expect(formatSeasonLabel("2026-07-08", 2)).toBe("2026 · 夏番");
		expect(formatSeasonLabel("2026-10-03", 2)).toBe("2026 · 秋番");
		expect(formatSeasonLabel("2026-10-03", 1)).toBe("2026");
		expect(formatSeasonLabel(null, 2)).toBe("");
	});

	it("按观看进度或总话数生成话数徽章", () => {
		const base = makeItem();
		expect(formatProgressBadge(base)).toBe("全12话");
		expect(formatProgressBadge({ ...base, ep_status: 5 })).toBe("EP 5/12");
	});

	it("焦点番组优先挑选在看条目，并拼装小写检索索引", () => {
		const wishHigh = makeItem({
			subject_id: 1,
			type: 1,
			subject: { ...makeItem().subject, score: 9.2 },
		});
		const doingItem = makeItem({
			subject_id: 2,
			type: 3,
			tags: ["异世界"],
			subject: { ...makeItem().subject, score: 7.5 },
		});
		expect(pickSpotlightItem([wishHigh, doingItem])?.subject_id).toBe(2);
		expect(buildBangumiSearchText(doingItem)).toContain("异世界");
		expect(buildBangumiSearchText(doingItem)).toContain("original name");
	});
});

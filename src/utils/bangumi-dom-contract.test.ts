import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * 追番 / 书籍网格的「服务端产出 ↔ 客户端消费」契约。
 *
 * 服务端模板（.astro）与客户端控制器（src/utils/bangumi-*.ts）通过
 * data-* 属性握手，但两边由不同文件描述，改一边不会让另一边报错：
 * 选择器失配时控制器只是静默找不到节点、什么都不做，页面看起来正常却没交互。
 * 这里把握手的字符串钉死，任何一边改了名字都会让测试失败。
 */

const readSource = (relativePath: string) =>
	fs.readFileSync(path.resolve(relativePath), "utf8");

const GRID_TEMPLATE = "src/components/pages/bangumi/BangumiGrid.astro";
const FILTER_CONTROLS = "src/components/pages/bangumi/FilterControls.astro";
const REFRESH_BUTTON =
	"src/components/pages/bangumi/BangumiRefreshButton.astro";
const GRID_CONTROLLER = "src/utils/bangumi-grid-controller.ts";
const REFRESH_PAGE = "src/pages/bangumi.astro";
const BOOKS_PAGE = "src/pages/books.astro";

describe("Bangumi 网格 DOM 契约", () => {
	it("服务端模板产出控制器查询的每个锚点", () => {
		const source = readSource(GRID_TEMPLATE);

		// 控制器用 SECTION_SELECTOR 从 config 节点向上找根
		expect(source).toContain('class="bangumi-section"');
		expect(source).toContain("data-bangumi-grid");
		expect(source).toContain("data-bangumi-pagination");
		expect(source).toContain("data-bangumi-grid-config");

		// 每个条目：控制器靠 .bangumi-item 取节点、靠 data-item-status 筛状态
		expect(source).toContain('class="bangumi-item"');
		expect(source).toContain(
			"data-item-status={getCollectionStatusKey(item.type)}",
		);
		expect(source).toContain("data-item-index={index}");
	});

	it("控制器重建条目时沿用与服务端一致的标记", () => {
		const source = readSource(GRID_CONTROLLER);

		// 刷新后重建的节点必须和服务端首屏渲染的节点无法区分，
		// 否则「刷新一次」就会让筛选/分页失去作用。
		expect(source).toContain('class="bangumi-item"');
		expect(source).toContain("data-item-status=");
		expect(source).toContain("data-item-index=");

		// 选择器常量与模板里的字面量必须一致
		expect(source).toContain('const SECTION_SELECTOR = ".bangumi-section"');
		expect(source).toContain('const GRID_SELECTOR = "[data-bangumi-grid]"');
		expect(source).toContain(
			'const PAGINATION_SELECTOR = "[data-bangumi-pagination]"',
		);
		expect(source).toContain(
			'const CONFIG_SELECTOR = "[data-bangumi-grid-config]"',
		);
		expect(source).toContain('const FILTER_SELECTOR = "[data-filter]"');
		expect(source).toContain('const PAGE_SELECTOR = "[data-page]"');
	});

	it("筛选按钮提供控制器依赖的属性与计数节点", () => {
		const source = readSource(FILTER_CONTROLS);

		expect(source).toContain("data-filter={filter.value}");
		expect(source).toContain("data-section={sectionId}");
		// 控制器用 aria-pressed 表达激活态，并靠 span 更新计数
		expect(source).toContain("aria-pressed={filter.value === activeFilter}");
		expect(source).toContain('<span class="ml-1">({filter.count})</span>');
	});

	it("分页按钮用 aria-current=page，未激活时省略该属性", () => {
		const source = readSource(GRID_CONTROLLER);

		// 只断言真正决定输出的那一行：激活写 "page"，否则写空串。
		// （文件里有一处注释解释为何不再写 aria-current="false"，那是文档不是行为。）
		expect(source).toContain(`isActive ? 'aria-current="page"' : ""`);
	});

	it("刷新按钮产出控制器查询的每个锚点", () => {
		const source = readSource(REFRESH_BUTTON);

		expect(source).toContain("data-bangumi-refresh-root");
		expect(source).toContain("data-bangumi-refresh");
		expect(source).toContain("data-bangumi-refresh-label");
		expect(source).toContain("data-bangumi-refresh-config");
		expect(source).toContain('class="bangumi-refresh-icon"');
	});

	it("时间戳节点由页面提供，刷新按钮负责改写", () => {
		// 两个页面都渲染时间戳，刷新成功后由控制器统一改写
		for (const page of [REFRESH_PAGE, BOOKS_PAGE]) {
			expect(readSource(page), page).toContain("data-bangumi-updated-at");
		}
		expect(readSource(REFRESH_BUTTON)).toContain(
			'const TIMESTAMP_SELECTOR = "[data-bangumi-updated-at]"',
		);
	});

	it("追番页与书籍页的空状态都走 i18n，不留硬编码中文", () => {
		// 两个页面是同一份模板的复制品，只改其中一个会漏。
		for (const page of [REFRESH_PAGE, BOOKS_PAGE]) {
			const source = readSource(page);
			expect(source, page).toContain("i18n(I18nKey.bangumiUserIdMissing)");
			expect(source, page).toContain(
				"i18n(I18nKey.bangumiUserIdMissingReason)",
			);
			expect(source, page).not.toContain("未配置 Bangumi 用户ID");
			expect(source, page).not.toContain(
				"请在 src/config/siteConfig.ts 中配置你的 Bangumi 用户ID",
			);
		}
	});
});

describe("Bangumi 客户端挂载方式", () => {
	it("网格与刷新按钮走页面孤岛，而非内联 IIFE 守卫", () => {
		// 网格把登记委托给控制器，刷新按钮直接登记
		const grid = readSource(GRID_TEMPLATE);
		expect(grid).toContain("defineBangumiGridIsland()");
		expect(readSource(GRID_CONTROLLER)).toContain("definePageIsland({");

		expect(readSource(REFRESH_BUTTON)).toContain("definePageIsland({");

		for (const file of [GRID_TEMPLATE, REFRESH_BUTTON]) {
			const source = readSource(file);
			// 旧的 window.__bangumiGrid_x 守卫会让二次进入页面时永久失效
			expect(source, file).not.toContain("window.__bangumiGrid");
			expect(source, file).not.toContain("is:inline define:vars");
		}
	});

	it("运行时配置以 JSON 注入而非内联脚本变量", () => {
		for (const file of [GRID_TEMPLATE, REFRESH_BUTTON]) {
			const source = readSource(file);
			expect(source, file).toContain('type="application/json"');
			expect(source, file).toContain("set:html={JSON.stringify(");
		}
	});
});

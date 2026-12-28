import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const source = fs.readFileSync(
	path.resolve(process.cwd(), "src/components/widget/WeatherWidget.astro"),
	"utf8",
);

const danmakuControllerSource = fs.readFileSync(
	path.resolve(process.cwd(), "src/utils/weather-danmaku-controller.ts"),
	"utf8",
);

describe("天气组件新版布局契约", () => {
	it("保留原天气接口，并使用预览页同款横向/竖向场景骨架", () => {
		expect(source).toContain(
			'const API_URL = "https://uapis.cn/api/v1/misc/weather?"',
		);
		expect(source).toContain("layout-frame__wide-grid");
		expect(source).toContain("layout-frame__portrait-art");
		expect(source).toContain("layout-frame__mobile-data");
		expect(source).toContain("layout-frame__pollution");
		expect(source).toMatch(
			/querySelectorAll<HTMLElement>\(\s*"\[data-aqi-category\]"/,
		);
		expect(source).toContain("data-weather-details");
		expect(source).toContain("data-weather-pollution");
		expect(source).toContain("data-weather-mobile-toggle");
	});

	it("在桌面数据层和移动端首页都挂载同一套天气组件", () => {
		const homeLayer = fs.readFileSync(
			path.resolve(process.cwd(), "src/components/layout/HomeDataLayer.astro"),
			"utf8",
		);
		const homeMobile = fs.readFileSync(
			path.resolve(process.cwd(), "src/components/layout/HomeMobile.astro"),
			"utf8",
		);
		expect(homeLayer).toContain("<WeatherWidget />");
		expect(homeMobile).toContain("<WeatherWidget />");
	});

	it("桌面端使用东方弹幕飞出再归位拼合入场动画，并提供减少动态效果回退", () => {
		expect(source).toContain("data-weather-danmaku");
		expect(source).toContain("data-weather-spell");
		expect(source).toContain("setupWeatherDanmakuEnter");
		expect(source).toContain('data-danmaku-state="primed"');
		expect(source).toContain('data-danmaku-state="playing"');
		expect(source).toContain('data-danmaku-state="assembled"');
		expect(source).toContain('data-danmaku-piece="visible"');

		expect(danmakuControllerSource).toContain("scale-sakura");
		expect(danmakuControllerSource).toContain("ofuda-crimson");
		expect(danmakuControllerSource).toContain("butterfly-sakura");
		expect(danmakuControllerSource).toContain("waitForPageLoaderHidden");

		expect(source).not.toContain("weather-widget--enter-from-right");
		expect(source).not.toContain("weather-widget__legacy");
		expect(source).not.toContain("weather-widget__header");
		expect(source).not.toContain("weather-widget__extended");
		expect(source).not.toContain("weather-widget__update");
		expect(source).toContain("prefers-reduced-motion: reduce");
		expect(source).toContain("https://t.alcy.cc/pc");
		expect(source).toContain("https://t.alcy.cc/mp");
	});
});

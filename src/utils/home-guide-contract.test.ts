import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const readSource = (relativePath: string) =>
	fs.readFileSync(path.resolve(relativePath), "utf8");

describe("home guide card structure and layout contracts", () => {
	it("renders the 2x2 expandable guide cards without hash reference lines", () => {
		const source = readSource("src/components/layout/HomeDataLayer.astro");
		const css = readSource("src/styles/components/home-data-layer.css");

		for (const marker of [
			"home-guide-stage",
			"home-guide",
			'card.id === "stats"',
			'card.id === "posts"',
			'card.id === "index"',
			'card.id === "contact"',
			"data-post-deck",
			"data-index-scene",
			"data-guide-pusher",
			"pusher-sanae.webp",
			"pusher-flandre.webp",
			"pusher-sakuya.webp",
			"pusher-kaguya.webp",
			"<WeatherWidget />",
		]) {
			expect(source, marker).toContain(marker);
		}
		expect(source).not.toContain("HomeGuideFrame");
		expect(css).not.toContain(".home-guide__guides");
		expect(css).not.toContain(".g-guide");
	});

	it("uses sakura accents and styles the 4-character pusher entrance", () => {
		const css = readSource("src/styles/components/home-data-layer.css");

		expect(css).toContain("--guide-accent: #ff5c93;");
		expect(css).toContain("--guide-accent: #ff7aa8;");
		expect(css).not.toContain("#b8ff1f");
		expect(css).toContain(".guide-pusher--left");
		expect(css).toContain(".guide-pusher--right");
		expect(css).toContain('.guide-pusher[data-active="true"]');
	});

	it("avoids missing standalone tag/category index routes and handles contact links dynamically", () => {
		const source = readSource("src/components/layout/HomeDataLayer.astro");
		const config = readSource("src/config/homeConfig.ts");

		expect(config).toMatch(/links:\s*\[[\s\S]*\{[\s\S]*url:/);
		expect(source).toContain('url("/archive/")');
		expect(source).not.toContain('url("/categories/")');
		expect(source).not.toContain("getTagIndexUrl");
	});

	it("wires GSAP Flip expansion, pusher entrance, and reduced-motion fallbacks", () => {
		const controller = readSource("src/utils/home-guide-controller.ts");
		const css = readSource("src/styles/components/home-data-layer.css");

		expect(controller).toContain("Flip.from");
		expect(controller).toContain("playPushEntrance");
		expect(controller).toContain("data-guide-pusher");
		expect(css).toContain("prefers-reduced-motion: reduce");
	});
});

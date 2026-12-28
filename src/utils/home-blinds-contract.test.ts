import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

describe("HomeBlinds stage contract", () => {
	it("renders HomeBlinds before the standalone portfolio section", () => {
		const source = fs.readFileSync(
			path.resolve("src/pages/index.astro"),
			"utf8",
		);
		const blindsIndex = source.indexOf("<HomeBlinds />");
		const portfolioIndex = source.indexOf("<HomePortfolioShutter />");

		expect(blindsIndex).toBeGreaterThan(-1);
		expect(portfolioIndex).toBeGreaterThan(blindsIndex);
		expect(source).not.toContain("<HomeDisplayLayer />");
	});

	it("mounts the Act 1 intro with leader-line asides, flock, and ending postcard", () => {
		const blinds = fs.readFileSync(
			path.resolve("src/components/layout/HomeBlinds.astro"),
			"utf8",
		);
		const intro = fs.readFileSync(
			path.resolve("src/components/layout/HomeBlindsIntro.astro"),
			"utf8",
		);
		const scene = fs.readFileSync(
			path.resolve("src/components/layout/HomeBlindsScene.astro"),
			"utf8",
		);
		const fan = fs.readFileSync(
			path.resolve("src/components/layout/HomeBlindsFan.astro"),
			"utf8",
		);

		expect(blinds).toContain("<HomeBlindsIntro");
		expect(blinds).toContain("<HomeBlindsFan />");
		expect(blinds).toContain("data-scenes-window");
		expect(blinds).toContain("data-scenes-flock");
		expect(blinds).toContain("data-journey-postcard");
		expect(blinds).toContain("bindHomeLayer");
		expect(blinds).toContain("teardown: teardownHomeBlinds");
		expect(blinds).not.toContain("data-reveal-glass");
		expect(blinds).not.toContain("data-blinds-entry-shutter");
		expect(blinds).not.toContain("data-scenes-marquee");
		expect(blinds).not.toContain("data-scenes-bubbles");
		expect(blinds).not.toContain("home-portfolio-shutter");
		expect(fan).toContain("data-home-fans");
		expect(fan).toContain("data-fan-sweep");
		expect(fan).toContain("fan-sakura-petal");
		expect(fan).toContain("fan-spirit-butterfly");
		expect(intro).toContain("AGENT_ICON_SVG");
		expect(intro).toContain('skill.icon === "andrsrxn:agent"');
		expect(intro).toContain("home-blinds-intro__leader");
		expect(scene).toContain("data-scene-burn");
		expect(scene).toContain("home-blinds-scene__vignette");
		expect(scene).toContain('mark === "bulb"');
	});

	it("keeps local image references valid and drops obsolete controllers", () => {
		const config = fs.readFileSync(
			path.resolve("src/config/homeConfig.ts"),
			"utf8",
		);
		const controller = fs.readFileSync(
			path.resolve("src/utils/home-blinds-controller.ts"),
			"utf8",
		);

		expect(config).toContain("/assets/images/home-blinds/act2/1-v2.webp");
		expect(config).toContain("scrollDistance: 5200");
		expect(config).not.toContain("marquee:");
		expect(config).not.toContain("bubbleMessages:");
		expect(controller).toContain("REVEAL_SCREENS = 6");
		expect(controller).not.toContain("home-blinds-marquee-controller");
		expect(controller).not.toContain("home-blinds-bubble-controller");
		expect(controller).not.toContain("home-blinds-image-rail-controller");
	});

	it("declares burnCover and sticker fields without legacy marquee or bubble types", () => {
		const types = fs.readFileSync(path.resolve("src/types/config.ts"), "utf8");
		const config = fs.readFileSync(
			path.resolve("src/config/homeConfig.ts"),
			"utf8",
		);

		expect(types).toContain("burnCover?: string");
		expect(types).toContain("sticker?: string");
		expect(types).toContain("date?: string");
		expect(types).not.toContain("HomeBlindsMarqueeConfig");
		expect(types).not.toContain("HomeBlindsBubbleMessage");
		expect(config).toContain('date: "');
	});
});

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

	it("mounts the Act 1 intro, inline agent icon, marquee tapes, and text bubble wall", () => {
		const blinds = fs.readFileSync(
			path.resolve("src/components/layout/HomeBlinds.astro"),
			"utf8",
		);
		const intro = fs.readFileSync(
			path.resolve("src/components/layout/HomeBlindsIntro.astro"),
			"utf8",
		);
		const config = fs.readFileSync(
			path.resolve("src/config/homeConfig.ts"),
			"utf8",
		);

		expect(blinds).toContain("<HomeBlindsIntro");
		expect(blinds).toContain("data-scenes-marquee");
		expect(blinds).toContain("data-scenes-bubbles");
		expect(blinds).toContain("bindHomeLayer");
		expect(blinds).toContain("teardown: teardownHomeBlinds");
		expect(blinds).not.toContain("home-portfolio-shutter");
		expect(intro).toContain("AGENT_ICON_SVG");
		expect(intro).toContain('skill.icon === "andrsrxn:agent"');
		expect(config).toContain("enabled: false");
		expect(config).toContain("marquee:");
		expect(config).toContain("bubbleMessages:");
	});

	it("wires sakura accents and removes legacy marquee images", () => {
		const css = fs.readFileSync(
			path.resolve("src/styles/components/home-blinds.css"),
			"utf8",
		);
		const controller = fs.readFileSync(
			path.resolve("src/utils/home-blinds-controller.ts"),
			"utf8",
		);

		expect(css).toContain("--home-blinds-accent: #ff5c93;");
		expect(css).toContain("--home-blinds-accent: #ff7aa8;");
		expect(controller).toContain("startBlindsMarquee");
		expect(controller).toContain("startBubbleWall");
		expect(controller).toContain("startBlindsImageRail");
	});

	it("declares intro, marquee, and bubble types alongside postcard dates", () => {
		const types = fs.readFileSync(path.resolve("src/types/config.ts"), "utf8");
		const config = fs.readFileSync(
			path.resolve("src/config/homeConfig.ts"),
			"utf8",
		);

		expect(types).toContain("HomeBlindsIntroConfig");
		expect(types).toContain("HomeBlindsMarqueeConfig");
		expect(types).toContain("HomeBlindsBubbleMessage");
		expect(types).toContain("date?: string");
		expect(config).toContain('date: "');
	});
});

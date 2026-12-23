import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { getTimelineOffsetForScrollBoundary } from "./home-display-layer.js";

describe("HomeBlinds controller modules", () => {
	it("exports boot and teardown lifecycle hooks without legacy reveal globals", () => {
		const source = fs.readFileSync(
			path.resolve("src/utils/home-blinds-controller.ts"),
			"utf8",
		);

		expect(source).toContain("export async function bootHomeBlinds");
		expect(source).toContain("export function teardownHomeBlinds");
		expect(source).toContain("collectFlock");
		expect(source).toContain("renderPostcard");
		expect(source).not.toContain("data-reveal-foreground");
	});

	it("synchronizes reveal screen count between controller and stylesheet", () => {
		const controller = fs.readFileSync(
			path.resolve("src/utils/home-blinds-controller.ts"),
			"utf8",
		);
		const css = fs.readFileSync(
			path.resolve("src/styles/components/home-blinds.css"),
			"utf8",
		);

		expect(controller).toContain("const REVEAL_SCREENS = 6;");
		expect(css).toContain("(6 + var(--home-blinds-outro-screens))");
		expect(
			fs.existsSync(
				path.resolve("src/utils/home-blinds-marquee-controller.ts"),
			),
		).toBe(false);
		expect(
			fs.existsSync(path.resolve("src/utils/home-blinds-bubble-controller.ts")),
		).toBe(false);
		expect(
			fs.existsSync(
				path.resolve("src/utils/home-blinds-image-rail-controller.ts"),
			),
		).toBe(false);
	});

	it("maps the HomeBlinds completion boundary into the outer timeline", () => {
		expect(getTimelineOffsetForScrollBoundary(4250, 7000, 8.9)).toBeCloseTo(
			13.7545,
			3,
		);
	});
});

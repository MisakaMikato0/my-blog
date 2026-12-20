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
		expect(source).not.toContain("data-reveal-foreground");
	});

	it("keeps marquee and bubble controllers purely additive and cancellable", () => {
		const marquee = fs.readFileSync(
			path.resolve("src/utils/home-blinds-marquee-controller.ts"),
			"utf8",
		);
		const bubble = fs.readFileSync(
			path.resolve("src/utils/home-blinds-bubble-controller.ts"),
			"utf8",
		);

		expect(marquee).toContain("playbackRate");
		expect(marquee).toContain("destroy");
		expect(bubble).toContain("SIZE_LADDER");
		expect(bubble).toContain("AbortSignal");
	});

	it("maps the HomeBlinds completion boundary into the outer timeline", () => {
		expect(getTimelineOffsetForScrollBoundary(4250, 7000, 8.9)).toBeCloseTo(
			13.7545,
			3,
		);
	});
});

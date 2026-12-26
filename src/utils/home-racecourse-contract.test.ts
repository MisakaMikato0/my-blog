import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { homeConfig } from "@/config/homeConfig";
import {
	computeLaneProgress,
	computeRunnerPose,
	LANE_PROFILES,
	RACE_FINISH_RATIO,
	RACE_GOAL_RATIO,
	RACE_LANE_COUNT,
	RACE_START_RATIO,
	RUNNER_VFX_PROFILES,
} from "./home-racecourse-controller";

describe("Home racecourse motion math", () => {
	it("keeps all 5 runners at the gate before scrolling starts", () => {
		expect(LANE_PROFILES).toHaveLength(RACE_LANE_COUNT);
		for (let i = 0; i < RACE_LANE_COUNT; i += 1) {
			const pose = computeRunnerPose(0, i);
			expect(pose.laneProgress).toBe(0);
			expect(pose.xRatio).toBeCloseTo(RACE_START_RATIO, 4);
			expect(pose.ribbonReveal).toBe(0);
			expect(pose.crossedGoal).toBe(false);
			expect(pose.running).toBe(false);
			expect(pose.bounceY).toBe(0);
		}
	});

	it("staggers starts across lanes and alternates dual-frame sprint poses", () => {
		expect(computeLaneProgress(0.14, 0)).toBeGreaterThan(0);
		expect(computeLaneProgress(0.14, 4)).toBe(0);

		const frames = new Set<"a" | "b">();
		let sawAirborne = false;
		let sawRibbon = false;
		let sawSpurt = false;
		for (let step = 1; step <= 40; step += 1) {
			const pose = computeRunnerPose(step * 0.02, 2);
			frames.add(pose.frame);
			if (pose.bounceY < -1) {
				sawAirborne = true;
				expect(pose.shadowScale).toBeLessThan(1);
			}
			if (pose.ribbonReveal > 0 && pose.ribbonReveal < 1) {
				sawRibbon = true;
			}
			if (pose.spurt) {
				sawSpurt = true;
			}
		}
		expect(frames.has("a")).toBe(true);
		expect(frames.has("b")).toBe(true);
		expect(sawAirborne).toBe(true);
		expect(sawRibbon).toBe(true);
		expect(sawSpurt).toBe(true);
	});

	it("finishes every lane past GOAL with fully unrolled ribbons", () => {
		for (let i = 0; i < RACE_LANE_COUNT; i += 1) {
			const pose = computeRunnerPose(1, i);
			expect(pose.xRatio).toBeCloseTo(RACE_FINISH_RATIO, 4);
			expect(pose.xRatio).toBeGreaterThan(RACE_GOAL_RATIO);
			expect(pose.crossedGoal).toBe(true);
			expect(pose.ribbonReveal).toBe(1);
			expect(pose.running).toBe(false);
		}
	});
});

describe("Home racecourse component and config contract", () => {
	it("preserves protected bio, year-agnostic finale alt, and 5 lane metadata entries", () => {
		expect(homeConfig.bio).toEqual([
			"且视他人之疑目如盏盏鬼火，大胆地去走你的夜路",
		]);
		expect(homeConfig.portfolioShutter.finalImage.alt).toBe(
			"愿你每一天 都闪闪发光",
		);
		expect(homeConfig.portfolioShutter.panels).toHaveLength(5);
		expect(
			homeConfig.portfolioShutter.panels.map((p) => p.characterName),
		).toEqual(["大拓太阳神", "杏目", "东海帝王", "菱曙", "待兼诗歌剧"]);
		for (const panel of homeConfig.portfolioShutter.panels) {
			expect(panel.characterName).toBeTruthy();
			expect(panel.color).toMatch(/^#[0-9a-f]{6}$/i);
			expect(panel.frameA).toMatch(
				/^\/assets\/images\/home-racecourse\/.+\.webp$/,
			);
			expect(panel.frameB).toMatch(
				/^\/assets\/images\/home-racecourse\/.+\.webp$/,
			);
			const frameARel = (panel.frameA ?? "").slice(1);
			const frameBRel = (panel.frameB ?? "").slice(1);
			expect(fs.existsSync(path.resolve("public", frameARel))).toBe(true);
			expect(fs.existsSync(path.resolve("public", frameBRel))).toBe(true);
		}
	});

	it("renders dual-frame slots safely without broken empty img tags and keeps interlude + finale", () => {
		const astro = fs.readFileSync(
			path.resolve("src/components/layout/HomePortfolioShutter.astro"),
			"utf8",
		);
		const css = fs.readFileSync(
			path.resolve("src/styles/components/home-portfolio-shutter.css"),
			"utf8",
		);

		expect(astro).toContain("data-racecourse");
		expect(astro).toContain("data-race-ribbon");
		expect(astro).toContain("data-race-goal");
		expect(astro).toContain("data-race-canvas");
		expect(astro).toContain("hasSprites ?");
		expect(astro).toContain('data-race-sprite="a"');
		expect(astro).toContain('data-race-sprite="b"');
		expect(astro).toContain("chibi-yuyuko.webp");
		expect(astro).toContain("chibi-youmu.webp");
		expect(astro).toContain("data-shutter-interlude");
		expect(astro).toContain("data-shutter-final-foreground");
		expect(astro).not.toContain("data-shutter-final-copy");
		expect(astro).not.toContain("home-portfolio-shutter__rail");

		expect(css).toContain(".home-racecourse");
		expect(css).toContain(
			"@media (max-width: 768px), (prefers-reduced-motion: reduce)",
		);
		expect(css).toContain("z-index: 2;");
		expect(css).toContain("z-index: 3;");
		expect(css).toContain("z-index: 4;");
	});

	it("assigns 5 non-repeating signature VFX archetypes aligned with each Uma Musume runner", () => {
		expect(RUNNER_VFX_PROFILES).toHaveLength(RACE_LANE_COUNT);
		const ids = RUNNER_VFX_PROFILES.map((p) => p.id);
		expect(new Set(ids).size).toBe(RACE_LANE_COUNT);
		expect(ids).toEqual(["helios", "almond", "teio", "akebono", "tannhauser"]);
		expect(RUNNER_VFX_PROFILES.map((p) => p.characterName)).toEqual(
			homeConfig.portfolioShutter.panels.map((p) => p.characterName),
		);

		const controllerSrc = fs.readFileSync(
			path.resolve("src/utils/home-racecourse-controller.ts"),
			"utf8",
		);
		expect(controllerSrc).not.toContain("spawnLightningBolt");
		expect(controllerSrc).not.toContain("drawLightningBolt");
	});
});

import { describe, expect, it } from "vitest";
import {
	advanceStrollerGait,
	COURTYARD_GREETING_TEXT,
	COURTYARD_STROLLERS,
	computeYuyukoWalkState,
	createInitialStrollerGaitState,
	stepStrollerPosition,
} from "@/utils/home-courtyard-motion";

describe("home courtyard motion", () => {
	it("assigns a unique signature gait and particle effect to all 7 Touhou strollers", () => {
		const ids = COURTYARD_STROLLERS.map((s) => s.id);
		expect(ids).toContain("youmu");
		expect(ids).toContain("reimu");
		expect(ids).toContain("alice");
		expect(ids).toContain("cirno");
		expect(ids).toContain("marisa");
		expect(ids).toContain("yukari");
		expect(ids).toContain("remilia");
		expect(new Set(COURTYARD_STROLLERS.map((s) => s.gait)).size).toBe(7);
		expect(new Set(COURTYARD_STROLLERS.map((s) => s.particle)).size).toBe(7);
		for (const item of COURTYARD_STROLLERS) {
			expect(item.minX).toBeLessThan(item.maxX);
			expect(item.initialX).toBeGreaterThanOrEqual(item.minX);
			expect(item.initialX).toBeLessThanOrEqual(item.maxX);
		}
	});

	it("scales Yuyuko monotonically closer with perspective acceleration during scroll", () => {
		const start = computeYuyukoWalkState(0);
		const mid = computeYuyukoWalkState(0.38);
		const near = computeYuyukoWalkState(0.68);
		const arrived = computeYuyukoWalkState(0.8);

		expect(start.activeFrame).toBe("greet");
		expect(mid.scale).toBeGreaterThan(start.scale);
		expect(near.scale).toBeGreaterThan(mid.scale);
		expect(arrived.scale).toBeCloseTo(1, 3);
		expect(arrived.bottomPercent).toBeLessThan(start.bottomPercent);
		expect(arrived.shadowScale).toBeGreaterThan(start.shadowScale);
	});

	it("alternates left and right step frames while walking and reveals greeting text when close", () => {
		const framesSeen = new Set<string>();
		for (let p = 0.08; p <= 0.68; p += 0.04) {
			framesSeen.add(computeYuyukoWalkState(p).activeFrame);
		}
		expect(framesSeen.has("left")).toBe(true);
		expect(framesSeen.has("right")).toBe(true);

		const beforeSpeech = computeYuyukoWalkState(0.5);
		expect(beforeSpeech.speechOpacity).toBe(0);
		expect(beforeSpeech.greetingSlice).toBe("");

		const complete = computeYuyukoWalkState(0.95);
		expect(complete.activeFrame).toBe("greet");
		expect(complete.greetingComplete).toBe(true);
		expect(complete.greetingSlice).toBe(COURTYARD_GREETING_TEXT);
		expect(complete.greetingSlice).toBe("欢迎来到白玉楼呀");
	});

	it("teleports Yukari through her gap portal across her lane", () => {
		const lane = COURTYARD_STROLLERS.find((s) => s.id === "yukari");
		expect(lane).toBeDefined();
		if (!lane) return;
		const state = createInitialStrollerGaitState(lane);
		const modesSeen = new Set<string>();
		for (let i = 0; i < 120; i++) {
			advanceStrollerGait(state, lane, 0.05, false);
			modesSeen.add(state.actionMode);
		}
		expect(modesSeen.has("move")).toBe(true);
		expect(modesSeen.has("gap-out")).toBe(true);
		expect(modesSeen.has("gap-in")).toBe(true);
	});

	it("flies Marisa above ground while Youmu alternates patrol dashes and guard stops", () => {
		const marisa = COURTYARD_STROLLERS.find((s) => s.id === "marisa");
		const youmu = COURTYARD_STROLLERS.find((s) => s.id === "youmu");
		expect(marisa).toBeDefined();
		expect(youmu).toBeDefined();
		if (!marisa || !youmu) return;

		const mState = createInitialStrollerGaitState(marisa);
		for (let i = 0; i < 20; i++)
			advanceStrollerGait(mState, marisa, 0.05, false);
		expect(mState.yOffsetPx).toBeLessThan(-10);

		const yState = createInitialStrollerGaitState(youmu);
		const yModes = new Set<string>();
		let hitMax = false;
		let leftMaxAfterHit = false;
		for (let i = 0; i < 400; i++) {
			advanceStrollerGait(yState, youmu, 0.05, false);
			yModes.add(yState.actionMode);
			if (yState.x >= youmu.maxX - 0.1) hitMax = true;
			if (hitMax && yState.x <= youmu.maxX - 6) leftMaxAfterHit = true;
		}
		expect(yModes.has("move")).toBe(true);
		expect(yModes.has("pause")).toBe(true);
		expect(hitMax).toBe(true);
		// Must leave maxX cleanly instead of double-flipping in place at the edge
		expect(leftMaxAfterHit).toBe(true);
	});

	it("bounces stroller cleanly within lane boundaries", () => {
		const hitRight = stepStrollerPosition(39.9, 1, 10, 0.1, 20, 40);
		expect(hitRight).toEqual({ x: 40, direction: -1 });

		const hitLeft = stepStrollerPosition(20.1, -1, 10, 0.1, 20, 40);
		expect(hitLeft).toEqual({ x: 20, direction: 1 });
	});

	it("keeps central path, stone lanterns, and bottom-right contact card clear while separating ground lanes", () => {
		const byId = new Map(COURTYARD_STROLLERS.map((s) => [s.id, s]));
		const marisa = byId.get("marisa");
		const remilia = byId.get("remilia");
		const yukari = byId.get("yukari");
		const youmu = byId.get("youmu");
		const reimu = byId.get("reimu");
		const alice = byId.get("alice");
		expect(
			marisa && remilia && yukari && youmu && reimu && alice,
		).toBeDefined();
		if (!marisa || !remilia || !yukari || !youmu || !reimu || !alice) return;

		// Aerial flyers cruise high above foreground lanterns & bottom-right contact card
		expect(marisa.baseBottomPercent).toBeGreaterThanOrEqual(30);
		expect(remilia.baseBottomPercent).toBeGreaterThanOrEqual(26);
		expect(remilia.maxX).toBeLessThanOrEqual(90.5);

		// Central flagstone approach (42%..58%) stays reserved for Yuyuko
		for (const lane of COURTYARD_STROLLERS) {
			const onLeft = lane.maxX <= 42;
			const onRight = lane.minX >= 58;
			expect(onLeft || onRight).toBe(true);
		}

		// Adjacent same-side foreground walkers have non-overlapping X territories
		expect(yukari.maxX).toBeLessThan(youmu.minX);
		expect(reimu.maxX).toBeLessThan(alice.minX);
	});

	it("drives 2.5D perspective depth, Yuyuko weight-shift sway, and signature accents", () => {
		// Yuyuko sways gently laterally mid-walk and centers back to 0 when greeting
		const walking = computeYuyukoWalkState(0.35);
		const arrived = computeYuyukoWalkState(0.82);
		expect(Math.abs(walking.lateralOffsetPx)).toBeGreaterThan(0.1);
		expect(arrived.lateralOffsetPx).toBe(0);

		// Cirno fires landing frost accents during her 3-beat hops
		const cirno = COURTYARD_STROLLERS.find((s) => s.id === "cirno");
		expect(cirno).toBeDefined();
		if (!cirno) return;
		const cState = createInitialStrollerGaitState(cirno);
		let frostLandings = 0;
		for (let i = 0; i < 80; i++) {
			advanceStrollerGait(cState, cirno, 0.04, false);
			if (cState.emitAccent) frostLandings++;
		}
		expect(frostLandings).toBeGreaterThanOrEqual(2);

		// Reimu drifts smoothly in a Lissajous figure-8 without exceeding her lane bounds
		const reimu = COURTYARD_STROLLERS.find((s) => s.id === "reimu");
		expect(reimu).toBeDefined();
		if (!reimu) return;
		const rState = createInitialStrollerGaitState(reimu);
		for (let i = 0; i < 160; i++) {
			advanceStrollerGait(rState, reimu, 0.05, false);
			expect(rState.x).toBeGreaterThanOrEqual(reimu.minX - 0.01);
			expect(rState.x).toBeLessThanOrEqual(reimu.maxX + 0.01);
		}
	});
});

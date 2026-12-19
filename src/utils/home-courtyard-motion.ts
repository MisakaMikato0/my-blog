export const COURTYARD_GREETING_TEXT = "欢迎来到白玉楼呀";

export const COURTYARD_TIMELINE = {
	walkStart: 0.04,
	walkEnd: 0.72,
	speechFadeStart: 0.69,
	speechStart: 0.73,
	speechFull: 0.89,
	totalSteps: 12,
	farZ: 3.0,
	nearZ: 1.0,
} as const;

export type YuyukoFrame = "left" | "right" | "greet";

export type StrollerGait =
	| "patrol" // Youmu: brisk patrol sprints, sudden disciplined guard stops
	| "gap-teleport" // Yukari: regal glide + opens violet gap & teleports across lane
	| "fairy-hop" // Cirno: double-hop skips + fluttering mid-air showoff wobble
	| "broom-fly" // Marisa: low swooping broom flight with forward lean & banked turns
	| "shrine-float" // Reimu: lazy effortless figure-8 floating drift
	| "waltz-read" // Alice: poised waltz steps + pauses reading her grimoire
	| "bat-glide"; // Remilia: aristocratic bat-wing dive-and-soar hover

export type ParticleKind =
	| "star" // Marisa golden starlight
	| "snow" // Cirno icy crystal snowflake
	| "wind" // Youmu mint dash puff
	| "petal-glow" // Reimu shrine crimson-white spark
	| "magic" // Alice cyan-gold dust mote
	| "mist" // Remilia crimson twilight wisp
	| "gap-spark"; // Yukari violet gap sparkle

export type YuyukoWalkState = {
	progress: number;
	walkProgress: number;
	depthRatio: number;
	scale: number;
	bottomPercent: number;
	activeFrame: YuyukoFrame;
	bobY: number;
	swayDeg: number;
	tiltXDeg: number;
	shadowScale: number;
	shadowOpacity: number;
	crowdPartFactor: number;
	bgScale: number;
	bgOffsetYPercent: number;
	bgBlurPx: number;
	uiFadeOpacity: number;
	speechOpacity: number;
	speechScale: number;
	revealedChars: number;
	greetingSlice: string;
	greetingComplete: boolean;
};

function clamp01(value: number) {
	if (!Number.isFinite(value)) return 0;
	return Math.min(1, Math.max(0, value));
}

function smoothstep(t: number) {
	const x = clamp01(t);
	return x * x * (3 - 2 * x);
}

export function computeYuyukoWalkState(
	rawProgress: number,
	greetingText: string = COURTYARD_GREETING_TEXT,
): YuyukoWalkState {
	const progress = clamp01(rawProgress);
	const {
		walkStart,
		walkEnd,
		speechFadeStart,
		speechStart,
		speechFull,
		totalSteps,
		farZ,
		nearZ,
	} = COURTYARD_TIMELINE;

	const walkProgress = clamp01((progress - walkStart) / (walkEnd - walkStart));
	const easedWalk = smoothstep(walkProgress);

	// True projective depth curve (1/z) so Yuyuko accelerates visually as she approaches
	const z = farZ - (farZ - nearZ) * easedWalk;
	const invFar = 1 / farZ;
	const invNear = 1 / nearZ;
	const depthRatio = clamp01((1 / z - invFar) / (invNear - invFar));

	const scale = 0.28 + depthRatio * 0.72;
	const bottomPercent = 28 - depthRatio * 24;

	const isWalking =
		progress >= walkStart + 0.01 && progress < walkEnd && walkProgress < 1;
	const stepIndex = Math.min(
		totalSteps - 1,
		Math.floor(walkProgress * totalSteps),
	);
	const stepPhase = walkProgress * totalSteps * Math.PI;
	const activeFrame: YuyukoFrame = !isWalking
		? "greet"
		: stepIndex % 2 === 0
			? "left"
			: "right";

	const bobEnvelope = isWalking
		? Math.sin(Math.min(1, walkProgress) * Math.PI) * 0.35 + 0.65
		: 0;
	const bobY =
		-Math.abs(Math.sin(stepPhase)) *
		(13 * (0.4 + 0.6 * depthRatio)) *
		bobEnvelope;
	const swayDeg = isWalking ? Math.sin(stepPhase) * 2.4 : 0;
	const tiltXDeg = isWalking ? (1 - easedWalk) * 3.2 : 0;

	const shadowScale = 0.42 + depthRatio * 0.68;
	const shadowOpacity = 0.24 + depthRatio * 0.22;

	// Other strolling chibis gently part toward the sides as Yuyuko approaches center
	const crowdPartFactor = smoothstep((progress - 0.05) / 0.42);

	const bgScale = 1 + depthRatio * 0.16;
	const bgOffsetYPercent = depthRatio * 3.2;
	const bgBlurPx = smoothstep((progress - 0.46) / 0.38) * 2.8;

	const uiFadeOpacity = 1 - smoothstep((progress - 0.06) / 0.26);

	const speechOpacity = clamp01((progress - speechFadeStart) / 0.07);
	const speechScale = 0.86 + smoothstep(speechOpacity) * 0.14;
	const speechProgress = clamp01(
		(progress - speechStart) / (speechFull - speechStart),
	);
	const revealedChars = Math.round(speechProgress * greetingText.length);
	const greetingSlice = greetingText.slice(0, revealedChars);
	const greetingComplete = revealedChars >= greetingText.length;

	return {
		progress,
		walkProgress,
		depthRatio,
		scale,
		bottomPercent,
		activeFrame,
		bobY,
		swayDeg,
		tiltXDeg,
		shadowScale,
		shadowOpacity,
		crowdPartFactor,
		bgScale,
		bgOffsetYPercent,
		bgBlurPx,
		uiFadeOpacity,
		speechOpacity,
		speechScale,
		revealedChars,
		greetingSlice,
		greetingComplete,
	};
}

export type CourtyardStrollerLane = {
	id: string;
	name: string;
	gait: StrollerGait;
	particle: ParticleKind;
	image: string;
	minX: number;
	maxX: number;
	initialX: number;
	baseBottomPercent: number;
	depthScale: number;
	speed: number;
	direction: 1 | -1;
	naturalFacing: 1 | -1;
	hopHeight: number;
	hopFreq: number;
	partDirection: -1 | 1;
	zIndex: number;
	phaseOffset: number;
	line: string;
};

export const COURTYARD_STROLLERS: readonly CourtyardStrollerLane[] = [
	{
		id: "youmu",
		name: "魂魄妖梦",
		gait: "patrol",
		particle: "wind",
		image: "/assets/images/home-courtyard/youmu.webp",
		minX: 25,
		maxX: 43,
		initialX: 34,
		baseBottomPercent: 21,
		depthScale: 0.86,
		speed: 4.4,
		direction: 1,
		naturalFacing: 1,
		hopHeight: 8,
		hopFreq: 8.6,
		partDirection: -1,
		zIndex: 8,
		phaseOffset: 0.4,
		line: "幽幽子大人，庭院巡逻完毕！",
	},
	{
		id: "yukari",
		name: "八云紫",
		gait: "gap-teleport",
		particle: "gap-spark",
		image: "/assets/images/home-courtyard/yukari.webp",
		minX: 11,
		maxX: 27,
		initialX: 19,
		baseBottomPercent: 18,
		depthScale: 0.9,
		speed: 1.55,
		direction: 1,
		naturalFacing: -1,
		hopHeight: 5,
		hopFreq: 2.3,
		partDirection: -1,
		zIndex: 9,
		phaseOffset: 1.7,
		line: "隙间这边看樱花更方便呢～",
	},
	{
		id: "cirno",
		name: "琪露诺",
		gait: "fairy-hop",
		particle: "snow",
		image: "/assets/images/home-courtyard/cirno.webp",
		minX: 18,
		maxX: 36,
		initialX: 24,
		baseBottomPercent: 27,
		depthScale: 0.72,
		speed: 3.4,
		direction: 1,
		naturalFacing: -1,
		hopHeight: 15,
		hopFreq: 7.4,
		partDirection: -1,
		zIndex: 6,
		phaseOffset: 2.3,
		line: "咱才是最强的妖精！",
	},
	{
		id: "marisa",
		name: "雾雨魔理沙",
		gait: "broom-fly",
		particle: "star",
		image: "/assets/images/home-courtyard/marisa.webp",
		minX: 5,
		maxX: 24,
		initialX: 12,
		baseBottomPercent: 10,
		depthScale: 1.0,
		speed: 5.2,
		direction: 1,
		naturalFacing: -1,
		hopHeight: 18,
		hopFreq: 2.8,
		partDirection: -1,
		zIndex: 11,
		phaseOffset: 3.1,
		line: "借走一点樱花不算偷吧 DA☆ZE",
	},
	{
		id: "reimu",
		name: "博丽灵梦",
		gait: "shrine-float",
		particle: "petal-glow",
		image: "/assets/images/home-courtyard/reimu.webp",
		minX: 59,
		maxX: 78,
		initialX: 68,
		baseBottomPercent: 22,
		depthScale: 0.84,
		speed: 1.9,
		direction: -1,
		naturalFacing: -1,
		hopHeight: 11,
		hopFreq: 1.9,
		partDirection: 1,
		zIndex: 8,
		phaseOffset: 0.9,
		line: "漂着看花最省力了",
	},
	{
		id: "alice",
		name: "爱丽丝",
		gait: "waltz-read",
		particle: "magic",
		image: "/assets/images/home-courtyard/alice.webp",
		minX: 66,
		maxX: 84,
		initialX: 75,
		baseBottomPercent: 14,
		depthScale: 0.95,
		speed: 1.75,
		direction: -1,
		naturalFacing: -1,
		hopHeight: 4.5,
		hopFreq: 4.4,
		partDirection: 1,
		zIndex: 10,
		phaseOffset: 4.0,
		line: "上海人偶也喜欢这里的风呢",
	},
	{
		id: "remilia",
		name: "蕾米莉亚",
		gait: "bat-glide",
		particle: "mist",
		image: "/assets/images/home-courtyard/remilia.webp",
		minX: 74,
		maxX: 93,
		initialX: 85,
		baseBottomPercent: 11,
		depthScale: 0.96,
		speed: 3.1,
		direction: -1,
		naturalFacing: -1,
		hopHeight: 16,
		hopFreq: 2.2,
		partDirection: 1,
		zIndex: 11,
		phaseOffset: 5.2,
		line: "真是个不错的黄昏庭院",
	},
] as const;

export type StrollerGaitState = {
	x: number;
	direction: 1 | -1;
	phase: number;
	actionTimer: number;
	actionMode: "move" | "pause" | "gap-out" | "gap-in";
	gapOriginX: number;
	gapTargetX: number;
	gapPortalScale: number;
	particleCooldown: number;
	emitParticle: boolean;
	yOffsetPx: number;
	tiltDeg: number;
	scaleXMul: number;
	scaleYMul: number;
	opacityMul: number;
	shadowScaleMul: number;
};

export function createInitialStrollerGaitState(
	lane: CourtyardStrollerLane,
): StrollerGaitState {
	return {
		x: lane.initialX,
		direction: lane.direction,
		phase: lane.phaseOffset,
		actionTimer:
			lane.gait === "gap-teleport" ? 2.6 : 1.8 + (lane.phaseOffset % 1.4),
		actionMode: "move",
		gapOriginX: lane.initialX,
		gapTargetX: lane.initialX,
		gapPortalScale: 0,
		particleCooldown: 0.12,
		emitParticle: false,
		yOffsetPx: 0,
		tiltDeg: 0,
		scaleXMul: 1,
		scaleYMul: 1,
		opacityMul: 1,
		shadowScaleMul: 1,
	};
}

export function stepStrollerPosition(
	currentX: number,
	direction: 1 | -1,
	speed: number,
	dtSeconds: number,
	minX: number,
	maxX: number,
): { x: number; direction: 1 | -1 } {
	const safeDt = Math.max(
		0,
		Math.min(0.1, Number.isFinite(dtSeconds) ? dtSeconds : 0),
	);
	let nextX = currentX + direction * speed * safeDt;
	let nextDir: 1 | -1 = direction;

	if (nextX <= minX) {
		nextX = minX;
		nextDir = 1;
	} else if (nextX >= maxX) {
		nextX = maxX;
		nextDir = -1;
	}

	return { x: nextX, direction: nextDir };
}

export function advanceStrollerGait(
	state: StrollerGaitState,
	lane: CourtyardStrollerLane,
	rawDt: number,
	frozen: boolean,
): StrollerGaitState {
	const dt = Math.max(0, Math.min(0.06, Number.isFinite(rawDt) ? rawDt : 0));
	state.emitParticle = false;
	state.particleCooldown -= dt;

	if (frozen) {
		state.gapPortalScale = Math.max(0, state.gapPortalScale - dt * 3);
		state.opacityMul = Math.min(1, state.opacityMul + dt * 4);
		state.yOffsetPx *= 0.9;
		state.tiltDeg *= 0.9;
		state.scaleXMul = 1;
		state.scaleYMul = 1;
		state.shadowScaleMul = 1;
		return state;
	}

	state.phase += dt * lane.hopFreq;
	state.actionTimer -= dt;

	const emitEvery = (interval: number) => {
		if (state.particleCooldown <= 0) {
			state.emitParticle = true;
			state.particleCooldown = interval;
		}
	};

	switch (lane.gait) {
		case "patrol": {
			// Youmu: disciplined brisk patrol dashes with crisp guard stops looking around
			if (state.actionMode === "pause") {
				if (state.actionTimer <= 0) {
					state.actionMode = "move";
					state.actionTimer = 1.6 + Math.abs(Math.sin(state.phase)) * 1.1;
					if (state.x <= lane.minX + 0.5) {
						state.direction = 1;
					} else if (state.x >= lane.maxX - 0.5) {
						state.direction = -1;
					} else {
						state.direction = state.direction === 1 ? -1 : 1;
					}
				}
				state.yOffsetPx = Math.sin(state.phase * 0.35) * -1.8;
				state.tiltDeg = Math.sin(state.phase * 0.4) * 1.2;
				state.scaleXMul = 1;
				state.scaleYMul = 1 + Math.sin(state.phase * 0.35) * 0.018;
				state.shadowScaleMul = 1;
				state.opacityMul = 1;
			} else {
				const stepped = stepStrollerPosition(
					state.x,
					state.direction,
					lane.speed,
					dt,
					lane.minX,
					lane.maxX,
				);
				const hitEdge = stepped.direction !== state.direction;
				state.x = stepped.x;
				state.direction = stepped.direction;
				if (hitEdge || state.actionTimer <= 0) {
					state.actionMode = "pause";
					state.actionTimer = 1.35;
					state.scaleXMul = 1.06;
					state.scaleYMul = 0.94;
				} else {
					const stride = Math.abs(Math.sin(state.phase));
					state.yOffsetPx = -stride * lane.hopHeight;
					// Forward martial dash lean
					state.tiltDeg = 8.5 * state.direction + Math.sin(state.phase) * 2.5;
					state.scaleYMul = 1 - Math.max(0, 0.25 - stride) * 0.2;
					state.scaleXMul = 1 / Math.sqrt(state.scaleYMul);
					state.shadowScaleMul = 1 - stride * 0.24;
					emitEvery(0.16);
				}
				state.opacityMul = 1;
			}
			break;
		}

		case "gap-teleport": {
			// Yukari: regal glide, opens violet gap portal, slips inside & emerges across lane
			if (state.actionMode === "gap-out") {
				const t = clamp01(1 - state.actionTimer / 0.55);
				state.gapPortalScale = Math.min(1, t * 1.45);
				state.opacityMul = Math.max(0, 1 - t * 1.15);
				state.scaleXMul = 1 - t * 0.55;
				state.scaleYMul = 1 + t * 0.14;
				state.yOffsetPx = -10 - Math.sin(state.phase) * 3;
				state.tiltDeg = Math.sin(t * Math.PI) * 8;
				state.shadowScaleMul = 0.55 * (1 - t * 0.6);
				emitEvery(0.09);
				if (state.actionTimer <= 0) {
					state.x = state.gapTargetX;
					state.direction = state.direction === 1 ? -1 : 1;
					state.actionMode = "gap-in";
					state.actionTimer = 0.55;
				}
			} else if (state.actionMode === "gap-in") {
				const t = clamp01(1 - state.actionTimer / 0.55);
				state.gapPortalScale = Math.max(0, 1 - Math.max(0, t - 0.35) / 0.65);
				state.opacityMul = smoothstep(t);
				state.scaleXMul = 0.45 + smoothstep(t) * 0.55;
				state.scaleYMul = 1.14 - smoothstep(t) * 0.14;
				state.yOffsetPx = -10 - Math.sin(state.phase) * 3;
				state.tiltDeg = (1 - t) * -6;
				state.shadowScaleMul = 0.25 + smoothstep(t) * 0.55;
				emitEvery(0.09);
				if (state.actionTimer <= 0) {
					state.actionMode = "move";
					state.actionTimer = 2.8;
					state.gapPortalScale = 0;
				}
			} else {
				const stepped = stepStrollerPosition(
					state.x,
					state.direction,
					lane.speed,
					dt,
					lane.minX,
					lane.maxX,
				);
				state.x = stepped.x;
				state.direction = stepped.direction;
				state.gapPortalScale = 0;
				state.opacityMul = 1;
				// Effortless fan-gliding float
				state.yOffsetPx = -(9 + Math.sin(state.phase) * 5.5);
				state.tiltDeg = Math.sin(state.phase * 0.7) * 2.2;
				state.scaleXMul = 1;
				state.scaleYMul = 1;
				state.shadowScaleMul = 0.76 - Math.sin(state.phase) * 0.08;
				emitEvery(0.55);
				if (state.actionTimer <= 0) {
					const span = lane.maxX - lane.minX;
					state.gapOriginX = state.x;
					state.gapTargetX =
						state.x < lane.minX + span * 0.5
							? lane.maxX - 1.5
							: lane.minX + 1.5;
					state.actionMode = "gap-out";
					state.actionTimer = 0.55;
				}
			}
			break;
		}

		case "fairy-hop": {
			// Cirno: bouncy double-hops + playful mid-air fluttering showoff hover
			if (state.actionMode === "pause") {
				const wobble = Math.sin(state.phase * 1.9);
				state.yOffsetPx = -(22 + Math.sin(state.phase * 0.9) * 5);
				state.tiltDeg = wobble * 9.5;
				state.scaleXMul = 1 + Math.abs(wobble) * 0.05;
				state.scaleYMul = 1 - Math.abs(wobble) * 0.04;
				state.shadowScaleMul = 0.58;
				state.opacityMul = 1;
				emitEvery(0.11);
				if (state.actionTimer <= 0) {
					state.actionMode = "move";
					state.actionTimer = 2.0;
				}
			} else {
				const stepped = stepStrollerPosition(
					state.x,
					state.direction,
					lane.speed,
					dt,
					lane.minX,
					lane.maxX,
				);
				state.x = stepped.x;
				state.direction = stepped.direction;
				// Energetic asymmetric double-hop wave
				const hop = Math.abs(Math.sin(state.phase));
				const boost = Math.pow(hop, 0.72);
				state.yOffsetPx = -(boost * lane.hopHeight);
				state.tiltDeg = Math.sin(state.phase) * 7.5;
				state.scaleYMul = 1 + (boost - 0.5) * 0.14;
				state.scaleXMul = 1 / Math.sqrt(state.scaleYMul);
				state.shadowScaleMul = 0.95 - boost * 0.38;
				state.opacityMul = 1;
				emitEvery(0.14);
				if (state.actionTimer <= 0) {
					state.actionMode = "pause";
					state.actionTimer = 1.25;
				}
			}
			break;
		}

		case "broom-fly": {
			// Marisa: swooping broomstick flight hovering high off ground with forward banking lean
			const speedWave = 0.75 + 0.45 * Math.sin(state.phase * 0.85);
			const stepped = stepStrollerPosition(
				state.x,
				state.direction,
				lane.speed * speedWave,
				dt,
				lane.minX,
				lane.maxX,
			);
			const turning = stepped.direction !== state.direction;
			state.x = stepped.x;
			state.direction = stepped.direction;
			// Swoops between 14px and 38px above the flagstones
			const altitude = 26 + Math.sin(state.phase * 1.15) * 12;
			state.yOffsetPx = -altitude;
			state.tiltDeg =
				11.5 * state.direction + Math.cos(state.phase * 1.15) * 6.5;
			state.scaleXMul = turning ? 0.9 : 1.02;
			state.scaleYMul = turning ? 1.06 : 0.98;
			state.shadowScaleMul = Math.max(0.42, 0.82 - altitude / 95);
			state.opacityMul = 1;
			emitEvery(0.08);
			break;
		}

		case "shrine-float": {
			// Reimu: serene carefree figure-8 low float (zero heavy footsteps)
			const driftSpeed = 0.65 + 0.35 * Math.cos(state.phase * 0.6);
			const stepped = stepStrollerPosition(
				state.x,
				state.direction,
				lane.speed * driftSpeed,
				dt,
				lane.minX,
				lane.maxX,
			);
			state.x = stepped.x;
			state.direction = stepped.direction;
			const altitude = 18 + Math.sin(state.phase * 1.2) * 8;
			state.yOffsetPx = -altitude;
			state.tiltDeg = Math.sin(state.phase * 0.8) * 3.8 + state.direction * 2.5;
			state.scaleXMul = 1;
			state.scaleYMul = 1;
			state.shadowScaleMul = 0.72 - Math.sin(state.phase * 1.2) * 0.14;
			state.opacityMul = 1;
			emitEvery(0.28);
			break;
		}

		case "waltz-read": {
			// Alice: poised tiny waltz steps, stops gracefully to read her grimoire
			if (state.actionMode === "pause") {
				state.yOffsetPx = -Math.abs(Math.sin(state.phase * 0.35)) * 2.5;
				state.tiltDeg = Math.sin(state.phase * 0.4) * 1.4;
				state.scaleXMul = 1;
				state.scaleYMul = 1 + Math.sin(state.phase * 0.5) * 0.015;
				state.shadowScaleMul = 0.98;
				state.opacityMul = 1;
				emitEvery(0.22);
				if (state.actionTimer <= 0) {
					state.actionMode = "move";
					state.actionTimer = 2.4;
				}
			} else {
				const stepped = stepStrollerPosition(
					state.x,
					state.direction,
					lane.speed,
					dt,
					lane.minX,
					lane.maxX,
				);
				state.x = stepped.x;
				state.direction = stepped.direction;
				// Gentle rhythmic triple-feel waltz sway
				const step = Math.abs(Math.sin(state.phase));
				state.yOffsetPx = -step * lane.hopHeight;
				state.tiltDeg = Math.sin(state.phase * 0.5) * 2.8;
				state.scaleXMul = 1;
				state.scaleYMul = 1;
				state.shadowScaleMul = 0.96 - step * 0.08;
				state.opacityMul = 1;
				emitEvery(0.24);
				if (state.actionTimer <= 0) {
					state.actionMode = "pause";
					state.actionTimer = 1.8;
				}
			}
			break;
		}

		case "bat-glide": {
			// Remilia: dramatic aristocratic swooping dive & soar hover
			const wave = Math.sin(state.phase);
			const soarFactor = 0.8 + 0.5 * Math.max(0, -wave);
			const stepped = stepStrollerPosition(
				state.x,
				state.direction,
				lane.speed * soarFactor,
				dt,
				lane.minX,
				lane.maxX,
			);
			state.x = stepped.x;
			state.direction = stepped.direction;
			const altitude = 16 + Math.pow((wave + 1) * 0.5, 1.4) * 26;
			state.yOffsetPx = -altitude;
			state.tiltDeg = 7.5 * state.direction + Math.cos(state.phase) * 7.2;
			state.scaleXMul = 1 + Math.max(0, wave) * 0.04;
			state.scaleYMul = 1 - Math.max(0, wave) * 0.02;
			state.shadowScaleMul = Math.max(0.42, 0.86 - altitude / 88);
			state.opacityMul = 1;
			emitEvery(0.14);
			break;
		}
	}

	return state;
}

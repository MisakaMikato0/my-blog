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
	| "patrol" // Youmu: diagonal path-edge patrol dashes, alert mid-pause look-around
	| "gap-teleport" // Yukari: regal fan-glide + diagonal depth gap teleportation
	| "fairy-hop" // Cirno: 3-beat double-hop-leap + mid-air showoff hover + landing frost
	| "broom-fly" // Marisa: elevated parabolic broom flight with smooth banked turns
	| "shrine-float" // Reimu: true Lissajous figure-8 weightless drift
	| "waltz-read" // Alice: 3/4 waltz sway + poised grimoire reading pause
	| "bat-glide"; // Remilia: elevated aristocratic night-sky dive, soar & hover

export type ParticleKind =
	| "stardust" // Marisa 八卦炉五色星屑 + 迷你魔炮
	| "ice-crystal" // Cirno ⑨ 六花冰晶 + 落地冰霜环
	| "half-phantom" // Youmu 半灵丝带尾迹 + 楼观剑气弧
	| "ofuda" // Reimu 双阴阳玉环绕 + 博丽御札
	| "doll-thread" // Alice 操偶金丝 + 七色魔导阵
	| "bat" // Remilia 夜蝠群 + 绯红夜雾 + 冈格尼尔
	| "gap-ribbon"; // Yukari 境界紫隙碎片 + 红结微芒

export type YuyukoWalkState = {
	progress: number;
	walkProgress: number;
	depthRatio: number;
	scale: number;
	bottomPercent: number;
	activeFrame: YuyukoFrame;
	stepIndex: number;
	lateralOffsetPx: number;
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
	const strideWave = Math.sin(stepPhase);
	const lateralWave = Math.sin(walkProgress * (totalSteps * 0.5) * Math.PI * 2);
	const activeFrame: YuyukoFrame = !isWalking
		? "greet"
		: stepIndex % 2 === 0
			? "left"
			: "right";

	// Smooth fade-in at walk start and soft landing settle right around walkEnd
	const edgeTaper =
		smoothstep(walkProgress / 0.08) * smoothstep((1 - walkProgress) / 0.1);
	const bobEnvelope = isWalking
		? (Math.sin(Math.min(1, walkProgress) * Math.PI) * 0.35 + 0.65) *
			(0.35 + 0.65 * edgeTaper)
		: 0;

	// Gentle settle dip when coming to a stop at walkEnd (0.71 -> 0.77)
	const settleT = clamp01((progress - (walkEnd - 0.01)) / 0.065);
	const settleDip =
		progress >= walkEnd - 0.01 && progress < walkEnd + 0.06
			? Math.sin(settleT * Math.PI) * 4.2
			: 0;

	const bobY =
		-Math.abs(strideWave) * (12.5 * (0.4 + 0.6 * depthRatio)) * bobEnvelope +
		settleDip;
	const lateralOffsetPx = isWalking
		? lateralWave * (2.2 + depthRatio * 5.2) * edgeTaper
		: 0;
	const swayDeg = isWalking ? lateralWave * 2.1 * edgeTaper : 0;
	const tiltXDeg = isWalking ? (1 - easedWalk) * 2.8 * edgeTaper : 0;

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
		stepIndex,
		lateralOffsetPx,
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
	/** 当角色从 minX 移向 maxX 时，沿着庭院透视斜线的景深高度偏移（%） */
	depthSlopePercent: number;
	depthScale: number;
	speed: number;
	direction: 1 | -1;
	naturalFacing: 1 | -1;
	hopHeight: number;
	hopFreq: number;
	partDirection: -1 | 1;
	/** 幽幽子走近时向两侧礼让的最大横向退避幅度（%），内圈大、外圈小，绝不出界 */
	partSpan: number;
	zIndex: number;
	phaseOffset: number;
	line: string;
};

/**
 * 7 位东方庭院访客的独立立体领地编排：
 * - 左上回廊檐下空中：魔理沙（避开左上标题、左前石灯笼与左下悬浮按钮）
 * - 左后樱树远中景草坪：琪露诺（高 bottom、小 scale，与前排完全分层）
 * - 左回廊前庭：八云紫（廊前近景 ↔ 樱下中景对角隙间跃迁）
 * - 中央参道左缘斜线：妖梦（沿石板路斜边往返巡逻护卫）
 * - 中央参道右缘半空：灵梦（与妖梦对称，∞ 字失重悠闲漂浮）
 * - 右回廊前庭：爱丽丝（三拍华尔兹 + 驻足读魔导书，避开右下联系卡）
 * - 右上樱枝与檐下空中：蕾米莉亚（高于石灯笼与右下 B 站联系卡片，优雅夜空滑翔）
 */
export const COURTYARD_STROLLERS: readonly CourtyardStrollerLane[] = [
	{
		id: "youmu",
		name: "魂魄妖梦",
		gait: "patrol",
		particle: "half-phantom",
		image: "/assets/images/home-courtyard/youmu.webp",
		minX: 33.0,
		maxX: 41.8,
		initialX: 37.0,
		baseBottomPercent: 19.0,
		depthSlopePercent: 4.2,
		depthScale: 0.85,
		speed: 4.2,
		direction: 1,
		naturalFacing: 1,
		hopHeight: 7.5,
		hopFreq: 8.6,
		partDirection: -1,
		partSpan: 11.5,
		zIndex: 9,
		phaseOffset: 0.4,
		line: "幽幽子大人，参道巡逻完毕！",
	},
	{
		id: "yukari",
		name: "八云紫",
		gait: "gap-teleport",
		particle: "gap-ribbon",
		image: "/assets/images/home-courtyard/yukari.webp",
		minX: 12.5,
		maxX: 20.5,
		initialX: 16.0,
		baseBottomPercent: 14.8,
		depthSlopePercent: 4.0,
		depthScale: 0.9,
		speed: 1.45,
		direction: 1,
		naturalFacing: -1,
		hopHeight: 4.5,
		hopFreq: 2.2,
		partDirection: -1,
		partSpan: 5.0,
		zIndex: 10,
		phaseOffset: 1.7,
		line: "隙间这边看夜樱更方便呢～",
	},
	{
		id: "cirno",
		name: "琪露诺",
		gait: "fairy-hop",
		particle: "ice-crystal",
		image: "/assets/images/home-courtyard/cirno.webp",
		minX: 23.0,
		maxX: 30.5,
		initialX: 26.5,
		baseBottomPercent: 27.5,
		depthSlopePercent: 1.6,
		depthScale: 0.7,
		speed: 3.0,
		direction: 1,
		naturalFacing: -1,
		hopHeight: 14,
		hopFreq: 7.2,
		partDirection: -1,
		partSpan: 8.5,
		zIndex: 6,
		phaseOffset: 2.3,
		line: "咱才是最强的冰之妖精！",
	},
	{
		id: "marisa",
		name: "雾雨魔理沙",
		gait: "broom-fly",
		particle: "stardust",
		image: "/assets/images/home-courtyard/marisa.webp",
		minX: 7.5,
		maxX: 21.5,
		initialX: 13.5,
		baseBottomPercent: 38.5,
		depthSlopePercent: -2.0,
		depthScale: 0.78,
		speed: 4.6,
		direction: 1,
		naturalFacing: -1,
		hopHeight: 18,
		hopFreq: 2.6,
		partDirection: -1,
		partSpan: 4.0,
		zIndex: 12,
		phaseOffset: 3.1,
		line: "借走一点夜樱不算偷吧 DA☆ZE",
	},
	{
		id: "reimu",
		name: "博丽灵梦",
		gait: "shrine-float",
		particle: "ofuda",
		image: "/assets/images/home-courtyard/reimu.webp",
		minX: 58.0,
		maxX: 65.2,
		initialX: 61.6,
		baseBottomPercent: 26.5,
		depthSlopePercent: -2.4,
		depthScale: 0.8,
		speed: 1.8,
		direction: -1,
		naturalFacing: -1,
		hopHeight: 10,
		hopFreq: 2.0,
		partDirection: 1,
		partSpan: 11.5,
		zIndex: 8,
		phaseOffset: 0.9,
		line: "漂着赏樱最省力了～",
	},
	{
		id: "alice",
		name: "爱丽丝",
		gait: "waltz-read",
		particle: "doll-thread",
		image: "/assets/images/home-courtyard/alice.webp",
		minX: 71.5,
		maxX: 80.5,
		initialX: 76.0,
		baseBottomPercent: 14.8,
		depthSlopePercent: -2.4,
		depthScale: 0.92,
		speed: 1.65,
		direction: -1,
		naturalFacing: -1,
		hopHeight: 4.5,
		hopFreq: 4.2,
		partDirection: 1,
		partSpan: 6.5,
		zIndex: 10,
		phaseOffset: 4.0,
		line: "上海人偶也喜欢白玉楼的晚风呢",
	},
	{
		id: "remilia",
		name: "蕾米莉亚",
		gait: "bat-glide",
		particle: "bat",
		image: "/assets/images/home-courtyard/remilia.webp",
		minX: 81.5,
		maxX: 90.0,
		initialX: 85.8,
		baseBottomPercent: 31.5,
		depthSlopePercent: -1.8,
		depthScale: 0.76,
		speed: 2.8,
		direction: -1,
		naturalFacing: -1,
		hopHeight: 15,
		hopFreq: 2.2,
		partDirection: 1,
		partSpan: 4.0,
		zIndex: 11,
		phaseOffset: 5.2,
		line: "真是优雅的冥界月夜呢",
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
	/** 关键动作节点触发的专属特效信号（剑气斩击、落地冰环、展开魔导阵、隙间迸发） */
	emitAccent: boolean;
	/** 相对于 baseBottomPercent 的 2.5D 景深高度动态偏移（%） */
	bottomOffsetPercent: number;
	/** 随 2.5D 远近自动调整的透视缩放倍率 */
	depthScaleMul: number;
	yOffsetPx: number;
	tiltDeg: number;
	scaleXMul: number;
	scaleYMul: number;
	opacityMul: number;
	shadowScaleMul: number;
	subStepFlag: boolean;
};

export function createInitialStrollerGaitState(
	lane: CourtyardStrollerLane,
): StrollerGaitState {
	const span = Math.max(0.1, lane.maxX - lane.minX);
	const ratio = clamp01((lane.initialX - lane.minX) / span);
	const bottomOffsetPercent = (ratio - 0.5) * lane.depthSlopePercent;
	return {
		x: lane.initialX,
		direction: lane.direction,
		phase: lane.phaseOffset,
		actionTimer:
			lane.gait === "gap-teleport" ? 2.5 : 1.8 + (lane.phaseOffset % 1.4),
		actionMode: "move",
		gapOriginX: lane.initialX,
		gapTargetX: lane.initialX,
		gapPortalScale: 0,
		particleCooldown: 0.12,
		emitParticle: false,
		emitAccent: false,
		bottomOffsetPercent,
		depthScaleMul: 1 - bottomOffsetPercent * 0.018,
		yOffsetPx: 0,
		tiltDeg: 0,
		scaleXMul: 1,
		scaleYMul: 1,
		opacityMul: 1,
		shadowScaleMul: 1,
		subStepFlag: false,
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

/** 靠近领地两端时平滑减速，避免撞墙式生硬折返（仍保证能触达边界）。 */
function edgeEaseFactor(x: number, minX: number, maxX: number, minMul = 0.42) {
	const span = Math.max(1, maxX - minX);
	const norm = clamp01((x - minX) / span);
	const edgeDist = Math.min(norm, 1 - norm) / 0.22;
	return minMul + (1 - minMul) * smoothstep(edgeDist);
}

function updatePerspectiveDepth(
	state: StrollerGaitState,
	lane: CourtyardStrollerLane,
	extraBottomPercent = 0,
) {
	const span = Math.max(0.1, lane.maxX - lane.minX);
	const ratio = clamp01((state.x - lane.minX) / span);
	const offset = (ratio - 0.5) * lane.depthSlopePercent + extraBottomPercent;
	state.bottomOffsetPercent = offset;
	// 越往远处（bottom 越高），角色透视略微缩小；越往近处略微放大
	state.depthScaleMul = Math.max(0.86, Math.min(1.12, 1 - offset * 0.018));
}

export function advanceStrollerGait(
	state: StrollerGaitState,
	lane: CourtyardStrollerLane,
	rawDt: number,
	frozen: boolean,
): StrollerGaitState {
	const dt = Math.max(0, Math.min(0.06, Number.isFinite(rawDt) ? rawDt : 0));
	state.emitParticle = false;
	state.emitAccent = false;
	state.particleCooldown -= dt;

	if (frozen) {
		state.phase += dt * 1.8;
		state.gapPortalScale = Math.max(0, state.gapPortalScale - dt * 3.2);
		state.opacityMul = Math.min(1, state.opacityMul + dt * 4);
		// 迎宾驻足时保持轻柔的悬浮/呼吸姿态，而不是僵死在半空倾斜角
		const floatIdle =
			lane.gait === "broom-fly" ||
			lane.gait === "bat-glide" ||
			lane.gait === "shrine-float"
				? -16 + Math.sin(state.phase) * 3.5
				: Math.sin(state.phase) * -1.5;
		state.yOffsetPx += (floatIdle - state.yOffsetPx) * Math.min(1, dt * 6);
		state.tiltDeg *= 0.12 ** dt;
		state.scaleXMul += (1 - state.scaleXMul) * Math.min(1, dt * 8);
		state.scaleYMul += (1 - state.scaleYMul) * Math.min(1, dt * 8);
		state.shadowScaleMul += (0.88 - state.shadowScaleMul) * Math.min(1, dt * 6);
		return state;
	}

	const prevPhase = state.phase;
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
			// Youmu: 沿参道左缘斜线疾走巡逻 → 利落驻足警觉张望（回头一瞥再转回）→ 拔刀剑气起步走完全程
			if (state.actionMode === "pause") {
				const atEdge = state.x <= lane.minX + 0.6 || state.x >= lane.maxX - 0.6;
				// 中途驻足时：0.88s 回头警觉一瞥，0.32s 转回原巡逻方向继续前进
				if (!atEdge) {
					if (
						!state.subStepFlag &&
						state.actionTimer < 0.88 &&
						state.actionTimer >= 0.32
					) {
						state.subStepFlag = true;
						state.direction = state.direction === 1 ? -1 : 1;
					} else if (state.subStepFlag && state.actionTimer < 0.32) {
						state.subStepFlag = false;
						state.direction = state.direction === 1 ? -1 : 1;
					}
				}
				if (state.actionTimer <= 0) {
					if (state.subStepFlag) {
						state.subStepFlag = false;
						state.direction = state.direction === 1 ? -1 : 1;
					}
					state.actionMode = "move";
					state.actionTimer = 1.65 + Math.abs(Math.sin(state.phase)) * 0.85;
					if (state.x <= lane.minX + 0.6) {
						state.direction = 1;
					} else if (state.x >= lane.maxX - 0.6) {
						state.direction = -1;
					}
					state.emitAccent = true; // 起步拔刀剑气弧
				}
				state.yOffsetPx = Math.sin(state.phase * 0.35) * -1.6;
				state.tiltDeg = Math.sin(state.phase * 0.4) * 1.1;
				state.scaleXMul += (1 - state.scaleXMul) * Math.min(1, dt * 10);
				state.scaleYMul = 1 + Math.sin(state.phase * 0.35) * 0.018;
				state.shadowScaleMul = 1;
				state.opacityMul = 1;
			} else {
				const ease = edgeEaseFactor(state.x, lane.minX, lane.maxX, 0.55);
				const stepped = stepStrollerPosition(
					state.x,
					state.direction,
					lane.speed * ease,
					dt,
					lane.minX,
					lane.maxX,
				);
				const hitEdge = stepped.direction !== state.direction;
				state.x = stepped.x;
				state.direction = stepped.direction;
				if (hitEdge || state.actionTimer <= 0) {
					state.actionMode = "pause";
					state.subStepFlag = false;
					state.actionTimer = 1.25;
					state.scaleXMul = 1.06;
					state.scaleYMul = 0.94;
					state.emitAccent = true; // 急停收刀剑气弧
				} else {
					const stride = Math.abs(Math.sin(state.phase));
					state.yOffsetPx = -stride * lane.hopHeight;
					state.tiltDeg =
						7.2 * state.direction * ease + Math.sin(state.phase) * 2.2;
					state.scaleYMul = 1 - Math.max(0, 0.25 - stride) * 0.18;
					state.scaleXMul = 1 / Math.sqrt(state.scaleYMul);
					state.shadowScaleMul = 1 - stride * 0.22;
					emitEvery(0.18);
				}
				state.opacityMul = 1;
			}
			updatePerspectiveDepth(state, lane);
			break;
		}

		case "gap-teleport": {
			// Yukari: 执扇从容浮游 + 对角景深隙间迁跃（近廊 <-> 远樱）
			if (state.actionMode === "gap-out") {
				const t = clamp01(1 - state.actionTimer / 0.55);
				state.gapPortalScale = Math.min(1, t * 1.45);
				state.opacityMul = Math.max(0, 1 - t * 1.15);
				state.scaleXMul = 1 - t * 0.55;
				state.scaleYMul = 1 + t * 0.14;
				state.yOffsetPx = -10 - Math.sin(state.phase) * 3;
				state.tiltDeg = Math.sin(t * Math.PI) * 7;
				state.shadowScaleMul = 0.55 * (1 - t * 0.6);
				emitEvery(0.08);
				if (state.actionTimer <= 0) {
					state.x = state.gapTargetX;
					state.direction = state.x > (lane.minX + lane.maxX) * 0.5 ? -1 : 1;
					state.actionMode = "gap-in";
					state.actionTimer = 0.55;
					state.emitAccent = true;
				}
			} else if (state.actionMode === "gap-in") {
				const t = clamp01(1 - state.actionTimer / 0.55);
				state.gapPortalScale = Math.max(0, 1 - Math.max(0, t - 0.35) / 0.65);
				state.opacityMul = smoothstep(t);
				state.scaleXMul = 0.45 + smoothstep(t) * 0.55;
				state.scaleYMul = 1.14 - smoothstep(t) * 0.14;
				state.yOffsetPx = -10 - Math.sin(state.phase) * 3;
				state.tiltDeg = (1 - t) * -5;
				state.shadowScaleMul = 0.25 + smoothstep(t) * 0.55;
				emitEvery(0.08);
				if (state.actionTimer <= 0) {
					state.actionMode = "move";
					state.actionTimer = 2.9;
					state.gapPortalScale = 0;
				}
			} else {
				const ease = edgeEaseFactor(state.x, lane.minX, lane.maxX, 0.45);
				const stepped = stepStrollerPosition(
					state.x,
					state.direction,
					lane.speed * ease,
					dt,
					lane.minX,
					lane.maxX,
				);
				state.x = stepped.x;
				state.direction = stepped.direction;
				state.gapPortalScale = 0;
				state.opacityMul = 1;
				state.yOffsetPx = -(9 + Math.sin(state.phase) * 5.2);
				state.tiltDeg = Math.sin(state.phase * 0.7) * 2.0;
				state.scaleXMul = 1;
				state.scaleYMul = 1;
				state.shadowScaleMul = 0.76 - Math.sin(state.phase) * 0.08;
				emitEvery(0.48);
				if (state.actionTimer <= 0) {
					const span = lane.maxX - lane.minX;
					state.gapOriginX = state.x;
					state.gapTargetX =
						state.x < lane.minX + span * 0.5
							? lane.maxX - 1.0
							: lane.minX + 1.0;
					state.actionMode = "gap-out";
					state.actionTimer = 0.55;
					state.emitAccent = true;
				}
			}
			updatePerspectiveDepth(state, lane);
			break;
		}

		case "fairy-hop": {
			// Cirno: 「小跳-小跳-大欢跃」三拍妖精蹦跳 + 悬空叉腰得意晃脑 + 落地凝霜触发
			if (state.actionMode === "pause") {
				const wobble = Math.sin(state.phase * 1.85);
				state.yOffsetPx = -(21 + Math.sin(state.phase * 0.9) * 4.5);
				state.tiltDeg = wobble * 8.5;
				state.scaleXMul = 1 + Math.abs(wobble) * 0.045;
				state.scaleYMul = 1 - Math.abs(wobble) * 0.035;
				state.shadowScaleMul = 0.56;
				state.opacityMul = 1;
				emitEvery(0.13);
				if (state.actionTimer <= 0) {
					state.actionMode = "move";
					state.actionTimer = 2.15;
				}
			} else {
				const ease = edgeEaseFactor(state.x, lane.minX, lane.maxX, 0.5);
				const stepped = stepStrollerPosition(
					state.x,
					state.direction,
					lane.speed * ease,
					dt,
					lane.minX,
					lane.maxX,
				);
				state.x = stepped.x;
				state.direction = stepped.direction;
				// 三拍子：第 3 拍跳得更高（1, 1, 1.38）
				const hopIdx = Math.floor(state.phase / Math.PI);
				const prevHopIdx = Math.floor(prevPhase / Math.PI);
				if (hopIdx !== prevHopIdx) {
					state.emitAccent = true; // 精确在脚尖落地瞬间凝结冰霜环！
				}
				const amp = hopIdx % 3 === 2 ? 1.32 : 0.88;
				const hop = Math.abs(Math.sin(state.phase));
				const boost = hop ** 0.75 * amp;
				state.yOffsetPx = -(boost * lane.hopHeight);
				state.tiltDeg = Math.sin(state.phase) * 6.8;
				state.scaleYMul = 1 + (Math.min(1.2, boost) - 0.5) * 0.13;
				state.scaleXMul = 1 / Math.sqrt(state.scaleYMul);
				state.shadowScaleMul = Math.max(0.45, 0.95 - boost * 0.34);
				state.opacityMul = 1;
				emitEvery(0.16);
				if (state.actionTimer <= 0) {
					state.actionMode = "pause";
					state.actionTimer = 1.25;
				}
			}
			updatePerspectiveDepth(state, lane, Math.sin(state.phase * 0.32) * 1.1);
			break;
		}

		case "broom-fly": {
			// Marisa: 回廊檐下抛物俯冲弧线巡航（中段低掠加速，两端拉升压弯转向）
			const span = Math.max(1, lane.maxX - lane.minX);
			const norm = clamp01((state.x - lane.minX) / span); // 0..1
			// 中段 (norm=0.5) 速度最快，两端拉升减速转弯
			const arch = Math.sin(norm * Math.PI); // 0 at ends, 1 at center
			const speedMul = 0.48 + 0.72 * arch;
			const stepped = stepStrollerPosition(
				state.x,
				state.direction,
				lane.speed * speedMul,
				dt,
				lane.minX,
				lane.maxX,
			);
			const turning = stepped.direction !== state.direction;
			state.x = stepped.x;
			state.direction = stepped.direction;
			if (turning) state.emitAccent = true;
			// 两端拉升至 36px，中段俯冲至 16px，叠加柔和呼吸波
			const swoopAltitude =
				16 + (1 - arch) * 20 + Math.sin(state.phase * 1.1) * 4.5;
			state.yOffsetPx = -swoopAltitude;
			// 俯冲前倾角随速度变化，转弯时收平
			const bank = (0.35 + 0.65 * arch) * 10.5 * state.direction;
			state.tiltDeg = bank + Math.cos(state.phase * 1.1) * 3.8;
			state.scaleXMul = turning ? 0.92 : 1.02;
			state.scaleYMul = turning ? 1.05 : 0.98;
			state.shadowScaleMul = Math.max(0.35, 0.74 - swoopAltitude / 100);
			state.opacityMul = 1;
			emitEvery(0.075);
			updatePerspectiveDepth(state, lane, (1 - arch) * 1.4);
			break;
		}

		case "shrine-float": {
			// Reimu: 真·∞字（Lissajous）无重力漂浮，两端正弦自然缓停折返，绝不生硬撞墙
			const midX = (lane.minX + lane.maxX) * 0.5;
			const halfSpan = (lane.maxX - lane.minX) * 0.5;
			const omega = (lane.speed / Math.max(1, halfSpan)) * 0.32;
			const prevSin = Math.sin(prevPhase * omega);
			const curSin = Math.sin(state.phase * omega);
			const velCos = Math.cos(state.phase * omega);
			state.x = midX + curSin * halfSpan;
			if (Math.abs(velCos) > 0.08) {
				state.direction = velCos >= 0 ? 1 : -1;
			}
			if (Math.sign(prevSin) !== Math.sign(curSin)) {
				state.emitAccent = true;
			}
			// ∞ 字二倍频纵向漂浮（x 过中心时上下交错）
			const figure8Y = Math.sin(state.phase * omega * 2) * 9.5;
			const altitude = 19 + figure8Y;
			state.yOffsetPx = -altitude;
			state.tiltDeg = velCos * 3.2 + Math.cos(state.phase * omega * 2) * 2.4;
			state.scaleXMul = 1;
			state.scaleYMul = 1;
			state.shadowScaleMul = 0.7 - figure8Y * 0.012;
			state.opacityMul = 1;
			emitEvery(0.26);
			updatePerspectiveDepth(state, lane, Math.cos(state.phase * omega) * 1.2);
			break;
		}

		case "waltz-read": {
			// Alice: 优雅 3/4 拍华尔兹漫步 + 驻足微倾翻阅魔导书（展开七色魔导阵）
			if (state.actionMode === "pause") {
				state.yOffsetPx = -Math.abs(Math.sin(state.phase * 0.35)) * 2.2;
				// 读书时微微低头前倾
				state.tiltDeg =
					state.direction * 2.2 + Math.sin(state.phase * 0.45) * 1.1;
				state.scaleXMul = 1;
				state.scaleYMul = 1 + Math.sin(state.phase * 0.5) * 0.014;
				state.shadowScaleMul = 0.98;
				state.opacityMul = 1;
				emitEvery(0.2);
				if (state.actionTimer <= 0) {
					state.actionMode = "move";
					state.actionTimer = 2.5;
				}
			} else {
				const ease = edgeEaseFactor(state.x, lane.minX, lane.maxX, 0.48);
				// 三拍华尔兹律动：第 1 拍迈步起伏较大，2、3 拍轻盈滑步
				const beat = (state.phase / Math.PI) % 3;
				const waltzVel = beat < 1 ? 1.18 : 0.86;
				const stepped = stepStrollerPosition(
					state.x,
					state.direction,
					lane.speed * ease * waltzVel,
					dt,
					lane.minX,
					lane.maxX,
				);
				state.x = stepped.x;
				state.direction = stepped.direction;
				const stepAmp = beat < 1 ? 1.15 : 0.65;
				const step = Math.abs(Math.sin(state.phase)) * stepAmp;
				state.yOffsetPx = -step * lane.hopHeight;
				state.tiltDeg = Math.sin(state.phase * 0.5) * 2.6;
				state.scaleXMul = 1;
				state.scaleYMul = 1;
				state.shadowScaleMul = 0.96 - step * 0.07;
				state.opacityMul = 1;
				emitEvery(0.24);
				if (state.actionTimer <= 0) {
					state.actionMode = "pause";
					state.actionTimer = 1.95;
					state.emitAccent = true; // 驻足翻开魔导书瞬间
				}
			}
			updatePerspectiveDepth(state, lane);
			break;
		}

		case "bat-glide": {
			// Remilia: 右上夜空贵族俯冲与振翅攀升滑翔 + 高点短暂悬停俯瞰庭院
			const ease = edgeEaseFactor(state.x, lane.minX, lane.maxX, 0.45);
			const wave = Math.sin(state.phase);
			// 俯冲（wave < 0）更快，攀升到高点（wave > 0.7）优雅悬停慢滑
			const soarFactor = wave > 0.72 ? 0.42 : 0.78 + 0.52 * Math.max(0, -wave);
			const stepped = stepStrollerPosition(
				state.x,
				state.direction,
				lane.speed * ease * soarFactor,
				dt,
				lane.minX,
				lane.maxX,
			);
			const turning = stepped.direction !== state.direction;
			state.x = stepped.x;
			state.direction = stepped.direction;
			if (turning) state.emitAccent = true;
			const altitude = 16 + ((wave + 1) * 0.5) ** 1.35 * 24;
			state.yOffsetPx = -altitude;
			state.tiltDeg =
				6.2 * state.direction * ease + Math.cos(state.phase) * 5.8;
			state.scaleXMul = 1 + Math.max(0, wave) * 0.04;
			state.scaleYMul = 1 - Math.max(0, wave) * 0.02;
			state.shadowScaleMul = Math.max(0.36, 0.8 - altitude / 92);
			state.opacityMul = 1;
			emitEvery(0.14);
			updatePerspectiveDepth(state, lane, Math.sin(state.phase * 0.5) * 1.1);
			break;
		}
	}

	return state;
}

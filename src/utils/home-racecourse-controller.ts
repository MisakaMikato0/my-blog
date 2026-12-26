export const RACE_LANE_COUNT = 5;
export const RACE_START_RATIO = 0.048;
export const RACE_GOAL_RATIO = 0.84;
export const RACE_FINISH_RATIO = 0.91;
export const RACE_RIBBON_START_RATIO = 0.008;
export const RACE_RIBBON_MAX_RATIO = 0.822;

export type RaceLaneProfile = {
	start: number;
	end: number;
	strides: number;
	bounceAmp: number;
	surgeMode: "front" | "steady" | "closer" | "bouncy" | "sweep";
};

export const LANE_PROFILES: readonly RaceLaneProfile[] = [
	{ start: 0.0, end: 0.62, strides: 13, bounceAmp: 12, surgeMode: "front" },
	{ start: 0.07, end: 0.71, strides: 14, bounceAmp: 11, surgeMode: "steady" },
	{ start: 0.15, end: 0.76, strides: 15, bounceAmp: 14, surgeMode: "closer" },
	{ start: 0.1, end: 0.81, strides: 14, bounceAmp: 13, surgeMode: "bouncy" },
	{ start: 0.19, end: 0.88, strides: 13, bounceAmp: 11, surgeMode: "sweep" },
];

export type RunnerArchetype =
	| "helios" // 大拓太阳神：太阳耀斑 + DJ 律动频谱 + 霓虹音符 ♪♫
	| "almond" // 杏目：九冠王室蓝紫丝带流光 + 切面蓝钻棱晶 + 杏眼星芒
	| "teio" // 东海帝王：不死鸟赤金火羽双翼 + 帝王舞步踏地金环 + 飘旋凤凰羽
	| "akebono" // 菱曙：Buono☆ 草莓苏打泡泡 + 八角金平糖 + 亮面爱心 ♥
	| "tannhauser"; // 待兼诗歌剧：えいえいむん！螺旋破风涡流 + 推进箭头 » + 四叶幸运草 🍀

export type RunnerVfxProfile = {
	id: RunnerArchetype;
	characterName: string;
	primary: string;
	secondary: string;
	accent: string;
	palette: readonly string[];
};

/** 5 位赛马娘各自独立的原作固有技能视觉档案（零重复特效） */
export const RUNNER_VFX_PROFILES: readonly RunnerVfxProfile[] = [
	{
		id: "helios",
		characterName: "大拓太阳神",
		primary: "#38bdf8",
		secondary: "#f43f5e",
		accent: "#facc15",
		palette: ["#22d3ee", "#ff5c93", "#facc15", "#a855f7", "#ffffff"],
	},
	{
		id: "almond",
		characterName: "杏目",
		primary: "#60a5fa",
		secondary: "#a78bfa",
		accent: "#f8fafc",
		palette: ["#93c5fd", "#c4b5fd", "#e0f2fe", "#f9a8d4", "#fde68a"],
	},
	{
		id: "teio",
		characterName: "东海帝王",
		primary: "#ef4444",
		secondary: "#f59e0b",
		accent: "#fef08a",
		palette: ["#ef4444", "#fb923c", "#facc15", "#fef08a", "#38bdf8"],
	},
	{
		id: "akebono",
		characterName: "菱曙",
		primary: "#ff85b3",
		secondary: "#38bdf8",
		accent: "#fde047",
		palette: ["#ff8fab", "#7dd3fc", "#fde047", "#a7f3d0", "#f9a8d4"],
	},
	{
		id: "tannhauser",
		characterName: "待兼诗歌剧",
		primary: "#2563eb",
		secondary: "#34d399",
		accent: "#fbbf24",
		palette: ["#34d399", "#60a5fa", "#fbbf24", "#ffffff", "#fb7185"],
	},
];

export type RunnerPose = {
	laneProgress: number;
	xRatio: number;
	ribbonReveal: number;
	bounceY: number;
	tiltDeg: number;
	shadowScale: number;
	frame: "a" | "b";
	crossedGoal: boolean;
	running: boolean;
	spurt: boolean;
};

type LaneRuntime = {
	index: number;
	lane: HTMLElement;
	track: HTMLElement;
	runner: HTMLElement;
	body: HTMLElement;
	shadow: HTMLElement | null;
	ribbon: HTMLElement | null;
	ribbonTip: HTMLElement | null;
	color: string;
	vfx: RunnerVfxProfile;
	trackLeft: number;
	trackTop: number;
	trackWidth: number;
	trackHeight: number;
	runnerWidth: number;
	runnerHeight: number;
	goalScreenX: number;
	currentX: number;
	currentCenterY: number;
	currentFootY: number;
	bounceY: number;
	laneProgress: number;
	running: boolean;
	spurt: boolean;
	prevXRatio: number;
	prevFrame: "a" | "b";
	prevSpurt: boolean;
	crossedGoal: boolean;
};

type ParticleKind =
	| "petal" // 赛场飘落樱瓣
	| "dust" // 草地尘雾
	| "turf" // 飞溅草叶
	| "music-note" // 大拓太阳神：霓虹音符 ♪ / ♫
	| "rave-prism" // 大拓太阳神：派对霓虹三角激光棱片
	| "diamond-gem" // 杏目：九冠切面蓝钻棱晶
	| "crown-flare" // 杏目：皇冠/杏眼十字星芒盛放
	| "phoenix-feather" // 东海帝王：不死鸟赤金羽毛
	| "teio-step-ring" // 东海帝王：帝王舞步踏地金环
	| "konpeito" // 菱曙：八角彩色金平糖
	| "sweet-heart" // 菱曙：亮面甜心 ♥
	| "sugar-bubble" // 菱曙：草莓苏打光泽泡泡
	| "lucky-clover" // 待兼诗歌剧：四叶幸运草 🍀
	| "mun-star" // 待兼诗歌剧：热血空心漫画星 ☆
	| "spirit-chevron"; // 待兼诗歌剧：「えいえいむん！」破风推进V字箭 »

type Particle = {
	kind: ParticleKind;
	x: number;
	y: number;
	vx: number;
	vy: number;
	size: number;
	height: number;
	alpha: number;
	life: number;
	maxLife: number;
	rot: number;
	vRot: number;
	color: string;
	secondaryColor: string;
	gravity: number;
	variant: number;
};

const TAU = Math.PI * 2;

function clamp01(value: number): number {
	if (!Number.isFinite(value)) return 0;
	if (value <= 0) return 0;
	if (value >= 1) return 1;
	return value;
}

function easeLane(t: number, mode: RaceLaneProfile["surgeMode"]): number {
	switch (mode) {
		case "front":
			return 1 - (1 - t) * (1 - t) * (1 - 0.18 * t);
		case "steady":
			return t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
		case "closer":
			return t * t * (2.6 - 1.6 * t);
		case "bouncy":
			return t + Math.sin(t * Math.PI * 2) * 0.032 * (1 - t);
		case "sweep":
			return 1 - (1 - t) ** 2.35;
	}
}

export function computeLaneProgress(
	raceProgress: number,
	laneIndex: number,
): number {
	const profile =
		LANE_PROFILES[Math.max(0, Math.min(LANE_PROFILES.length - 1, laneIndex))];
	const raw =
		(clamp01(raceProgress) - profile.start) / (profile.end - profile.start);
	return clamp01(raw);
}

export function computeRunnerPose(
	raceProgress: number,
	laneIndex: number,
): RunnerPose {
	const profile =
		LANE_PROFILES[Math.max(0, Math.min(LANE_PROFILES.length - 1, laneIndex))];
	const laneProgress = computeLaneProgress(raceProgress, laneIndex);
	const eased = clamp01(easeLane(laneProgress, profile.surgeMode));
	const xRatio =
		RACE_START_RATIO + eased * (RACE_FINISH_RATIO - RACE_START_RATIO);
	const crossedGoal = xRatio >= RACE_GOAL_RATIO;
	const running = laneProgress > 0.005 && laneProgress < 0.995;
	const spurt = laneProgress >= 0.5 && laneProgress < 0.995;

	const stridePhase = laneProgress * profile.strides;
	const frame: "a" | "b" = Math.floor(stridePhase * 2) % 2 === 0 ? "a" : "b";

	const settleFactor = laneProgress > 0.94 ? (1 - laneProgress) / 0.06 : 1;
	const rawBounce = Math.abs(Math.sin(stridePhase * Math.PI));
	const bounceY = running ? -rawBounce * profile.bounceAmp * settleFactor : 0;

	const baseLean = running ? 5.2 * settleFactor : crossedGoal ? -1.5 : 0;
	const strideLean = running
		? Math.sin(stridePhase * Math.PI * 2) * 2.6 * settleFactor
		: 0;
	const tiltDeg = Number((baseLean + strideLean).toFixed(2));

	const shadowScale = Number(
		Math.max(0.62, 1 - Math.abs(bounceY) / (profile.bounceAmp * 2.8)).toFixed(
			3,
		),
	);

	const ribbonSpan = RACE_RIBBON_MAX_RATIO - RACE_RIBBON_START_RATIO;
	const runnerBackRatio = xRatio - 0.036;
	const ribbonReveal =
		laneProgress <= 0.01
			? 0
			: clamp01((runnerBackRatio - RACE_RIBBON_START_RATIO) / ribbonSpan);

	return {
		laneProgress,
		xRatio,
		ribbonReveal,
		bounceY: Number(bounceY.toFixed(2)),
		tiltDeg,
		shadowScale,
		frame,
		crossedGoal,
		running,
		spurt,
	};
}

export type RacecourseController = {
	measure: () => void;
	update: (raceProgress: number) => void;
	reset: () => void;
	destroy: () => void;
};

const MAX_PARTICLES = 340;
const AMBIENT_SAKURA_TARGET = 12;

// ── 角色专属几何与原作符号绘制函数 ──

/** 大拓太阳神：八分音符 ♪ 与双连音符 ♫ */
function drawMusicNote(
	ctx: CanvasRenderingContext2D,
	r: number,
	beamed: boolean,
	color: string,
) {
	ctx.fillStyle = color;
	ctx.strokeStyle = color;
	ctx.lineCap = "round";
	ctx.lineJoin = "round";
	if (!beamed) {
		ctx.beginPath();
		ctx.ellipse(-r * 0.2, r * 0.45, r * 0.42, r * 0.3, -0.35, 0, TAU);
		ctx.fill();
		ctx.lineWidth = Math.max(1.6, r * 0.2);
		ctx.beginPath();
		ctx.moveTo(r * 0.14, r * 0.4);
		ctx.lineTo(r * 0.14, -r * 0.65);
		ctx.quadraticCurveTo(r * 0.72, -r * 0.42, r * 0.54, 0);
		ctx.stroke();
	} else {
		for (const ox of [-r * 0.48, r * 0.32]) {
			ctx.beginPath();
			ctx.ellipse(ox, r * 0.46, r * 0.34, r * 0.25, -0.32, 0, TAU);
			ctx.fill();
		}
		ctx.lineWidth = Math.max(1.5, r * 0.18);
		ctx.beginPath();
		ctx.moveTo(-r * 0.2, r * 0.42);
		ctx.lineTo(-r * 0.2, -r * 0.52);
		ctx.lineTo(r * 0.6, -r * 0.68);
		ctx.lineTo(r * 0.6, r * 0.38);
		ctx.stroke();
		ctx.lineWidth = Math.max(2.2, r * 0.26);
		ctx.beginPath();
		ctx.moveTo(-r * 0.2, -r * 0.46);
		ctx.lineTo(r * 0.6, -r * 0.62);
		ctx.stroke();
	}
}

/** 杏目：带内部切面折光线的九冠蓝钻棱晶 */
function drawFacetedDiamond(
	ctx: CanvasRenderingContext2D,
	r: number,
	color: string,
	highlight: string,
) {
	ctx.fillStyle = color;
	ctx.beginPath();
	ctx.moveTo(0, -r * 1.25);
	ctx.lineTo(r * 0.78, 0);
	ctx.lineTo(0, r * 1.25);
	ctx.lineTo(-r * 0.78, 0);
	ctx.closePath();
	ctx.fill();

	// 上半切面高光
	ctx.fillStyle = highlight;
	ctx.beginPath();
	ctx.moveTo(0, -r * 1.25);
	ctx.lineTo(r * 0.78, 0);
	ctx.lineTo(0, -r * 0.18);
	ctx.lineTo(-r * 0.35, -r * 0.32);
	ctx.closePath();
	ctx.fill();

	ctx.strokeStyle = "#ffffff";
	ctx.lineWidth = 0.9;
	ctx.strokeRect(-r * 0.22, -r * 0.22, r * 0.44, r * 0.44);
}

/** 杏目：九冠皇冠 + 杏眼十字星芒 */
function drawRoyalCrownFlare(
	ctx: CanvasRenderingContext2D,
	r: number,
	ratio: number,
	color: string,
) {
	const grow = 0.65 + (1 - ratio) * 0.75;
	const s = r * grow;
	// 细长杏眼十字星芒
	ctx.fillStyle = "#ffffff";
	for (let k = 0; k < 2; k++) {
		const len = k === 0 ? s * 1.85 : s * 1.25;
		const w = s * 0.2;
		ctx.beginPath();
		ctx.moveTo(-len, 0);
		ctx.quadraticCurveTo(0, -w, len, 0);
		ctx.quadraticCurveTo(0, w, -len, 0);
		ctx.fill();
		ctx.rotate(Math.PI / 2);
	}
	// 中心微型金色三尖皇冠
	ctx.fillStyle = color;
	const cw = s * 0.56;
	const ch = s * 0.42;
	ctx.beginPath();
	ctx.moveTo(-cw, ch * 0.5);
	ctx.lineTo(-cw * 0.85, -ch * 0.45);
	ctx.lineTo(-cw * 0.32, ch * 0.05);
	ctx.lineTo(0, -ch * 0.75);
	ctx.lineTo(cw * 0.32, ch * 0.05);
	ctx.lineTo(cw * 0.85, -ch * 0.45);
	ctx.lineTo(cw, ch * 0.5);
	ctx.closePath();
	ctx.fill();
}

/** 东海帝王：赤金渐变不死鸟凤凰尾羽 */
function drawPhoenixFeather(
	ctx: CanvasRenderingContext2D,
	r: number,
	baseColor: string,
	tipColor: string,
) {
	const grad = ctx.createLinearGradient(-r, 0, r * 1.2, 0);
	grad.addColorStop(0, baseColor);
	grad.addColorStop(0.65, tipColor);
	grad.addColorStop(1, "#fffbeb");
	ctx.fillStyle = grad;
	ctx.beginPath();
	ctx.moveTo(-r * 1.15, 0);
	ctx.bezierCurveTo(
		-r * 0.4,
		-r * 0.52,
		r * 0.55,
		-r * 0.42,
		r * 1.25,
		-r * 0.06,
	);
	// 羽梢小分叉缺口
	ctx.lineTo(r * 0.82, 0.04 * r);
	ctx.lineTo(r * 1.1, r * 0.16);
	ctx.bezierCurveTo(r * 0.45, r * 0.46, -r * 0.45, r * 0.42, -r * 1.15, 0);
	ctx.fill();

	// 金色羽轴
	ctx.strokeStyle = "#fef9c3";
	ctx.lineWidth = 1.0;
	ctx.beginPath();
	ctx.moveTo(-r * 1.25, 0.04 * r);
	ctx.quadraticCurveTo(0, -r * 0.06, r * 1.05, -r * 0.03);
	ctx.stroke();
}

/** 菱曙：八角立体日式金平糖（Konpeito） */
function drawKonpeito(ctx: CanvasRenderingContext2D, r: number, color: string) {
	ctx.fillStyle = color;
	ctx.beginPath();
	const spikes = 8;
	for (let i = 0; i < spikes * 2; i++) {
		const rr = i % 2 === 0 ? r * 1.08 : r * 0.64;
		const a = (i * Math.PI) / spikes;
		if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
		else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
	}
	ctx.closePath();
	ctx.fill();

	// 糖果圆润高光点
	ctx.fillStyle = "rgba(255, 255, 255, 0.78)";
	ctx.beginPath();
	ctx.arc(-r * 0.24, -r * 0.24, r * 0.24, 0, TAU);
	ctx.fill();
}

/** 菱曙：饱满亮面甜心 ♥ */
function drawSweetHeart(
	ctx: CanvasRenderingContext2D,
	r: number,
	color: string,
) {
	ctx.fillStyle = color;
	ctx.beginPath();
	ctx.moveTo(0, r * 0.85);
	ctx.bezierCurveTo(r * 1.2, r * 0.15, r * 0.95, -r * 0.85, 0, -r * 0.3);
	ctx.bezierCurveTo(-r * 0.95, -r * 0.85, -r * 1.2, r * 0.15, 0, r * 0.85);
	ctx.fill();
	ctx.fillStyle = "rgba(255, 255, 255, 0.75)";
	ctx.beginPath();
	ctx.ellipse(-r * 0.36, -r * 0.26, r * 0.18, r * 0.1, -0.5, 0, TAU);
	ctx.fill();
}

/** 待兼诗歌剧：四叶幸运草 🍀 */
function drawLuckyClover(
	ctx: CanvasRenderingContext2D,
	r: number,
	color: string,
) {
	ctx.fillStyle = color;
	for (let k = 0; k < 4; k++) {
		ctx.save();
		ctx.rotate((k * Math.PI) / 2 + 0.2);
		ctx.beginPath();
		ctx.moveTo(0, 0);
		ctx.bezierCurveTo(-r * 0.55, -r * 0.45, -r * 0.48, -r * 1.05, 0, -r * 0.78);
		ctx.bezierCurveTo(r * 0.48, -r * 1.05, r * 0.55, -r * 0.45, 0, 0);
		ctx.fill();
		ctx.restore();
	}
	ctx.strokeStyle = "#bbf7d0";
	ctx.lineWidth = 1.1;
	ctx.beginPath();
	ctx.moveTo(0, 0);
	ctx.quadraticCurveTo(r * 0.25, r * 0.65, r * 0.52, r * 0.95);
	ctx.stroke();
}

/** 待兼诗歌剧：手绘风空心热血漫画星 ☆ */
function drawHollowMangaStar(
	ctx: CanvasRenderingContext2D,
	r: number,
	color: string,
) {
	ctx.strokeStyle = color;
	ctx.fillStyle = "rgba(255, 255, 255, 0.32)";
	ctx.lineWidth = Math.max(1.6, r * 0.26);
	ctx.lineJoin = "round";
	ctx.beginPath();
	for (let i = 0; i < 10; i++) {
		const rr = i % 2 === 0 ? r : r * 0.46;
		const a = -Math.PI / 2 + (i * Math.PI) / 5;
		if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
		else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
	}
	ctx.closePath();
	ctx.fill();
	ctx.stroke();
}

export function createRacecourseController(
	root: HTMLElement,
): RacecourseController | null {
	const turf = root.querySelector<HTMLElement>("[data-race-turf]");
	const frontRail = root.querySelector<HTMLElement>("[data-race-front-rail]");
	const clouds = root.querySelector<HTMLElement>("[data-race-clouds]");
	const hudBar = root.querySelector<HTMLElement>("[data-race-hud-bar]");
	const hudStatus = root.querySelector<HTMLElement>("[data-race-hud-status]");
	const canvas = root.querySelector<HTMLCanvasElement>("[data-race-canvas]");
	const laneNodes = Array.from(
		root.querySelectorAll<HTMLElement>("[data-race-lane]"),
	);

	if (laneNodes.length === 0) return null;

	const ctx = canvas?.getContext("2d") ?? null;
	const lanes: LaneRuntime[] = laneNodes
		.map((lane, index): LaneRuntime | null => {
			const track = lane.querySelector<HTMLElement>("[data-race-track]");
			const runner = lane.querySelector<HTMLElement>("[data-race-runner]");
			const body = lane.querySelector<HTMLElement>("[data-race-body]");
			if (!track || !runner || !body) return null;
			const vfx = RUNNER_VFX_PROFILES[index % RUNNER_VFX_PROFILES.length];
			runner.dataset.character = vfx.id;
			return {
				index,
				lane,
				track,
				runner,
				body,
				shadow: lane.querySelector<HTMLElement>("[data-race-shadow]"),
				ribbon: lane.querySelector<HTMLElement>("[data-race-ribbon]"),
				ribbonTip: lane.querySelector<HTMLElement>("[data-race-ribbon-tip]"),
				color:
					lane.style.getPropertyValue("--lane-color").trim() || vfx.primary,
				vfx,
				trackLeft: 0,
				trackTop: 0,
				trackWidth: 1,
				trackHeight: 1,
				runnerWidth: 88,
				runnerHeight: 88,
				goalScreenX: 0,
				currentX: 0,
				currentCenterY: 0,
				currentFootY: 0,
				bounceY: 0,
				laneProgress: 0,
				running: false,
				spurt: false,
				prevXRatio: 0,
				prevFrame: "a" as "a" | "b",
				prevSpurt: false,
				crossedGoal: false,
			};
		})
		.filter((item): item is LaneRuntime => item !== null);

	if (lanes.length === 0) return null;

	let canvasW = 0;
	let canvasH = 0;
	let particles: Particle[] = [];
	let idleEmitCooldown = 0;
	let rafId: number | null = null;
	let lastTs = 0;
	let currentProgress = 0;
	let inViewport = true;
	let destroyed = false;

	const visibilityObserver =
		typeof IntersectionObserver !== "undefined"
			? new IntersectionObserver((entries) => {
					inViewport = entries.some((e) => e.isIntersecting);
					if (inViewport && currentProgress > 0.01 && currentProgress < 0.99) {
						ensureLoop();
					}
				})
			: null;
	visibilityObserver?.observe(root);

	function pushParticle(particle: Particle) {
		if (particles.length >= MAX_PARTICLES) {
			particles.shift();
		}
		particles.push(particle);
	}

	function makeParticle(
		kind: ParticleKind,
		x: number,
		y: number,
		overrides: Partial<Particle>,
	): Particle {
		return {
			kind,
			x,
			y,
			vx: 0,
			vy: 0,
			size: 6,
			height: 6,
			alpha: 0.92,
			life: 0,
			maxLife: 0.6,
			rot: 0,
			vRot: 0,
			color: "#ffffff",
			secondaryColor: "#ffffff",
			gravity: 0,
			variant: Math.random(),
			...overrides,
		};
	}

	function seedSakuraPetals() {
		if (!ctx || canvasW <= 0 || canvasH <= 0) return;
		const existing = particles.filter((p) => p.kind === "petal").length;
		for (let i = existing; i < AMBIENT_SAKURA_TARGET; i += 1) {
			pushParticle(
				makeParticle(
					"petal",
					Math.random() * canvasW,
					Math.random() * canvasH,
					{
						vx: -24 - Math.random() * 28,
						vy: 14 + Math.random() * 20,
						size: 5 + Math.random() * 4.5,
						height: 3.5 + Math.random() * 2.5,
						alpha: 0.52 + Math.random() * 0.34,
						maxLife: 12,
						rot: Math.random() * TAU,
						vRot: (Math.random() - 0.5) * 2.2,
						color: Math.random() > 0.35 ? "#ffd1e3" : "#ff98be",
					},
				),
			);
		}
	}

	function spawnHoofDust(x: number, y: number) {
		if (!ctx) return;
		pushParticle(
			makeParticle(
				"dust",
				x + (Math.random() - 0.5) * 10,
				y - 3 + (Math.random() - 0.5) * 5,
				{
					vx: -36 - Math.random() * 42,
					vy: -10 - Math.random() * 22,
					size: 4.5 + Math.random() * 6,
					alpha: 0.55,
					maxLife: 0.38 + Math.random() * 0.22,
					color: Math.random() > 0.3 ? "#f6f0dc" : "#ffffff",
					gravity: 22,
				},
			),
		);
		if (Math.random() > 0.45) {
			pushParticle(
				makeParticle("turf", x, y - 2, {
					vx: -45 - Math.random() * 55,
					vy: -36 - Math.random() * 32,
					size: 4 + Math.random() * 3.5,
					height: 2.2,
					alpha: 0.88,
					maxLife: 0.44 + Math.random() * 0.2,
					rot: Math.random() * Math.PI,
					vRot: (Math.random() - 0.5) * 8,
					color: Math.random() > 0.4 ? "#2f8530" : "#86efac",
					gravity: 170,
				}),
			);
		}
	}

	/** 按角色固有设定发射各自独有的奔跑尾流粒子（5 人 5 套，绝不混用） */
	function spawnCharacterSignatureTrail(
		runtime: LaneRuntime,
		intense: boolean,
	) {
		if (!ctx) return;
		const {
			vfx,
			currentX: cx,
			currentCenterY: cy,
			currentFootY: fy,
			runnerWidth: rw,
		} = runtime;
		const backX = cx - rw * 0.26;
		const pick = () =>
			vfx.palette[Math.floor(Math.random() * vfx.palette.length)];

		switch (vfx.id) {
			case "helios": {
				// 大拓太阳神：派对 DJ 跳跃霓虹音符 ♪/♫
				pushParticle(
					makeParticle(
						"music-note",
						backX + (Math.random() - 0.5) * 24,
						cy + (Math.random() - 0.5) * 44,
						{
							vx: -85 - Math.random() * (intense ? 95 : 55),
							vy: -24 - Math.random() * 34,
							size: (intense ? 8.5 : 7) + Math.random() * 3.5,
							maxLife: 0.65 + Math.random() * 0.3,
							rot: (Math.random() - 0.5) * 0.45,
							vRot: (Math.random() - 0.5) * 2.2,
							color: pick(),
							gravity: 28,
						},
					),
				);
				break;
			}
			case "almond": {
				// 杏目：九冠切面蓝钻棱晶（高贵悬浮滑行，无重力散逸）
				pushParticle(
					makeParticle(
						"diamond-gem",
						backX + (Math.random() - 0.5) * 28,
						cy + (Math.random() - 0.5) * 52,
						{
							vx: -95 - Math.random() * (intense ? 110 : 60),
							vy: (Math.random() - 0.5) * 28,
							size: (intense ? 6.5 : 5.2) + Math.random() * 3.2,
							maxLife: 0.62 + Math.random() * 0.28,
							rot: Math.random() * Math.PI,
							vRot: (Math.random() - 0.5) * 4.5,
							color: Math.random() > 0.35 ? "#60a5fa" : "#c084fc",
							secondaryColor: "#e0f2fe",
						},
					),
				);
				break;
			}
			case "teio": {
				// 东海帝王：不死鸟赤金凤凰尾羽翩然飞旋
				pushParticle(
					makeParticle(
						"phoenix-feather",
						backX + (Math.random() - 0.5) * 22,
						cy + (Math.random() - 0.5) * 46,
						{
							vx: -110 - Math.random() * (intense ? 120 : 65),
							vy: -18 + (Math.random() - 0.5) * 42,
							size: (intense ? 10 : 8.2) + Math.random() * 4,
							maxLife: 0.68 + Math.random() * 0.32,
							rot: Math.PI + (Math.random() - 0.5) * 0.7,
							vRot: (Math.random() - 0.5) * 4.2,
							color: "#ef4444",
							secondaryColor: "#facc15",
							gravity: 18,
						},
					),
				);
				break;
			}
			case "akebono": {
				// 菱曙：八角彩色金平糖 + 草莓甜心 ♥ + 苏打糖果泡泡
				const roll = Math.random();
				const kind: ParticleKind =
					roll < 0.44
						? "konpeito"
						: roll < 0.76
							? "sweet-heart"
							: "sugar-bubble";
				pushParticle(
					makeParticle(
						kind,
						backX + (Math.random() - 0.5) * 26,
						cy + (Math.random() - 0.5) * 48,
						{
							vx: -72 - Math.random() * (intense ? 75 : 45),
							vy:
								kind === "sugar-bubble"
									? -28 - Math.random() * 26
									: -36 - Math.random() * 28,
							size:
								kind === "sugar-bubble"
									? 7 + Math.random() * 6
									: 6 + Math.random() * 3.2,
							maxLife: 0.72 + Math.random() * 0.32,
							rot: (Math.random() - 0.5) * 0.6,
							vRot: kind === "konpeito" ? (Math.random() - 0.5) * 6 : 0,
							color: kind === "sweet-heart" ? "#ff6b9d" : pick(),
							gravity: kind === "sugar-bubble" ? -12 : 68,
						},
					),
				);
				break;
			}
			case "tannhauser": {
				// 待兼诗歌剧：四叶幸运草 🍀 + 空心热血漫画星 ☆ + 破风推进箭头 »
				const roll = Math.random();
				if (intense && roll < 0.32) {
					pushParticle(
						makeParticle(
							"spirit-chevron",
							cx + rw * 0.16,
							cy + (Math.random() - 0.5) * 26,
							{
								vx: -155 - Math.random() * 75,
								vy: 0,
								size: 13 + Math.random() * 5,
								maxLife: 0.36,
								color: Math.random() > 0.4 ? "#fbbf24" : "#60a5fa",
							},
						),
					);
				} else {
					const isClover = roll < 0.68;
					pushParticle(
						makeParticle(
							isClover ? "lucky-clover" : "mun-star",
							backX + (Math.random() - 0.5) * 24,
							(isClover ? cy : fy - 38) + (Math.random() - 0.5) * 38,
							{
								vx: -88 - Math.random() * (intense ? 90 : 50),
								vy: -22 - Math.random() * 32,
								size: (isClover ? 6.8 : 7.4) + Math.random() * 3,
								maxLife: 0.68 + Math.random() * 0.28,
								rot: Math.random() * TAU,
								vRot: (Math.random() - 0.5) * 5.5,
								color: isClover
									? Math.random() > 0.3
										? "#34d399"
										: "#86efac"
									: "#fbbf24",
								gravity: 36,
							},
						),
					);
				}
				break;
			}
		}
	}

	/** 角色切入终盘固有技能（spurt）或冲过终点线（GOAL）时的专属大招爆发！ */
	function spawnCharacterUltimateBurst(runtime: LaneRuntime, atGoal: boolean) {
		if (!ctx) return;
		const ox = atGoal ? runtime.goalScreenX : runtime.currentX;
		const oy = runtime.currentCenterY;
		const count = atGoal ? 18 : 10;

		switch (runtime.vfx.id) {
			case "helios": {
				// 太阳神：派对霓虹激光棱片 + 满天霓虹音符（无圆圈遮挡人物）
				for (let i = 0; i < count; i++) {
					const a = (i / count) * TAU;
					const sp = 95 + Math.random() * 150;
					const isNote = i % 3 !== 0;
					pushParticle(
						makeParticle(isNote ? "music-note" : "rave-prism", ox, oy, {
							vx: Math.cos(a) * sp,
							vy: Math.sin(a) * sp - 24,
							size: isNote
								? 7.5 + Math.random() * 4
								: 6.5 + Math.random() * 3.5,
							maxLife: 0.82 + Math.random() * 0.38,
							rot: Math.random() * TAU,
							vRot: (Math.random() - 0.5) * 6,
							color: runtime.vfx.palette[i % runtime.vfx.palette.length],
							gravity: isNote ? 95 : 55,
						}),
					);
				}
				break;
			}
			case "almond": {
				// 杏目：九冠皇冠十字星芒盛放 + 9 枚环绕蓝钻棱晶齐射
				pushParticle(
					makeParticle("crown-flare", ox, oy - 6, {
						size: atGoal ? 46 : 34,
						maxLife: atGoal ? 0.65 : 0.48,
						color: "#fde68a",
						secondaryColor: "#60a5fa",
					}),
				);
				const gemCount = atGoal ? 18 : 9; // 九冠！
				for (let i = 0; i < gemCount; i++) {
					const a = -Math.PI / 2 + (i / gemCount) * TAU;
					const sp = 105 + (i % 2) * 55;
					pushParticle(
						makeParticle("diamond-gem", ox, oy, {
							vx: Math.cos(a) * sp,
							vy: Math.sin(a) * sp - 14,
							size: 6.5 + (i % 3) * 1.8,
							maxLife: 0.85 + Math.random() * 0.35,
							rot: a + Math.PI / 2,
							vRot: (Math.random() - 0.5) * 4,
							color: i % 3 === 0 ? "#f9a8d4" : "#60a5fa",
							secondaryColor: "#ffffff",
							gravity: 55,
						}),
					);
				}
				break;
			}
			case "teio": {
				// 东海帝王：不死鸟赤金飞羽漫天绽放 + 帝王踏地金环
				pushParticle(
					makeParticle("teio-step-ring", ox, runtime.currentFootY - 4, {
						size: atGoal ? 52 : 36,
						maxLife: 0.58,
						color: "#facc15",
						secondaryColor: "#ef4444",
					}),
				);
				for (let i = 0; i < count; i++) {
					const a = -Math.PI * 0.85 + (i / count) * TAU;
					const sp = 115 + Math.random() * 165;
					pushParticle(
						makeParticle("phoenix-feather", ox, oy, {
							vx: Math.cos(a) * sp,
							vy: Math.sin(a) * sp - 36,
							size: 9 + Math.random() * 4.5,
							maxLife: 0.9 + Math.random() * 0.45,
							rot: a,
							vRot: (Math.random() - 0.5) * 5,
							color: "#ef4444",
							secondaryColor: "#facc15",
							gravity: 110,
						}),
					);
				}
				break;
			}
			case "akebono": {
				// 菱曙：「超ボーノ☆」甜心与彩色金平糖糖果雨
				for (let i = 0; i < count; i++) {
					const a = (i / count) * TAU;
					const sp = 85 + Math.random() * 140;
					const kind: ParticleKind =
						i % 3 === 0
							? "sweet-heart"
							: i % 3 === 1
								? "konpeito"
								: "sugar-bubble";
					pushParticle(
						makeParticle(kind, ox, oy, {
							vx: Math.cos(a) * sp,
							vy: Math.sin(a) * sp - 32,
							size: kind === "sugar-bubble" ? 9.5 : 7.2,
							maxLife: 0.9 + Math.random() * 0.4,
							vRot: (Math.random() - 0.5) * 6,
							color:
								kind === "sweet-heart"
									? "#ff6b9d"
									: runtime.vfx.palette[i % runtime.vfx.palette.length],
							gravity: kind === "sugar-bubble" ? -18 : 125,
						}),
					);
				}
				break;
			}
			case "tannhauser": {
				// 待兼诗歌剧：「えいえいむん！」三连破风推进箭头 + 四叶草与漫画星齐飞
				for (let k = 0; k < 3; k++) {
					pushParticle(
						makeParticle("spirit-chevron", ox + k * 16, oy, {
							vx: 140 + k * 45,
							vy: 0,
							size: 18 - k * 2,
							maxLife: 0.48,
							color: k === 0 ? "#fbbf24" : "#60a5fa",
						}),
					);
				}
				for (let i = 0; i < count; i++) {
					const a = (i / count) * TAU;
					const sp = 95 + Math.random() * 145;
					const isClover = i % 2 === 0;
					pushParticle(
						makeParticle(isClover ? "lucky-clover" : "mun-star", ox, oy, {
							vx: Math.cos(a) * sp,
							vy: Math.sin(a) * sp - 28,
							size: 7.5 + Math.random() * 3,
							maxLife: 0.88 + Math.random() * 0.38,
							rot: Math.random() * TAU,
							vRot: (Math.random() - 0.5) * 6,
							color: isClover ? "#34d399" : "#fbbf24",
							gravity: 115,
						}),
					);
				}
				break;
			}
		}
	}

	/**
	 * 每位赛马娘奔跑/冲刺时的常驻随身固有气场（即使停止滚动驻留观赏也保持鲜活，5 人完全不同）：
	 * 1. 大拓太阳神：旋转耀阳星环 + 身后 6 柱律动 DJ 霓虹音频频谱（Equalizer）
	 * 2. 杏目：双层皇室蓝紫流光丝带披风（平滑贝塞尔正弦飘带）+ 环绕微钻星点
	 * 3. 东海帝王：身后舒展振翅的赤金不死鸟火羽光翼（双层羽翼弧）
	 * 4. 菱曙：环绕漂浮的草莓苏打彩虹糖果泡泡光圈 + 粉蓝波浪甜点丝带
	 * 5. 待兼诗歌剧：螺旋交织的「えいえいむん！」蓝绿双股破风涡流线 + 身前推进微光箭 »
	 */
	function drawCharacterContinuousAura(runtime: LaneRuntime, nowSec: number) {
		if (!ctx || (!runtime.running && !runtime.spurt)) return;
		const cx = runtime.currentX;
		const cy = runtime.currentCenterY + runtime.bounceY * 0.7;
		const rw = runtime.runnerWidth;
		const intensity = runtime.spurt ? 1 : 0.52;

		ctx.save();
		switch (runtime.vfx.id) {
			case "helios": {
				// 1 道 大拓太阳神：身后律动 DJ 霓虹频谱柱 + 斜向派对霓虹激光束（绝不画圆圈压住人物）
				const barCount = 7;
				const eqColors = [
					"#22d3ee",
					"#ff5c93",
					"#facc15",
					"#a855f7",
					"#22d3ee",
					"#ff5c93",
					"#facc15",
				];
				if (runtime.spurt) {
					// 身后两道渐变霓虹舞台追光束
					const beams = [
						{ angle: -0.22, color: "#22d3ee", len: 96 },
						{ angle: 0.18, color: "#ff5c93", len: 88 },
					];
					for (const bm of beams) {
						ctx.save();
						ctx.translate(cx - rw * 0.28, cy + 2);
						ctx.rotate(bm.angle + Math.sin(nowSec * 5.2) * 0.06);
						const g = ctx.createLinearGradient(0, 0, -bm.len, 0);
						g.addColorStop(0, bm.color);
						g.addColorStop(1, "rgba(34, 211, 238, 0)");
						ctx.fillStyle = g;
						ctx.globalAlpha = 0.34;
						ctx.beginPath();
						ctx.moveTo(0, -3);
						ctx.lineTo(-bm.len, -13);
						ctx.lineTo(-bm.len, 13);
						ctx.lineTo(0, 3);
						ctx.closePath();
						ctx.fill();
						ctx.restore();
					}
				}
				for (let b = 0; b < barCount; b++) {
					const beat =
						0.32 + 0.68 * Math.abs(Math.sin(nowSec * 9.8 + b * 1.12));
					const bh = (14 + beat * 28) * intensity;
					const bx = cx - rw * 0.36 - b * 8.5;
					const by = cy + 16 - bh;
					ctx.fillStyle = eqColors[b];
					ctx.globalAlpha = (0.84 - b * 0.09) * intensity;
					ctx.beginPath();
					ctx.roundRect(bx, by, 5.2, bh, 2.5);
					ctx.fill();
				}
				break;
			}

			case "almond": {
				// 2 道 杏目：优雅平滑的皇室蓝紫双股丝绸流光飘带（柔美贝塞尔曲线，绝非折线雷电！）
				const span = runtime.spurt ? 128 : 78;
				const ribbons = [
					{ color: "#60a5fa", amp: 11, phase: 0, yOff: -8, width: 3.4 },
					{ color: "#c084fc", amp: 9, phase: 2.1, yOff: 8, width: 2.6 },
				];
				ctx.lineCap = "round";
				for (const rb of ribbons) {
					const grad = ctx.createLinearGradient(cx - 10, cy, cx - span, cy);
					grad.addColorStop(0, rb.color);
					grad.addColorStop(0.55, "#e0f2fe");
					grad.addColorStop(1, "rgba(196, 181, 253, 0)");
					ctx.strokeStyle = grad;
					ctx.lineWidth = rb.width * (0.75 + intensity * 0.35);
					ctx.globalAlpha = 0.78 * intensity;
					ctx.beginPath();
					const steps = 14;
					for (let s = 0; s <= steps; s++) {
						const t = s / steps;
						const px = cx - rw * 0.18 - t * span;
						const py =
							cy +
							rb.yOff +
							Math.sin(t * 4.5 - nowSec * 6.5 + rb.phase) * rb.amp * t;
						if (s === 0) ctx.moveTo(px, py);
						else ctx.lineTo(px, py);
					}
					ctx.stroke();
				}
				break;
			}

			case "teio": {
				// 3 道 东海帝王：不死鸟赤金双层火羽光翼（随步伐呼吸扇动）
				const wingFlap = Math.sin(nowSec * 8.2) * 7;
				const wingLen = runtime.spurt ? 86 : 52;
				for (let layer = 0; layer < 3; layer++) {
					const spreadY = -18 + layer * 13 + wingFlap * (1 - layer * 0.25);
					const len = wingLen * (1 - layer * 0.16);
					const grad = ctx.createLinearGradient(
						cx - 12,
						cy,
						cx - 12 - len,
						cy + spreadY,
					);
					grad.addColorStop(0, "#fef08a");
					grad.addColorStop(0.45, "#f97316");
					grad.addColorStop(1, "rgba(239, 68, 68, 0)");
					ctx.fillStyle = grad;
					ctx.globalAlpha = (0.78 - layer * 0.14) * intensity;
					ctx.beginPath();
					ctx.moveTo(cx - rw * 0.16, cy - 4 + layer * 5);
					ctx.quadraticCurveTo(
						cx - rw * 0.16 - len * 0.52,
						cy + spreadY - 14,
						cx - rw * 0.16 - len,
						cy + spreadY,
					);
					ctx.quadraticCurveTo(
						cx - rw * 0.16 - len * 0.45,
						cy + spreadY + 8,
						cx - rw * 0.16,
						cy + 5 + layer * 5,
					);
					ctx.closePath();
					ctx.fill();
				}
				break;
			}

			case "akebono": {
				// 4 道 菱曙：环绕漂浮的草莓苏打光泽泡泡圈 + 粉蓝波点弧光
				const bubbleCount = runtime.spurt ? 5 : 3;
				const bColors = ["#ff8fab", "#7dd3fc", "#fde047", "#f9a8d4", "#a7f3d0"];
				for (let i = 0; i < bubbleCount; i++) {
					const ang = nowSec * 2.3 + (i * TAU) / bubbleCount;
					const bx = cx - rw * 0.1 - Math.cos(ang) * 26 - i * 11;
					const by = cy + Math.sin(ang * 1.4) * 22;
					const br = 5.5 + (i % 3) * 2.4;
					ctx.strokeStyle = bColors[i];
					ctx.fillStyle = bColors[i];
					ctx.globalAlpha = 0.24 * intensity;
					ctx.beginPath();
					ctx.arc(bx, by, br, 0, TAU);
					ctx.fill();
					ctx.globalAlpha = 0.78 * intensity;
					ctx.lineWidth = 1.4;
					ctx.stroke();
					// 泡泡月牙高光
					ctx.fillStyle = "#ffffff";
					ctx.beginPath();
					ctx.arc(bx - br * 0.32, by - br * 0.32, br * 0.24, 0, TAU);
					ctx.fill();
				}
				break;
			}

			case "tannhauser": {
				// 5 道 待兼诗歌剧：「えいえいむん！」双股螺旋破风涡流 + 身前热血推进箭头 »
				const span = runtime.spurt ? 105 : 64;
				for (let strand = 0; strand < 2; strand++) {
					const phase = strand * Math.PI;
					const col = strand === 0 ? "#34d399" : "#60a5fa";
					const grad = ctx.createLinearGradient(cx - 10, cy, cx - span, cy);
					grad.addColorStop(0, col);
					grad.addColorStop(1, "rgba(96, 165, 250, 0)");
					ctx.strokeStyle = grad;
					ctx.lineWidth = 2.4;
					ctx.globalAlpha = 0.72 * intensity;
					ctx.beginPath();
					const steps = 16;
					for (let s = 0; s <= steps; s++) {
						const t = s / steps;
						const px = cx - rw * 0.2 - t * span;
						const py =
							cy +
							Math.sin(t * 7.5 - nowSec * 9 + phase) * (12 * (0.3 + 0.7 * t));
						if (s === 0) ctx.moveTo(px, py);
						else ctx.lineTo(px, py);
					}
					ctx.stroke();
				}
				if (runtime.spurt) {
					// 身前双层热血推进 V 字破风箭 »
					ctx.strokeStyle = "#fbbf24";
					ctx.lineWidth = 2.4;
					ctx.lineCap = "round";
					ctx.lineJoin = "round";
					for (let c = 0; c < 2; c++) {
						const pulse = (nowSec * 2.6 + c * 0.5) % 1;
						const ax = cx + rw * 0.34 + pulse * 16;
						ctx.globalAlpha = (1 - pulse) * 0.82;
						ctx.beginPath();
						ctx.moveTo(ax - 7, cy - 11);
						ctx.lineTo(ax, cy - 2);
						ctx.lineTo(ax - 7, cy + 7);
						ctx.stroke();
					}
				}
				break;
			}
		}
		ctx.restore();
	}

	function drawSpeedLines(intensity: number) {
		if (!ctx || intensity <= 0.02 || canvasW <= 0 || canvasH <= 0) return;
		const count = Math.round(5 + intensity * 9);
		const nowPhase = performance.now() * 0.002;
		ctx.save();
		ctx.lineCap = "round";
		for (let i = 0; i < count; i += 1) {
			const seed = (i * 0.6180339 + nowPhase * (1.15 + (i % 3) * 0.4)) % 1;
			const yBand = ((i * 79) % 100) / 100;
			const y = yBand * canvasH;
			const lineLen = 80 + (i % 4) * 50;
			const x = canvasW + lineLen - seed * (canvasW + lineLen * 2);
			ctx.strokeStyle = i % 3 === 0 ? "#ffffff" : "#fef9c3";
			ctx.globalAlpha = intensity * (i % 2 === 0 ? 0.24 : 0.14);
			ctx.lineWidth = i % 3 === 0 ? 1.8 : 1.1;
			ctx.beginPath();
			ctx.moveTo(x, y);
			ctx.lineTo(x - lineLen, y);
			ctx.stroke();
		}
		ctx.restore();
	}

	function ensureLoop() {
		if (destroyed || !ctx || rafId !== null) return;
		lastTs = performance.now();
		rafId = window.requestAnimationFrame(tick);
	}

	function tick(now: number) {
		rafId = null;
		if (destroyed || !ctx) return;

		const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
		const nowSec = now * 0.001;
		lastTs = now;

		ctx.clearRect(0, 0, canvasW, canvasH);

		// 驻留途中时持续按较低频率补发每位赛马娘各自的专属特征粒子（截图与驻留观赏都鲜活不重样）
		if (inViewport && currentProgress > 0.03 && currentProgress < 0.96) {
			idleEmitCooldown -= dt;
			if (idleEmitCooldown <= 0) {
				idleEmitCooldown = 0.13;
				for (const runtime of lanes) {
					if (runtime.running && Math.random() > 0.32) {
						spawnCharacterSignatureTrail(runtime, runtime.spurt);
					}
				}
			}
		}

		// 全局轻柔速度线
		const rushIntensity =
			currentProgress <= 0.06 || currentProgress >= 0.94
				? 0
				: currentProgress < 0.62
					? (currentProgress - 0.06) / 0.56
					: Math.max(0, 1 - (currentProgress - 0.78) / 0.16);
		drawSpeedLines(clamp01(rushIntensity));

		// 先画每位赛马娘的随身常驻气场
		for (const runtime of lanes) {
			drawCharacterContinuousAura(runtime, nowSec);
		}

		// 再更新与绘制所有独立粒子
		const next: Particle[] = [];
		for (const p of particles) {
			p.life += dt;
			if (p.kind === "petal") {
				p.x += (p.vx + Math.sin(p.life * 2.1 + p.rot) * 14) * dt;
				p.y += p.vy * dt;
				p.rot += p.vRot * dt;
				if (p.x < -20 || p.y > canvasH + 20) {
					p.x = Math.random() * (canvasW + 80);
					p.y = -12;
					p.life = 0;
				}
				ctx.save();
				ctx.translate(p.x, p.y);
				ctx.rotate(p.rot);
				ctx.scale(0.38 + Math.abs(Math.cos(p.life * 2.4 + p.rot)) * 0.62, 1);
				ctx.fillStyle = p.color;
				ctx.globalAlpha = p.alpha;
				const s = p.size;
				ctx.beginPath();
				ctx.moveTo(0, s * 0.82);
				ctx.bezierCurveTo(
					s * 0.85,
					s * 0.35,
					s * 0.72,
					-s * 0.6,
					s * 0.2,
					-s * 0.8,
				);
				ctx.lineTo(0, -s * 0.56);
				ctx.lineTo(-s * 0.2, -s * 0.8);
				ctx.bezierCurveTo(
					-s * 0.72,
					-s * 0.6,
					-s * 0.85,
					s * 0.35,
					0,
					s * 0.82,
				);
				ctx.fill();
				ctx.restore();
				next.push(p);
				continue;
			}

			if (p.life >= p.maxLife) continue;
			const ratio = 1 - p.life / p.maxLife;
			p.vy += p.gravity * dt;
			p.x += p.vx * dt;
			p.y += p.vy * dt;
			p.rot += p.vRot * dt;

			ctx.save();
			ctx.translate(p.x, p.y);
			ctx.globalAlpha = p.alpha * ratio;

			switch (p.kind) {
				case "dust": {
					ctx.fillStyle = p.color;
					const s = p.size * (0.75 + (1 - ratio) * 0.9);
					ctx.beginPath();
					ctx.arc(0, 0, s * 0.5, 0, TAU);
					ctx.fill();
					break;
				}
				case "turf": {
					ctx.rotate(p.rot);
					ctx.fillStyle = p.color;
					ctx.beginPath();
					ctx.moveTo(-p.size * 0.8, p.height * 0.4);
					ctx.quadraticCurveTo(
						0,
						-p.height * 1.1,
						p.size * 0.8,
						p.height * 0.2,
					);
					ctx.quadraticCurveTo(
						0,
						-p.height * 0.2,
						-p.size * 0.8,
						p.height * 0.4,
					);
					ctx.fill();
					break;
				}
				case "music-note": {
					const bob = Math.sin(p.life * 14 + p.variant * 6) * 3;
					ctx.translate(0, bob);
					ctx.rotate(p.rot);
					drawMusicNote(ctx, p.size, p.variant > 0.48, p.color);
					break;
				}
				case "rave-prism": {
					ctx.rotate(p.rot);
					ctx.scale(0.45 + Math.abs(Math.cos(p.life * 8)) * 0.55, 1);
					ctx.fillStyle = p.color;
					const r = p.size;
					ctx.beginPath();
					ctx.moveTo(0, -r);
					ctx.lineTo(r * 0.88, r * 0.65);
					ctx.lineTo(-r * 0.88, r * 0.65);
					ctx.closePath();
					ctx.fill();
					ctx.strokeStyle = "rgba(255, 255, 255, 0.75)";
					ctx.lineWidth = 0.9;
					ctx.stroke();
					break;
				}
				case "diamond-gem": {
					ctx.rotate(p.rot);
					drawFacetedDiamond(
						ctx,
						p.size * (0.7 + ratio * 0.35),
						p.color,
						p.secondaryColor,
					);
					break;
				}
				case "crown-flare": {
					drawRoyalCrownFlare(ctx, p.size, ratio, p.color);
					break;
				}
				case "phoenix-feather": {
					ctx.rotate(p.rot);
					ctx.scale(1, 0.6 + 0.4 * Math.abs(Math.cos(p.life * 6)));
					drawPhoenixFeather(ctx, p.size, p.color, p.secondaryColor);
					break;
				}
				case "teio-step-ring": {
					const grow = 0.35 + (1 - ratio) * 0.9;
					const rx = p.size * grow;
					const ry = rx * 0.34;
					ctx.strokeStyle = p.color;
					ctx.lineWidth = 2.8 * ratio;
					ctx.beginPath();
					ctx.ellipse(0, 0, rx, ry, 0, 0, TAU);
					ctx.stroke();
					ctx.strokeStyle = p.secondaryColor;
					ctx.lineWidth = 1.4 * ratio;
					ctx.beginPath();
					ctx.ellipse(0, 0, rx * 0.72, ry * 0.72, 0, 0, TAU);
					ctx.stroke();
					break;
				}
				case "konpeito": {
					ctx.rotate(p.rot);
					drawKonpeito(ctx, p.size, p.color);
					break;
				}
				case "sweet-heart": {
					const pulse = 0.88 + Math.sin(p.life * 12) * 0.14;
					ctx.rotate(p.rot);
					ctx.scale(pulse, pulse);
					drawSweetHeart(ctx, p.size, p.color);
					break;
				}
				case "sugar-bubble": {
					const r = p.size * (0.8 + (1 - ratio) * 0.35);
					ctx.fillStyle = p.color;
					ctx.globalAlpha = p.alpha * ratio * 0.25;
					ctx.beginPath();
					ctx.arc(0, 0, r, 0, TAU);
					ctx.fill();
					ctx.globalAlpha = p.alpha * ratio * 0.88;
					ctx.strokeStyle = p.color;
					ctx.lineWidth = 1.5;
					ctx.stroke();
					ctx.fillStyle = "#ffffff";
					ctx.beginPath();
					ctx.arc(-r * 0.32, -r * 0.32, r * 0.22, 0, TAU);
					ctx.fill();
					break;
				}
				case "lucky-clover": {
					ctx.rotate(p.rot);
					drawLuckyClover(ctx, p.size, p.color);
					break;
				}
				case "mun-star": {
					ctx.rotate(p.rot);
					drawHollowMangaStar(ctx, p.size * (0.7 + ratio * 0.35), p.color);
					break;
				}
				case "spirit-chevron": {
					ctx.strokeStyle = p.color;
					ctx.lineWidth = 2.8 * ratio + 0.8;
					ctx.lineCap = "round";
					ctx.lineJoin = "round";
					const s = p.size;
					for (const ox of [0, -s * 0.55]) {
						ctx.beginPath();
						ctx.moveTo(ox - s * 0.45, -s * 0.58);
						ctx.lineTo(ox + s * 0.15, 0);
						ctx.lineTo(ox - s * 0.45, s * 0.58);
						ctx.stroke();
					}
					break;
				}
			}

			ctx.restore();
			next.push(p);
		}
		particles = next;

		if (
			inViewport &&
			currentProgress > 0.005 &&
			currentProgress < 0.995 &&
			(particles.length > 0 || lanes.some((l) => l.running))
		) {
			rafId = window.requestAnimationFrame(tick);
		} else if (particles.some((p) => p.kind !== "petal")) {
			rafId = window.requestAnimationFrame(tick);
		}
	}

	function measure() {
		const rootRect = root.getBoundingClientRect();
		const width = Math.max(1, Math.round(rootRect.width));
		const height = Math.max(1, Math.round(rootRect.height));

		if (canvas && ctx) {
			const dpr = Math.min(window.devicePixelRatio || 1, 2);
			canvasW = width;
			canvasH = height;
			canvas.width = Math.round(width * dpr);
			canvas.height = Math.round(height * dpr);
			ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
			seedSakuraPetals();
		}

		for (const runtime of lanes) {
			const rect = runtime.track.getBoundingClientRect();
			runtime.trackLeft = rect.left - rootRect.left;
			runtime.trackTop = rect.top - rootRect.top;
			runtime.trackWidth = Math.max(1, rect.width);
			runtime.trackHeight = Math.max(1, rect.height);
			runtime.runnerWidth = Math.max(56, runtime.runner.offsetWidth || 88);
			runtime.runnerHeight = Math.max(56, runtime.runner.offsetHeight || 88);
			runtime.goalScreenX =
				runtime.trackLeft + runtime.trackWidth * RACE_GOAL_RATIO;
		}
	}

	function update(raceProgress: number) {
		const progress = clamp01(raceProgress);
		currentProgress = progress;
		root.dataset.raceActive = progress > 0.025 ? "true" : "false";

		const turfShift = -progress * 440;
		if (turf) {
			turf.style.setProperty("--race-turf-shift", `${turfShift.toFixed(1)}px`);
		}
		if (frontRail) {
			frontRail.style.setProperty(
				"--race-rail-shift",
				`${(-progress * 560).toFixed(1)}px`,
			);
		}
		if (clouds) {
			clouds.style.transform = `translate3d(${(-progress * 120).toFixed(1)}px, 0, 0)`;
		}
		if (hudBar) {
			hudBar.style.transform = `scaleX(${Math.max(0.03, progress).toFixed(4)})`;
		}
		if (hudStatus) {
			hudStatus.textContent =
				progress < 0.03
					? "GATE READY"
					: progress >= 0.88
						? "GOAL!"
						: progress >= 0.62
							? "FINAL SPURT"
							: "RACING";
		}

		let spawned = false;
		lanes.forEach((runtime, index) => {
			const pose = computeRunnerPose(progress, index);
			const xPx = pose.xRatio * runtime.trackWidth;
			const centeredX = xPx - runtime.runnerWidth * 0.5;

			runtime.currentX = runtime.trackLeft + xPx;
			runtime.currentCenterY = runtime.trackTop + runtime.trackHeight * 0.52;
			runtime.currentFootY = runtime.trackTop + runtime.trackHeight * 0.88;
			runtime.bounceY = pose.bounceY;
			runtime.laneProgress = pose.laneProgress;
			runtime.running = pose.running;
			runtime.spurt = pose.spurt;

			runtime.runner.style.transform = `translate3d(${centeredX.toFixed(1)}px, 0, 0)`;
			runtime.runner.dataset.frame = pose.frame;
			runtime.runner.dataset.spurt = pose.spurt ? "true" : "false";
			runtime.body.style.transform = `translate3d(0, ${pose.bounceY}px, 0) rotate(${pose.tiltDeg}deg)`;
			if (runtime.shadow) {
				runtime.shadow.style.transform = `translateX(-50%) scale(${pose.shadowScale}, ${pose.shadowScale})`;
				runtime.shadow.style.opacity = `${Math.max(0.28, pose.shadowScale * 0.68).toFixed(3)}`;
			}

			if (runtime.ribbon) {
				const clipRightPct = ((1 - pose.ribbonReveal) * 100).toFixed(2);
				runtime.ribbon.style.clipPath = `inset(0 ${clipRightPct}% 0 0 round 0 20px 20px 0)`;
				runtime.ribbon.style.opacity = pose.ribbonReveal > 0.01 ? "1" : "0";
			}

			if (runtime.ribbonTip) {
				const spanRatio = RACE_RIBBON_MAX_RATIO - RACE_RIBBON_START_RATIO;
				const tipPx =
					(RACE_RIBBON_START_RATIO + pose.ribbonReveal * spanRatio) *
					runtime.trackWidth;
				runtime.ribbonTip.style.transform = `translate3d(${tipPx.toFixed(1)}px, -50%, 0)`;
				runtime.ribbonTip.style.opacity =
					pose.ribbonReveal > 0.03 && pose.ribbonReveal < 0.995 ? "1" : "0";
			}

			const deltaX = pose.xRatio - runtime.prevXRatio;
			if (deltaX > 0.004 && pose.running) {
				spawnHoofDust(
					runtime.currentX - runtime.runnerWidth * 0.28,
					runtime.currentFootY,
				);
				if (Math.random() > 0.22) {
					spawnCharacterSignatureTrail(runtime, pose.spurt);
				}
				// 东海帝王专属：每次双帧步伐切换（帝王舞步踏地）在脚下激起一圈金红踏步光环！
				if (
					runtime.vfx.id === "teio" &&
					pose.frame !== runtime.prevFrame &&
					pose.spurt
				) {
					pushParticle(
						makeParticle(
							"teio-step-ring",
							runtime.currentX - 6,
							runtime.currentFootY - 3,
							{
								size: 22,
								maxLife: 0.42,
								color: "#facc15",
								secondaryColor: "#ef4444",
							},
						),
					);
				}
				spawned = true;
			}

			// 刚切入终盘冲刺：释放各自独一无二的固有技能开场爆发！
			if (!runtime.prevSpurt && pose.spurt) {
				spawnCharacterUltimateBurst(runtime, false);
				spawned = true;
			}

			// 冲过终点线：释放各自独一无二的冲线庆典爆发！
			if (!runtime.crossedGoal && pose.crossedGoal) {
				spawnCharacterUltimateBurst(runtime, true);
				spawned = true;
			}

			runtime.prevFrame = pose.frame;
			runtime.prevSpurt = pose.spurt;
			runtime.crossedGoal = pose.crossedGoal;
			runtime.prevXRatio = pose.xRatio;
			runtime.lane.dataset.crossedGoal = pose.crossedGoal ? "true" : "false";
		});

		if (spawned || (progress > 0.01 && progress < 0.99)) {
			ensureLoop();
		}
	}

	function reset() {
		particles = [];
		idleEmitCooldown = 0;
		if (ctx && canvasW > 0 && canvasH > 0) {
			ctx.clearRect(0, 0, canvasW, canvasH);
			seedSakuraPetals();
		}
		for (const runtime of lanes) {
			runtime.prevXRatio = 0;
			runtime.prevFrame = "a";
			runtime.prevSpurt = false;
			runtime.crossedGoal = false;
			runtime.running = false;
			runtime.spurt = false;
		}
		update(0);
	}

	function destroy() {
		destroyed = true;
		visibilityObserver?.disconnect();
		if (rafId !== null) {
			window.cancelAnimationFrame(rafId);
			rafId = null;
		}
		particles = [];
		if (ctx && canvasW > 0 && canvasH > 0) {
			ctx.clearRect(0, 0, canvasW, canvasH);
		}
	}

	measure();
	update(0);

	return { measure, update, reset, destroy };
}

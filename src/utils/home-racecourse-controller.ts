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

export type LaneFxPalette = {
	aura: string;
	bolt: string;
	wind: string;
	spark: string;
};

export const LANE_FX_PALETTES: readonly LaneFxPalette[] = [
	{ aura: "#38bdf8", bolt: "#fde047", wind: "#e0f2fe", spark: "#facc15" },
	{ aura: "#60a5fa", bolt: "#e0f2fe", wind: "#dbeafe", spark: "#c4b5fd" },
	{ aura: "#ef4444", bolt: "#ffd166", wind: "#fee2e2", spark: "#38bdf8" },
	{ aura: "#0ea5e9", bolt: "#ff8fc4", wind: "#e0f2fe", spark: "#fde047" },
	{ aura: "#be123c", bolt: "#fbbf24", wind: "#ffe4e6", spark: "#fda4af" },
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
	lane: HTMLElement;
	track: HTMLElement;
	runner: HTMLElement;
	body: HTMLElement;
	shadow: HTMLElement | null;
	ribbon: HTMLElement | null;
	ribbonTip: HTMLElement | null;
	color: string;
	palette: LaneFxPalette;
	trackLeft: number;
	trackTop: number;
	trackWidth: number;
	trackHeight: number;
	runnerWidth: number;
	goalScreenX: number;
	currentX: number;
	currentCenterY: number;
	running: boolean;
	spurt: boolean;
	prevXRatio: number;
	prevSpurt: boolean;
	crossedGoal: boolean;
};

type BoltPoint = { x: number; y: number };

type LightningBolt = {
	points: BoltPoint[];
	branch: BoltPoint[] | null;
	life: number;
	maxLife: number;
	color: string;
	glow: string;
	width: number;
};

type Particle = {
	kind: "dust" | "turf" | "confetti" | "petal" | "wind" | "spark" | "ring";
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
	gravity: number;
};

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
			// 末段爆发型：前半蓄力、后半加速冲线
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

	// 奔跑时腾空弹跳，冲过终点后轻盈收步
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

	// 拖尾彩带随跑者身后展开，起跑前完全收起，最多铺满至 GOAL 左侧避免被人物遮挡文字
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

const MAX_PARTICLES = 320;
const MAX_BOLTS = 18;
const AMBIENT_SAKURA_TARGET = 12;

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
		.map((lane, index) => {
			const track = lane.querySelector<HTMLElement>("[data-race-track]");
			const runner = lane.querySelector<HTMLElement>("[data-race-runner]");
			const body = lane.querySelector<HTMLElement>("[data-race-body]");
			if (!track || !runner || !body) return null;
			return {
				lane,
				track,
				runner,
				body,
				shadow: lane.querySelector<HTMLElement>("[data-race-shadow]"),
				ribbon: lane.querySelector<HTMLElement>("[data-race-ribbon]"),
				ribbonTip: lane.querySelector<HTMLElement>("[data-race-ribbon-tip]"),
				color: lane.style.getPropertyValue("--lane-color").trim() || "#ff5c93",
				palette: LANE_FX_PALETTES[index % LANE_FX_PALETTES.length],
				trackLeft: 0,
				trackTop: 0,
				trackWidth: 1,
				trackHeight: 1,
				runnerWidth: 88,
				goalScreenX: 0,
				currentX: 0,
				currentCenterY: 0,
				running: false,
				spurt: false,
				prevXRatio: 0,
				prevSpurt: false,
				crossedGoal: false,
			};
		})
		.filter((item): item is LaneRuntime => item !== null);

	if (lanes.length === 0) return null;

	let canvasW = 0;
	let canvasH = 0;
	let particles: Particle[] = [];
	let bolts: LightningBolt[] = [];
	let windCooldown = 0;
	let boltCooldown = 0;
	let rafId: number | null = null;
	let lastTs = 0;
	let currentProgress = 0;
	let destroyed = false;

	function pushParticle(particle: Particle) {
		if (particles.length >= MAX_PARTICLES) {
			particles.shift();
		}
		particles.push(particle);
	}

	function seedSakuraPetals() {
		if (!ctx || canvasW <= 0 || canvasH <= 0) return;
		const existing = particles.filter((p) => p.kind === "petal").length;
		for (let i = existing; i < AMBIENT_SAKURA_TARGET; i += 1) {
			pushParticle({
				kind: "petal",
				x: Math.random() * canvasW,
				y: Math.random() * canvasH,
				vx: -24 - Math.random() * 28,
				vy: 14 + Math.random() * 20,
				size: 5 + Math.random() * 4.5,
				height: 3.5 + Math.random() * 2.5,
				alpha: 0.52 + Math.random() * 0.34,
				life: 0,
				maxLife: 8 + Math.random() * 8,
				rot: Math.random() * Math.PI * 2,
				vRot: (Math.random() - 0.5) * 2.2,
				color: Math.random() > 0.35 ? "#ffd1e3" : "#ff98be",
				gravity: 0,
			});
		}
	}

	function spawnHoofDust(x: number, y: number) {
		if (!ctx) return;
		// 奶油色尘土 + 草屑
		pushParticle({
			kind: "dust",
			x: x + (Math.random() - 0.5) * 10,
			y: y - 4 + (Math.random() - 0.5) * 6,
			vx: -38 - Math.random() * 45,
			vy: -12 - Math.random() * 24,
			size: 5 + Math.random() * 7,
			height: 5 + Math.random() * 5,
			alpha: 0.65,
			life: 0,
			maxLife: 0.42 + Math.random() * 0.25,
			rot: Math.random() * Math.PI,
			vRot: (Math.random() - 0.5) * 3,
			color: Math.random() > 0.3 ? "#f6f0dc" : "#ffffff",
			gravity: 22,
		});
		if (Math.random() > 0.45) {
			pushParticle({
				kind: "turf",
				x,
				y: y - 2,
				vx: -45 - Math.random() * 55,
				vy: -38 - Math.random() * 34,
				size: 4 + Math.random() * 3.5,
				height: 2,
				alpha: 0.9,
				life: 0,
				maxLife: 0.45 + Math.random() * 0.22,
				rot: Math.random() * Math.PI,
				vRot: (Math.random() - 0.5) * 8,
				color: Math.random() > 0.4 ? "#2f8530" : "#7ad968",
				gravity: 170,
			});
		}
	}

	function spawnWindStreak(
		x: number,
		y: number,
		color: string,
		intense = false,
	) {
		if (!ctx) return;
		const len = intense ? 85 + Math.random() * 115 : 45 + Math.random() * 75;
		pushParticle({
			kind: "wind",
			x: x + (Math.random() - 0.35) * 44,
			y: y + (Math.random() - 0.5) * 86,
			vx: intense ? -680 - Math.random() * 340 : -360 - Math.random() * 240,
			vy: (Math.random() - 0.5) * 20,
			size: len,
			height: intense ? 2.6 + Math.random() * 1.8 : 1.7 + Math.random() * 1.1,
			alpha: intense ? 0.85 : 0.62,
			life: 0,
			maxLife: 0.22 + Math.random() * 0.16,
			rot: 0,
			vRot: 0,
			color,
			gravity: 0,
		});
	}

	function spawnSparkBurst(x: number, y: number, color: string, count = 2) {
		if (!ctx) return;
		for (let i = 0; i < count; i += 1) {
			pushParticle({
				kind: "spark",
				x: x + (Math.random() - 0.5) * 58,
				y: y + (Math.random() - 0.5) * 82,
				vx: -140 - Math.random() * 240,
				vy: (Math.random() - 0.5) * 160,
				size: 5 + Math.random() * 5.5,
				height: 2,
				alpha: 0.96,
				life: 0,
				maxLife: 0.28 + Math.random() * 0.22,
				rot: Math.random() * Math.PI,
				vRot: (Math.random() - 0.5) * 10,
				color,
				gravity: 40,
			});
		}
	}

	function spawnShockRing(x: number, y: number, color: string, large = false) {
		if (!ctx) return;
		pushParticle({
			kind: "ring",
			x,
			y,
			vx: -28,
			vy: 0,
			size: large ? 22 : 14,
			height: large ? 62 : 42,
			alpha: 0.92,
			life: 0,
			maxLife: large ? 0.48 : 0.34,
			rot: 0,
			vRot: 0,
			color,
			gravity: 0,
		});
	}

	function spawnLightningBolt(runtime: LaneRuntime, burst = false) {
		if (!ctx) return;
		if (bolts.length >= MAX_BOLTS) {
			bolts.shift();
		}
		const baseX = runtime.currentX + (burst ? 16 : 22);
		const baseY =
			runtime.currentCenterY +
			(Math.random() - 0.5) * runtime.trackHeight * 0.58;
		const segments = burst ? 7 : 5 + Math.floor(Math.random() * 3);
		const spanX = burst ? 150 + Math.random() * 110 : 95 + Math.random() * 95;
		const points: BoltPoint[] = [{ x: baseX, y: baseY }];
		let cx = baseX;
		let cy = baseY;
		for (let i = 1; i <= segments; i += 1) {
			cx -= spanX / segments + (Math.random() - 0.5) * 14;
			cy += (Math.random() - 0.5) * (burst ? 44 : 34);
			points.push({ x: cx, y: cy });
		}
		const forkIdx = Math.max(
			1,
			Math.min(points.length - 2, Math.floor(segments / 2)),
		);
		const forkOrigin = points[forkIdx];
		const branch: BoltPoint[] = [
			forkOrigin,
			{
				x: forkOrigin.x - 24 - Math.random() * 20,
				y:
					forkOrigin.y +
					(Math.random() > 0.5 ? 1 : -1) * (18 + Math.random() * 22),
			},
			{
				x: forkOrigin.x - 48 - Math.random() * 26,
				y:
					forkOrigin.y +
					(Math.random() > 0.5 ? 1 : -1) * (24 + Math.random() * 28),
			},
		];
		bolts.push({
			points,
			branch,
			life: 0,
			maxLife: burst ? 0.28 : 0.16 + Math.random() * 0.09,
			color: runtime.palette.bolt,
			glow: runtime.palette.aura,
			width: burst ? 3.2 : 2.3,
		});
	}

	function spawnGoalConfetti(runtime: LaneRuntime) {
		if (!ctx) return;
		const palette = [
			runtime.color,
			runtime.palette.bolt,
			"#ffd166",
			"#ff7aa8",
			"#ffffff",
		];
		const originX = runtime.goalScreenX;
		const originY = runtime.trackTop + runtime.trackHeight * 0.45;
		spawnShockRing(originX, originY, runtime.palette.bolt, true);
		spawnLightningBolt(runtime, true);
		for (let i = 0; i < 6; i += 1) {
			spawnWindStreak(originX + 40, originY, "#ffffff", true);
		}
		for (let i = 0; i < 24; i += 1) {
			const angle = -Math.PI * 0.88 + Math.random() * Math.PI * 1.02;
			const speed = 110 + Math.random() * 210;
			pushParticle({
				kind: "confetti",
				x: originX + (Math.random() - 0.5) * 14,
				y: originY + (Math.random() - 0.5) * 32,
				vx: Math.cos(angle) * speed + 40,
				vy: Math.sin(angle) * speed - 40,
				size: 6 + Math.random() * 5,
				height: 3.5 + Math.random() * 3,
				alpha: 0.98,
				life: 0,
				maxLife: 1.15 + Math.random() * 0.75,
				rot: Math.random() * Math.PI * 2,
				vRot: (Math.random() - 0.5) * 12,
				color: palette[i % palette.length],
				gravity: 220,
			});
		}
	}

	function drawSpeedLines(intensity: number) {
		if (!ctx || intensity <= 0.02 || canvasW <= 0 || canvasH <= 0) return;
		const count = Math.round(6 + intensity * 12);
		const nowPhase = performance.now() * 0.0022;
		ctx.save();
		ctx.lineCap = "round";
		for (let i = 0; i < count; i += 1) {
			const seed = (i * 0.6180339 + nowPhase * (1.2 + (i % 3) * 0.45)) % 1;
			const yBand = ((i * 79) % 100) / 100;
			// 主要分布于上下边缘与跑道空隙，避免遮挡小人正脸
			const y = yBand * canvasH;
			const lineLen = 90 + (i % 4) * 55;
			const x = canvasW + lineLen - seed * (canvasW + lineLen * 2);
			ctx.strokeStyle = i % 3 === 0 ? "#ffffff" : "#e0f2fe";
			ctx.globalAlpha = intensity * (i % 2 === 0 ? 0.34 : 0.2);
			ctx.lineWidth = i % 3 === 0 ? 2.2 : 1.3;
			ctx.beginPath();
			ctx.moveTo(x, y);
			ctx.lineTo(x - lineLen, y);
			ctx.stroke();
		}
		ctx.restore();
	}

	function drawLightningBolt(bolt: LightningBolt, ratio: number) {
		if (!ctx || bolt.points.length < 2) return;
		const strokePath = (pts: BoltPoint[]) => {
			ctx.beginPath();
			ctx.moveTo(pts[0].x, pts[0].y);
			for (let i = 1; i < pts.length; i += 1) {
				ctx.lineTo(pts[i].x, pts[i].y);
			}
			ctx.stroke();
		};
		ctx.save();
		ctx.lineCap = "round";
		ctx.lineJoin = "round";

		// 双层辉光 + 纯白电芯（无昂贵 shadowBlur，60fps 更锐利）
		ctx.strokeStyle = bolt.glow;
		ctx.globalAlpha = ratio * 0.42;
		ctx.lineWidth = bolt.width * 3.4;
		strokePath(bolt.points);
		if (bolt.branch) {
			ctx.lineWidth = bolt.width * 2.2;
			strokePath(bolt.branch);
		}

		ctx.strokeStyle = bolt.color;
		ctx.globalAlpha = ratio * 0.88;
		ctx.lineWidth = bolt.width * 1.5;
		strokePath(bolt.points);
		if (bolt.branch) {
			ctx.lineWidth = bolt.width * 1.05;
			strokePath(bolt.branch);
		}

		ctx.strokeStyle = "#ffffff";
		ctx.globalAlpha = Math.min(1, ratio * 1.15);
		ctx.lineWidth = bolt.width * 0.65;
		strokePath(bolt.points);
		if (bolt.branch) {
			ctx.lineWidth = bolt.width * 0.48;
			strokePath(bolt.branch);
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
		lastTs = now;

		ctx.clearRect(0, 0, canvasW, canvasH);

		// 奔跑中持续补发风纹与终盘冲刺雷电，即便停在途中截图也充满张力
		if (currentProgress > 0.03 && currentProgress < 0.96) {
			windCooldown -= dt;
			boltCooldown -= dt;
			if (windCooldown <= 0) {
				windCooldown = 0.075;
				for (const runtime of lanes) {
					if (runtime.running && Math.random() > 0.35) {
						spawnWindStreak(
							runtime.currentX,
							runtime.currentCenterY,
							runtime.spurt ? runtime.palette.wind : "#ffffff",
							runtime.spurt,
						);
					}
				}
			}
			if (boltCooldown <= 0) {
				boltCooldown = 0.2;
				for (const runtime of lanes) {
					if (runtime.spurt && Math.random() > 0.42) {
						spawnLightningBolt(runtime, false);
						spawnSparkBurst(
							runtime.currentX,
							runtime.currentCenterY,
							runtime.palette.spark,
							1,
						);
					}
				}
			}
		}

		// 全局高速速度线（终盘冲刺最强烈，过线后逐渐平息）
		const rushIntensity =
			currentProgress <= 0.06 || currentProgress >= 0.94
				? 0
				: currentProgress < 0.62
					? (currentProgress - 0.06) / 0.56
					: Math.max(0, 1 - (currentProgress - 0.78) / 0.16);
		drawSpeedLines(clamp01(rushIntensity));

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
				ctx.fillStyle = p.color;
				ctx.globalAlpha = p.alpha;
				ctx.beginPath();
				ctx.ellipse(0, 0, p.size, p.height, 0, 0, Math.PI * 2);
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
			if (p.kind === "wind") {
				const grad = ctx.createLinearGradient(p.x, p.y, p.x - p.size, p.y);
				grad.addColorStop(0, "rgba(255, 255, 255, 0)");
				grad.addColorStop(0.28, p.color);
				grad.addColorStop(1, "rgba(255, 255, 255, 0)");
				ctx.strokeStyle = grad;
				ctx.globalAlpha = p.alpha * ratio;
				ctx.lineWidth = p.height * (0.6 + ratio * 0.6);
				ctx.lineCap = "round";
				ctx.beginPath();
				ctx.moveTo(p.x, p.y);
				ctx.lineTo(p.x - p.size, p.y);
				ctx.stroke();
			} else if (p.kind === "ring") {
				const grow = 1 - ratio;
				ctx.strokeStyle = p.color;
				ctx.globalAlpha = p.alpha * ratio;
				ctx.lineWidth = 4.2 * ratio + 1;
				ctx.beginPath();
				ctx.ellipse(
					p.x,
					p.y,
					p.size + grow * 34,
					p.height + grow * 56,
					0,
					0,
					Math.PI * 2,
				);
				ctx.stroke();
			} else if (p.kind === "spark") {
				ctx.translate(p.x, p.y);
				ctx.rotate(p.rot);
				ctx.globalAlpha = p.alpha * ratio;
				ctx.fillStyle = p.color;
				const r = p.size * (0.65 + ratio * 0.55);
				ctx.beginPath();
				ctx.moveTo(0, -r);
				ctx.lineTo(r * 0.34, -r * 0.34);
				ctx.lineTo(r, 0);
				ctx.lineTo(r * 0.34, r * 0.34);
				ctx.lineTo(0, r);
				ctx.lineTo(-r * 0.34, r * 0.34);
				ctx.lineTo(-r, 0);
				ctx.lineTo(-r * 0.34, -r * 0.34);
				ctx.closePath();
				ctx.fill();
			} else {
				ctx.translate(p.x, p.y);
				ctx.rotate(p.rot);
				ctx.globalAlpha = p.alpha * ratio;
				ctx.fillStyle = p.color;
				if (p.kind === "dust") {
					const s = p.size * (0.75 + (1 - ratio) * 0.9);
					ctx.beginPath();
					ctx.arc(0, 0, s * 0.5, 0, Math.PI * 2);
					ctx.fill();
				} else {
					ctx.fillRect(-p.size * 0.5, -p.height * 0.5, p.size, p.height);
				}
			}
			ctx.restore();
			next.push(p);
		}
		particles = next;

		const nextBolts: LightningBolt[] = [];
		for (const bolt of bolts) {
			bolt.life += dt;
			if (bolt.life >= bolt.maxLife) continue;
			const ratio = 1 - bolt.life / bolt.maxLife;
			drawLightningBolt(bolt, ratio);
			nextBolts.push(bolt);
		}
		bolts = nextBolts;

		if (
			(particles.length > 0 || bolts.length > 0) &&
			currentProgress > 0.001 &&
			currentProgress < 0.999
		) {
			rafId = window.requestAnimationFrame(tick);
		} else if (bolts.length > 0 || particles.some((p) => p.kind !== "petal")) {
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
			runtime.goalScreenX =
				runtime.trackLeft + runtime.trackWidth * RACE_GOAL_RATIO;
		}
	}

	function update(raceProgress: number) {
		const progress = clamp01(raceProgress);
		currentProgress = progress;

		// 草坪、前排护栏与远景云朵视差位移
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
				runtime.ribbon.style.clipPath = `inset(0 ${clipRightPct}% 0 0 round 0 18px 18px 0)`;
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
					runtime.trackTop + runtime.trackHeight * 0.88,
				);
				if (Math.random() > 0.25) {
					spawnWindStreak(
						runtime.currentX,
						runtime.currentCenterY,
						pose.spurt ? runtime.palette.wind : "#ffffff",
						pose.spurt,
					);
				}
				if (pose.spurt && Math.random() > 0.32) {
					spawnSparkBurst(
						runtime.currentX,
						runtime.currentCenterY,
						runtime.palette.spark,
						2,
					);
					if (Math.random() > 0.45) {
						spawnLightningBolt(runtime, false);
					}
				}
				spawned = true;
			}

			// 刚切入终盘冲刺：爆出气浪音爆环 + 初始雷弧！
			if (!runtime.prevSpurt && pose.spurt) {
				spawnShockRing(
					runtime.currentX - runtime.runnerWidth * 0.12,
					runtime.currentCenterY,
					runtime.palette.aura,
					false,
				);
				spawnLightningBolt(runtime, true);
				spawnSparkBurst(
					runtime.currentX,
					runtime.currentCenterY,
					runtime.palette.bolt,
					4,
				);
				spawned = true;
			}

			if (!runtime.crossedGoal && pose.crossedGoal) {
				spawnGoalConfetti(runtime);
				spawned = true;
			}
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
		bolts = [];
		windCooldown = 0;
		boltCooldown = 0;
		if (ctx && canvasW > 0 && canvasH > 0) {
			ctx.clearRect(0, 0, canvasW, canvasH);
			seedSakuraPetals();
		}
		for (const runtime of lanes) {
			runtime.prevXRatio = 0;
			runtime.prevSpurt = false;
			runtime.crossedGoal = false;
			runtime.running = false;
			runtime.spurt = false;
		}
		update(0);
	}

	function destroy() {
		destroyed = true;
		if (rafId !== null) {
			window.cancelAnimationFrame(rafId);
			rafId = null;
		}
		particles = [];
		bolts = [];
		if (ctx && canvasW > 0 && canvasH > 0) {
			ctx.clearRect(0, 0, canvasW, canvasH);
		}
	}

	measure();
	update(0);

	return { measure, update, reset, destroy };
}

import type { ParticleKind } from "@/utils/home-courtyard-motion";

/** 冥界·白玉楼统一色板：所有首屏特效只从这里取色。 */
export const COURTYARD_PALETTE = {
	sakura: [255, 196, 214],
	ink: [217, 143, 181],
	butterfly: [201, 167, 255],
	soul: [191, 224, 255],
	lantern: [255, 217, 160],
} as const;

type Rgb = readonly [number, number, number];
const rgba = (c: Rgb, a: number) => `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${a})`;
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (v: number) => {
	const t = clamp01(v);
	return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const TAU = Math.PI * 2;

const STARDUST_COLORS: readonly Rgb[] = [
	[255, 217, 160],
	[255, 196, 214],
	[191, 224, 255],
	[201, 167, 255],
	[196, 236, 200],
];

type VfxKind = ParticleKind | "ink-petal" | "foot-petal";

interface VfxParticle {
	kind: VfxKind;
	x: number;
	y: number;
	vx: number;
	vy: number;
	size: number;
	life: number;
	maxLife: number;
	rotation: number;
	spin: number;
	variant: number;
	gravity: number;
}

interface Petal {
	x: number;
	y: number;
	size: number;
	vx: number;
	vy: number;
	rotation: number;
	spin: number;
	phase: number;
	layer: 0 | 1 | 2;
	alpha: number;
	inkRoll: number;
}

interface Wisp {
	baseX: number;
	baseY: number;
	phase: number;
	radius: number;
	trail: Array<{ x: number; y: number }>;
}

interface Follower {
	x: number;
	y: number;
	vx: number;
	vy: number;
	ready: boolean;
}

export interface CourtyardActorFrame {
	id: string;
	kind: ParticleKind;
	/** 脚底中心（canvas 像素） */
	x: number;
	y: number;
	/** 角色可见高度（px） */
	height: number;
	direction: 1 | -1;
	alpha: number;
}

export interface CourtyardVfxFrame {
	dt: number;
	time: number;
	progress: number;
	depthRatio: number;
	crowdPartFactor: number;
	yuyuko: { x: number; footY: number; height: number };
	actors: readonly CourtyardActorFrame[];
}

const MAX_PARTICLES = 120;
const BUTTERFLY_COUNT = 6;
const LAYER = [
	{ count: 14, size: [4, 7], alpha: 0.38, speed: 0.55 },
	{ count: 14, size: [7, 12], alpha: 0.72, speed: 1 },
	{ count: 5, size: [16, 24], alpha: 0.42, speed: 1.65 },
] as const;

function makeSprite(
	size: number,
	draw: (ctx: CanvasRenderingContext2D, size: number) => void,
): HTMLCanvasElement {
	const canvas = document.createElement("canvas");
	canvas.width = size;
	canvas.height = size;
	const ctx = canvas.getContext("2d");
	if (ctx) {
		ctx.translate(size / 2, size / 2);
		draw(ctx, size);
	}
	return canvas;
}

function glowSprite(color: Rgb) {
	return makeSprite(64, (ctx) => {
		const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 32);
		g.addColorStop(0, rgba(color, 0.95));
		g.addColorStop(0.25, rgba(color, 0.55));
		g.addColorStop(1, rgba(color, 0));
		ctx.fillStyle = g;
		ctx.fillRect(-32, -32, 64, 64);
	});
}

function petalSprite(base: Rgb, tip: Rgb) {
	return makeSprite(48, (ctx) => {
		const s = 40;
		const g = ctx.createLinearGradient(0, -s / 2, 0, s / 2);
		g.addColorStop(0, rgba(tip, 1));
		g.addColorStop(1, rgba(base, 1));
		ctx.fillStyle = g;
		ctx.beginPath();
		// 带缺口的樱瓣
		ctx.moveTo(0, s * 0.5);
		ctx.bezierCurveTo(
			s * 0.5,
			s * 0.22,
			s * 0.42,
			-s * 0.36,
			s * 0.12,
			-s * 0.48,
		);
		ctx.lineTo(0, -s * 0.36);
		ctx.lineTo(-s * 0.12, -s * 0.48);
		ctx.bezierCurveTo(-s * 0.42, -s * 0.36, -s * 0.5, s * 0.22, 0, s * 0.5);
		ctx.fill();
		ctx.strokeStyle = rgba([255, 255, 255], 0.35);
		ctx.lineWidth = 1.2;
		ctx.beginPath();
		ctx.moveTo(0, s * 0.42);
		ctx.lineTo(0, -s * 0.2);
		ctx.stroke();
	});
}

function drawStar(ctx: CanvasRenderingContext2D, r: number) {
	ctx.beginPath();
	for (let i = 0; i < 10; i++) {
		const rr = i % 2 === 0 ? r : r * 0.45;
		const a = -Math.PI / 2 + (i * Math.PI) / 5;
		ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
	}
	ctx.closePath();
	ctx.fill();
}

function drawIceCrystal(ctx: CanvasRenderingContext2D, r: number) {
	ctx.beginPath();
	for (let k = 0; k < 6; k++) {
		const a = (k * Math.PI) / 3;
		const cx = Math.cos(a);
		const sy = Math.sin(a);
		ctx.moveTo(0, 0);
		ctx.lineTo(cx * r, sy * r);
		const bx = cx * r * 0.55;
		const by = sy * r * 0.55;
		const b = r * 0.28;
		ctx.moveTo(bx, by);
		ctx.lineTo(bx + Math.cos(a + 0.7) * b, by + Math.sin(a + 0.7) * b);
		ctx.moveTo(bx, by);
		ctx.lineTo(bx + Math.cos(a - 0.7) * b, by + Math.sin(a - 0.7) * b);
	}
	ctx.stroke();
}

function drawBat(ctx: CanvasRenderingContext2D, r: number, flap: number) {
	const w = r * (0.55 + flap * 0.45);
	ctx.beginPath();
	ctx.moveTo(0, -r * 0.15);
	ctx.quadraticCurveTo(w * 0.6, -r * (0.2 + flap * 0.5), w * 1.6, -r * 0.1);
	ctx.quadraticCurveTo(w * 1.2, r * 0.05, w * 1.15, r * 0.3);
	ctx.quadraticCurveTo(w * 0.7, r * 0.05, w * 0.45, r * 0.35);
	ctx.quadraticCurveTo(w * 0.2, r * 0.1, 0, r * 0.3);
	ctx.quadraticCurveTo(-w * 0.2, r * 0.1, -w * 0.45, r * 0.35);
	ctx.quadraticCurveTo(-w * 0.7, r * 0.05, -w * 1.15, r * 0.3);
	ctx.quadraticCurveTo(-w * 1.2, r * 0.05, -w * 1.6, -r * 0.1);
	ctx.quadraticCurveTo(-w * 0.6, -r * (0.2 + flap * 0.5), 0, -r * 0.15);
	ctx.fill();
}

function drawYinYang(ctx: CanvasRenderingContext2D, r: number) {
	ctx.fillStyle = "#fbf7f2";
	ctx.beginPath();
	ctx.arc(0, 0, r, 0, TAU);
	ctx.fill();
	ctx.fillStyle = "#c2304b";
	ctx.beginPath();
	ctx.arc(0, 0, r, -Math.PI / 2, Math.PI / 2);
	ctx.arc(0, r / 2, r / 2, Math.PI / 2, -Math.PI / 2, true);
	ctx.arc(0, -r / 2, r / 2, Math.PI / 2, -Math.PI / 2);
	ctx.fill();
	ctx.beginPath();
	ctx.arc(0, -r / 2, r * 0.16, 0, TAU);
	ctx.fill();
	ctx.fillStyle = "#fbf7f2";
	ctx.beginPath();
	ctx.arc(0, r / 2, r * 0.16, 0, TAU);
	ctx.fill();
}

export function createCourtyardVfx() {
	const glow = {
		soul: glowSprite(COURTYARD_PALETTE.soul),
		butterfly: glowSprite(COURTYARD_PALETTE.butterfly),
		lantern: glowSprite(COURTYARD_PALETTE.lantern),
		ink: glowSprite(COURTYARD_PALETTE.ink),
		mist: glowSprite([194, 91, 122]),
	};
	const petalImg = petalSprite(COURTYARD_PALETTE.sakura, [255, 238, 244]);
	const inkImg = petalSprite([150, 82, 128], COURTYARD_PALETTE.ink);

	let width = 0;
	let height = 0;
	let petals: Petal[] = [];
	let wisps: Wisp[] = [];
	const particles: VfxParticle[] = [];
	const followers = new Map<string, Follower>();
	let prevProgress = 0;

	const spawnPetal = (layer: 0 | 1 | 2, randomY: boolean): Petal => {
		const cfg = LAYER[layer];
		return {
			x: Math.random() * (width + 160),
			y: randomY ? Math.random() * height : -30,
			size: lerp(cfg.size[0], cfg.size[1], Math.random()),
			vx: -(14 + Math.random() * 18) * cfg.speed,
			vy: (24 + Math.random() * 18) * cfg.speed,
			rotation: Math.random() * TAU,
			spin: (Math.random() - 0.5) * 2,
			phase: Math.random() * TAU,
			layer,
			alpha: cfg.alpha * (0.75 + Math.random() * 0.25),
			inkRoll: Math.random(),
		};
	};

	const resize = (w: number, h: number) => {
		width = w;
		height = h;
		if (petals.length === 0) {
			petals = ([0, 1, 2] as const).flatMap((layer) =>
				Array.from({ length: LAYER[layer].count }, () =>
					spawnPetal(layer, true),
				),
			);
		}
		if (wisps.length === 0) {
			const spots = [
				[0.07, 0.56],
				[0.18, 0.47],
				[0.26, 0.64],
				[0.79, 0.5],
				[0.9, 0.6],
			];
			wisps = spots.map(([x, y], i) => ({
				baseX: x,
				baseY: y,
				phase: i * 1.7,
				radius: 7 + (i % 3) * 2,
				trail: [],
			}));
		}
	};

	const push = (p: VfxParticle) => {
		if (particles.length >= MAX_PARTICLES) particles.shift();
		particles.push(p);
	};

	const base = (
		kind: VfxKind,
		x: number,
		y: number,
		extra: Partial<VfxParticle>,
	): VfxParticle => ({
		kind,
		x,
		y,
		vx: 0,
		vy: 0,
		size: 6,
		life: 0,
		maxLife: 1,
		rotation: Math.random() * TAU,
		spin: 0,
		variant: Math.random(),
		gravity: 0,
		...extra,
	});

	const rand = (a: number, b: number) => a + Math.random() * (b - a);

	/** 角色行走时的常规拖尾粒子 */
	const emit = (kind: ParticleKind, x: number, y: number, dir: 1 | -1) => {
		switch (kind) {
			case "half-phantom":
				return push(
					base(kind, x - dir * 30, y, {
						vx: -dir * rand(6, 14),
						vy: rand(-10, -2),
						size: rand(5, 8),
						maxLife: rand(0.7, 1),
					}),
				);
			case "gap-ribbon":
				return push(
					base(kind, x + rand(-20, 20), y + rand(-30, 10), {
						vx: rand(-20, 20),
						vy: rand(-24, 8),
						size: rand(3, 6),
						maxLife: rand(0.6, 0.9),
						spin: rand(-4, 4),
					}),
				);
			case "ice-crystal": {
				const frost = Math.random() < 0.18;
				return push(
					frost
						? base(kind, x + rand(-10, 10), y + 28, {
								variant: 0,
								size: rand(14, 20),
								maxLife: 1,
							})
						: base(kind, x + rand(-22, 22), y + rand(-24, 0), {
								variant: 1,
								vx: -dir * rand(6, 14),
								vy: rand(10, 24),
								size: rand(4, 7),
								maxLife: rand(0.9, 1.3),
								spin: rand(-2, 2),
							}),
				);
			}
			case "stardust":
				return push(
					base(kind, x - dir * 28, y + rand(-10, 10), {
						vx: -dir * rand(20, 46),
						vy: rand(-14, 10),
						size: rand(3.5, 6.5),
						maxLife: rand(0.7, 1),
						spin: rand(-5, 5),
					}),
				);
			case "ofuda":
				return push(
					base(kind, x + rand(-18, 18), y - 20, {
						vx: rand(-10, 10),
						vy: rand(14, 24),
						size: rand(6, 8),
						maxLife: rand(1.3, 1.8),
						spin: rand(-1.5, 1.5),
					}),
				);
			case "doll-thread":
				return push(
					base(kind, x + rand(-24, 24), y + rand(-30, 0), {
						vx: rand(-8, 8),
						vy: rand(-18, -8),
						size: rand(2.5, 4.5),
						maxLife: rand(0.9, 1.3),
					}),
				);
			case "bat": {
				const mist = Math.random() < 0.4;
				return push(
					mist
						? base(kind, x - dir * 14, y + 20, {
								variant: 0,
								vx: -dir * rand(6, 14),
								vy: rand(-4, 2),
								size: rand(16, 26),
								maxLife: rand(0.9, 1.3),
							})
						: base(kind, x - dir * 10, y, {
								variant: 1,
								vx: -dir * rand(24, 50),
								vy: -rand(26, 50),
								size: rand(5, 8),
								maxLife: rand(0.9, 1.2),
								rotation: 0,
							}),
				);
			}
		}
	};

	/** 点击彩蛋：一次专属的小爆发（≤ 12 粒子） */
	const burst = (kind: ParticleKind, x: number, y: number, dir: 1 | -1) => {
		for (let i = 0; i < 12; i++) {
			const a = (i / 12) * TAU;
			emit(kind, x, y, dir);
			const p = particles[particles.length - 1];
			if (!p) continue;
			p.vx += Math.cos(a) * 50;
			p.vy += Math.sin(a) * 40 - 20;
			p.maxLife *= 1.1;
		}
	};

	const followerFor = (id: string, tx: number, ty: number, dt: number) => {
		let f = followers.get(id);
		if (!f) {
			f = { x: tx, y: ty, vx: 0, vy: 0, ready: true };
			followers.set(id, f);
		}
		const k = 26;
		f.vx += (tx - f.x) * k * dt;
		f.vy += (ty - f.y) * k * dt;
		const damp = Math.exp(-7 * dt);
		f.vx *= damp;
		f.vy *= damp;
		f.x += f.vx * dt;
		f.y += f.vy * dt;
		return f;
	};

	const drawGlow = (
		ctx: CanvasRenderingContext2D,
		img: HTMLCanvasElement,
		x: number,
		y: number,
		size: number,
	) => {
		ctx.drawImage(img, x - size / 2, y - size / 2, size, size);
	};

	const renderAmbient = (
		ctx: CanvasRenderingContext2D,
		f: CourtyardVfxFrame,
	) => {
		const night = smooth(f.progress / 0.85);
		// 人魂：两侧低空漂浮的鬼火
		ctx.globalCompositeOperation = "lighter";
		for (const w of wisps) {
			const x = w.baseX * width + Math.sin(f.time * 0.42 + w.phase) * 22;
			const y =
				w.baseY * height +
				Math.sin(f.time * 0.73 + w.phase * 1.3) * 16 -
				night * 18;
			w.trail.unshift({ x, y });
			if (w.trail.length > 8) w.trail.pop();
			const breath = 0.75 + Math.sin(f.time * 2.2 + w.phase) * 0.25;
			const a = (0.22 + night * 0.55) * breath * (1 - f.crowdPartFactor * 0.3);
			for (let i = w.trail.length - 1; i >= 0; i--) {
				const t = w.trail[i];
				const k = 1 - i / w.trail.length;
				ctx.globalAlpha = a * k * 0.55;
				drawGlow(ctx, glow.soul, t.x, t.y + i * 1.5, w.radius * 3.2 * k);
			}
			ctx.globalAlpha = a;
			drawGlow(ctx, glow.soul, x, y, w.radius * 5);
			ctx.globalAlpha = a * 0.9;
			ctx.fillStyle = "rgba(240, 248, 255, 0.95)";
			ctx.beginPath();
			ctx.arc(x, y, w.radius * 0.38, 0, TAU);
			ctx.fill();
		}
		ctx.globalCompositeOperation = "source-over";
	};

	const renderPetals = (
		ctx: CanvasRenderingContext2D,
		f: CourtyardVfxFrame,
		layers: ReadonlyArray<0 | 1 | 2>,
	) => {
		const rush = 1 + f.depthRatio * (f.progress < 0.72 ? 0.9 : 0.3);
		const inkRatio =
			0.08 +
			smooth((f.progress - 0.3) / 0.5) * 0.24 +
			smooth((f.progress - 0.72) / 0.1) *
				(1 - smooth((f.progress - 0.9) / 0.1)) *
				0.2;
		const cx = f.yuyuko.x;
		const cy = f.yuyuko.footY - f.yuyuko.height * 0.5;
		const flowR = Math.max(60, f.yuyuko.height * 0.6);
		for (const p of petals) {
			if (!layers.includes(p.layer)) continue;
			p.phase += f.dt * (1.1 + p.layer * 0.5);
			let vx = p.vx + Math.sin(p.phase) * 18;
			// 花瓣在幽幽子身边绕流让开
			if (f.progress > 0.12 && p.layer > 0) {
				const dx = p.x - cx;
				const dy = p.y - cy;
				const d = Math.hypot(dx, dy);
				if (d < flowR && d > 1) vx += (dx / d) * (1 - d / flowR) * 140;
			}
			p.x += vx * f.dt * rush;
			p.y += p.vy * f.dt * rush;
			p.rotation += p.spin * f.dt;
			if (p.y > height + 30 || p.x < -40) {
				Object.assign(p, spawnPetal(p.layer, false));
				continue;
			}
			const flip = Math.cos(p.phase * 0.8);
			ctx.save();
			ctx.translate(p.x, p.y);
			ctx.rotate(p.rotation);
			ctx.scale(0.35 + Math.abs(flip) * 0.65, 1);
			ctx.globalAlpha = p.alpha;
			const img = p.inkRoll < inkRatio ? inkImg : petalImg;
			ctx.drawImage(img, -p.size / 2, -p.size / 2, p.size, p.size);
			ctx.restore();
		}
	};

	const drawButterfly = (
		ctx: CanvasRenderingContext2D,
		x: number,
		y: number,
		s: number,
		flap: number,
		heading: number,
		alpha: number,
	) => {
		ctx.globalCompositeOperation = "lighter";
		ctx.globalAlpha = alpha * 0.6;
		drawGlow(ctx, glow.butterfly, x, y, s * 4.2);
		ctx.globalCompositeOperation = "source-over";
		ctx.save();
		ctx.translate(x, y);
		ctx.rotate(heading);
		ctx.globalAlpha = alpha;
		const wx = 0.2 + flap * 0.8;
		ctx.fillStyle = rgba(COURTYARD_PALETTE.butterfly, 0.85);
		for (const side of [-1, 1]) {
			ctx.beginPath();
			ctx.ellipse(
				side * s * 0.55 * wx,
				-s * 0.28,
				s * 0.6 * wx,
				s * 0.5,
				side * 0.5,
				0,
				TAU,
			);
			ctx.fill();
			ctx.beginPath();
			ctx.ellipse(
				side * s * 0.4 * wx,
				s * 0.32,
				s * 0.4 * wx,
				s * 0.34,
				-side * 0.4,
				0,
				TAU,
			);
			ctx.fill();
		}
		ctx.fillStyle = "rgba(255, 244, 252, 0.95)";
		ctx.fillRect(-s * 0.06, -s * 0.5, s * 0.12, s);
		ctx.restore();
	};

	/** 幽幽子主角演出：完全由 progress 驱动，往回滚即倒放。 */
	const renderYuyuko = (
		ctx: CanvasRenderingContext2D,
		f: CourtyardVfxFrame,
	) => {
		const p = f.progress;
		const h = Math.max(40, f.yuyuko.height);
		const ax = f.yuyuko.x;
		const ay = f.yuyuko.footY - h * 0.55;
		const treeX = width * 0.5;
		const treeY = height * 0.3;
		const approach = smooth(p / 0.16);
		const ring = smooth((p - 0.72) / 0.08);
		const s = 7 + f.depthRatio * 9;

		// 越过 0.8：蝶群化作墨樱
		if (prevProgress < 0.8 && p >= 0.8) {
			for (let i = 0; i < 22; i++) {
				const a = (i / 22) * TAU;
				push(
					base(
						"ink-petal",
						ax + Math.cos(a) * h * 0.95,
						ay - h * 0.25 + Math.sin(a) * h * 0.6,
						{
							vx: Math.cos(a) * rand(10, 40),
							vy: rand(10, 40),
							size: rand(9, 15),
							maxLife: rand(1.6, 2.4),
							spin: rand(-2, 2),
							gravity: 18,
						},
					),
				);
			}
		}
		// 行走时脚边扬起樱瓣（随滚动量触发）
		const delta = p - prevProgress;
		if (
			p > 0.15 &&
			p < 0.72 &&
			delta > 0 &&
			Math.random() < Math.min(1, delta * 120)
		) {
			for (let i = 0; i < 2; i++) {
				push(
					base(
						"foot-petal",
						ax + rand(-h * 0.25, h * 0.25),
						f.yuyuko.footY - 4,
						{
							vx: rand(-40, 40),
							vy: -rand(20, 50),
							size: rand(5, 9),
							maxLife: rand(0.8, 1.2),
							spin: rand(-4, 4),
							gravity: 60,
						},
					),
				);
			}
		}

		for (let i = 0; i < BUTTERFLY_COUNT; i++) {
			const appear = smooth((p - 0.01 - i * 0.018) / 0.05);
			if (appear <= 0) continue;
			const fade = i < 2 ? 1 : 1 - smooth((p - 0.8) / 0.07);
			const alpha = appear * fade;
			if (alpha <= 0.01) continue;

			const tx = treeX + Math.cos(f.time * 0.9 + i) * 30 + (i - 2.5) * 18;
			const ty = treeY + Math.sin(f.time * 1.4 + i) * 16;
			const ang = f.time * (0.9 + i * 0.07) + (i * TAU) / BUTTERFLY_COUNT;
			const orbitR = h * (0.34 + 0.06 * Math.sin(f.time * 1.3 + i));
			const restScale = i < 2 && p > 0.85 ? 0.7 : 1;
			const ox = ax + Math.cos(ang) * orbitR * 1.15 * restScale;
			const oy = ay - h * 0.1 + Math.sin(ang) * orbitR * 0.55 * restScale;
			const rAng = (i * TAU) / BUTTERFLY_COUNT + f.time * 0.25;
			const rx = ax + Math.cos(rAng) * h * 0.95;
			const ry = ay - h * 0.25 + Math.sin(rAng) * h * 0.6;
			const ringK = i < 2 ? ring * (1 - smooth((p - 0.85) / 0.08)) : ring;
			const x = lerp(lerp(tx, ox, approach), rx, ringK);
			const y = lerp(lerp(ty, oy, approach), ry, ringK);
			const flap = Math.abs(Math.sin(f.time * 7 + i * 1.7));
			const heading = Math.sin(f.time * 1.6 + i) * 0.35;
			drawButterfly(
				ctx,
				x,
				y,
				s * (0.85 + (i % 3) * 0.12),
				flap,
				heading,
				alpha * 0.9,
			);
		}
		prevProgress = p;
	};

	const renderFollowers = (
		ctx: CanvasRenderingContext2D,
		f: CourtyardVfxFrame,
	) => {
		for (const a of f.actors) {
			if (a.alpha <= 0.05) continue;
			if (a.id === "youmu") {
				// 半灵：弹簧阻尼延迟跟随
				const fw = followerFor(
					a.id,
					a.x - a.direction * 34,
					a.y - a.height * 0.72,
					f.dt,
				);
				const bob = Math.sin(f.time * 2.4) * 4;
				const sp = Math.hypot(fw.vx, fw.vy) || 1;
				const tx = -fw.vx / sp;
				const ty = -fw.vy / sp;
				ctx.globalCompositeOperation = "lighter";
				ctx.globalAlpha = a.alpha * 0.55;
				drawGlow(ctx, glow.soul, fw.x, fw.y + bob, 46);
				ctx.globalCompositeOperation = "source-over";
				ctx.globalAlpha = a.alpha * 0.92;
				ctx.fillStyle = "rgba(246, 250, 255, 0.95)";
				for (let i = 3; i >= 1; i--) {
					ctx.beginPath();
					ctx.arc(
						fw.x +
							(tx || a.direction * -1) * i * 6 +
							Math.sin(f.time * 3 + i) * 2,
						fw.y + bob + (ty || 0.3) * i * 6,
						8 - i * 1.8,
						0,
						TAU,
					);
					ctx.fill();
				}
				ctx.beginPath();
				ctx.arc(fw.x, fw.y + bob, 9, 0, TAU);
				ctx.fill();
			} else if (a.id === "reimu") {
				// 两颗阴阳玉环绕
				for (let i = 0; i < 2; i++) {
					const ang = f.time * 1.8 + i * Math.PI;
					const x = a.x + Math.cos(ang) * a.height * 0.38;
					const y = a.y - a.height * 0.55 + Math.sin(ang) * a.height * 0.12;
					ctx.globalAlpha = a.alpha * (Math.sin(ang) > 0 ? 0.95 : 0.6);
					ctx.save();
					ctx.translate(x, y);
					ctx.rotate(f.time * 3);
					drawYinYang(ctx, 5.5);
					ctx.restore();
				}
			} else if (a.id === "alice") {
				// 上海人偶 + 细丝
				const fw = followerFor(
					a.id,
					a.x + a.direction * 32,
					a.y - a.height * 0.62,
					f.dt,
				);
				const bob = Math.sin(f.time * 2) * 3;
				const dx = fw.x;
				const dy = fw.y + bob;
				ctx.globalAlpha = a.alpha * 0.4;
				ctx.strokeStyle = rgba(COURTYARD_PALETTE.lantern, 0.9);
				ctx.lineWidth = 0.8;
				ctx.beginPath();
				ctx.moveTo(a.x + a.direction * 10, a.y - a.height * 0.42);
				ctx.quadraticCurveTo((a.x + dx) / 2, dy - 14, dx, dy - 7);
				ctx.stroke();
				ctx.globalAlpha = a.alpha * 0.95;
				ctx.fillStyle = "#7aa7e8";
				ctx.beginPath();
				ctx.moveTo(dx, dy - 2);
				ctx.lineTo(dx + 6, dy + 9);
				ctx.lineTo(dx - 6, dy + 9);
				ctx.closePath();
				ctx.fill();
				ctx.fillStyle = "#fbf7f2";
				ctx.fillRect(dx - 2.2, dy + 1, 4.4, 6);
				ctx.fillStyle = "#ffe8d6";
				ctx.beginPath();
				ctx.arc(dx, dy - 5, 4.2, 0, TAU);
				ctx.fill();
				ctx.fillStyle = "#f6d36b";
				ctx.beginPath();
				ctx.arc(dx, dy - 6, 4.6, Math.PI, TAU);
				ctx.fill();
				ctx.fillStyle = "#e0475f";
				ctx.fillRect(dx - 3, dy - 10.5, 6, 1.8);
			}
		}
		ctx.globalAlpha = 1;
	};

	const renderParticles = (
		ctx: CanvasRenderingContext2D,
		f: CourtyardVfxFrame,
	) => {
		const scale = Math.max(0.15, 1 - f.crowdPartFactor * 0.78);
		for (let i = particles.length - 1; i >= 0; i--) {
			const p = particles[i];
			p.life += f.dt;
			if (p.life >= p.maxLife) {
				particles.splice(i, 1);
				continue;
			}
			p.vy += p.gravity * f.dt;
			p.x += p.vx * f.dt;
			p.y += p.vy * f.dt;
			p.rotation += p.spin * f.dt;
			const fade = 1 - p.life / p.maxLife;
			const own = p.kind === "ink-petal" || p.kind === "foot-petal";
			const alpha = fade * (own ? 0.9 : 0.8 * scale);
			ctx.save();
			ctx.translate(p.x, p.y);
			ctx.globalAlpha = alpha;
			switch (p.kind) {
				case "ink-petal":
				case "foot-petal":
					ctx.rotate(p.rotation);
					ctx.scale(0.4 + Math.abs(Math.cos(p.life * 4)) * 0.6, 1);
					ctx.drawImage(
						p.kind === "ink-petal" ? inkImg : petalImg,
						-p.size / 2,
						-p.size / 2,
						p.size,
						p.size,
					);
					break;
				case "half-phantom":
					ctx.globalCompositeOperation = "lighter";
					drawGlow(ctx, glow.soul, 0, 0, p.size * (2 + (1 - fade) * 2));
					break;
				case "gap-ribbon":
					ctx.rotate(p.rotation);
					ctx.globalCompositeOperation = "lighter";
					drawGlow(ctx, glow.butterfly, 0, 0, p.size * 4);
					ctx.globalCompositeOperation = "source-over";
					ctx.fillStyle = rgba(COURTYARD_PALETTE.butterfly, 0.95);
					ctx.beginPath();
					ctx.moveTo(0, -p.size);
					ctx.lineTo(p.size * 0.5, 0);
					ctx.lineTo(0, p.size);
					ctx.lineTo(-p.size * 0.5, 0);
					ctx.closePath();
					ctx.fill();
					break;
				case "ice-crystal":
					if (p.variant === 0) {
						ctx.globalAlpha = alpha * 0.4;
						ctx.fillStyle = "rgba(235, 246, 255, 0.9)";
						ctx.beginPath();
						ctx.ellipse(
							0,
							0,
							p.size * (1 + (1 - fade) * 0.4),
							p.size * 0.28,
							0,
							0,
							TAU,
						);
						ctx.fill();
					} else {
						ctx.rotate(p.rotation);
						ctx.strokeStyle = rgba(COURTYARD_PALETTE.soul, 0.95);
						ctx.lineWidth = 1.3;
						drawIceCrystal(ctx, p.size);
					}
					break;
				case "stardust": {
					ctx.rotate(p.rotation);
					const c =
						STARDUST_COLORS[Math.floor(p.variant * STARDUST_COLORS.length)];
					ctx.fillStyle = rgba(c, 0.95);
					drawStar(ctx, p.size * (0.6 + fade * 0.4));
					break;
				}
				case "ofuda": {
					ctx.rotate(Math.sin(p.rotation) * 0.6);
					ctx.scale(Math.cos(p.life * 3 + p.variant * 6), 1);
					const w = p.size * 0.7;
					const hh = p.size * 1.6;
					ctx.fillStyle = "rgba(252, 248, 240, 0.96)";
					ctx.fillRect(-w / 2, -hh / 2, w, hh);
					ctx.fillStyle = "rgba(194, 48, 75, 0.9)";
					ctx.fillRect(-w / 2, -hh / 2, w, hh * 0.16);
					ctx.fillRect(-w * 0.12, -hh * 0.2, w * 0.24, hh * 0.55);
					break;
				}
				case "doll-thread":
					ctx.globalCompositeOperation = "lighter";
					drawGlow(ctx, glow.lantern, 0, 0, p.size * 4);
					ctx.globalCompositeOperation = "source-over";
					ctx.fillStyle = rgba(COURTYARD_PALETTE.lantern, 1);
					ctx.fillRect(-p.size * 0.15, -p.size, p.size * 0.3, p.size * 2);
					ctx.fillRect(-p.size, -p.size * 0.15, p.size * 2, p.size * 0.3);
					break;
				case "bat":
					if (p.variant === 0) {
						ctx.globalAlpha = alpha * 0.35;
						drawGlow(ctx, glow.mist, 0, 0, p.size * (2 + (1 - fade)));
					} else {
						ctx.fillStyle = "rgba(78, 22, 48, 0.9)";
						drawBat(ctx, p.size, Math.abs(Math.sin(p.life * 16)));
					}
					break;
			}
			ctx.restore();
		}
		ctx.globalAlpha = 1;
		ctx.globalCompositeOperation = "source-over";
	};

	const render = (ctx: CanvasRenderingContext2D, f: CourtyardVfxFrame) => {
		if (width <= 0 || height <= 0) return;
		ctx.clearRect(0, 0, width, height);
		renderPetals(ctx, f, [0]);
		renderAmbient(ctx, f);
		renderFollowers(ctx, f);
		renderParticles(ctx, f);
		renderPetals(ctx, f, [1]);
		renderYuyuko(ctx, f);
		renderPetals(ctx, f, [2]);
		ctx.globalAlpha = 1;
	};

	return { resize, render, emit, burst };
}

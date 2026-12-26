import type {
	ParticleKind,
	StrollerGaitState,
} from "@/utils/home-courtyard-motion";

/** 冥界·白玉楼统一色板：所有首屏特效只从这里取色。 */
export const COURTYARD_PALETTE = {
	sakura: [255, 196, 214],
	ink: [217, 143, 181],
	butterfly: [201, 167, 255],
	soul: [191, 224, 255],
	lantern: [255, 217, 160],
	crimson: [216, 78, 116],
	jade: [188, 242, 226],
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

const PRISM_COLORS: readonly Rgb[] = [
	[255, 178, 198],
	[255, 217, 160],
	[218, 242, 178],
	[188, 242, 226],
	[191, 224, 255],
	[201, 167, 255],
	[236, 176, 232],
];

type VfxKind =
	| ParticleKind
	| "ink-petal"
	| "foot-petal"
	| "sword-slash"
	| "frost-ring"
	| "step-ripple"
	| "icicle-lance"
	| "gungnir-spear"
	| "seal-orb";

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
	plane: "back" | "front";
}

interface MasterSparkBeam {
	x: number;
	y: number;
	dir: 1 | -1;
	life: number;
	maxLife: number;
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

interface RibbonTrail {
	points: Array<{ x: number; y: number }>;
}

export interface CourtyardActorFrame {
	id: string;
	kind: ParticleKind;
	/** 脚底中心（canvas 像素，已含跳跃高度偏移） */
	x: number;
	y: number;
	/** 地面投影脚底 Y（不含跳跃高度偏移，用于地面法阵/冰霜环） */
	groundY: number;
	/** 角色可见高度（px） */
	height: number;
	direction: 1 | -1;
	actionMode: StrollerGaitState["actionMode"];
	alpha: number;
}

export interface CourtyardVfxFrame {
	dt: number;
	time: number;
	progress: number;
	depthRatio: number;
	crowdPartFactor: number;
	yuyuko: {
		x: number;
		footY: number;
		height: number;
		stepIndex: number;
		isWalking: boolean;
	};
	actors: readonly CourtyardActorFrame[];
}

const MAX_PARTICLES = 150;
const BUTTERFLY_COUNT = 8;
const LAYER = [
	{ count: 14, size: [4, 7], alpha: 0.36, speed: 0.55 },
	{ count: 14, size: [7, 12], alpha: 0.72, speed: 1 },
	{ count: 5, size: [16, 24], alpha: 0.42, speed: 1.62 },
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
		g.addColorStop(0.28, rgba(color, 0.52));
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
		const rr = i % 2 === 0 ? r : r * 0.44;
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
		sakura: glowSprite(COURTYARD_PALETTE.sakura),
		lantern: glowSprite(COURTYARD_PALETTE.lantern),
		ink: glowSprite(COURTYARD_PALETTE.ink),
		crimson: glowSprite(COURTYARD_PALETTE.crimson),
		jade: glowSprite(COURTYARD_PALETTE.jade),
	};
	const petalImg = petalSprite(COURTYARD_PALETTE.sakura, [255, 240, 246]);
	const inkImg = petalSprite([146, 78, 126], COURTYARD_PALETTE.ink);

	let width = 0;
	let height = 0;
	let petals: Petal[] = [];
	let wisps: Wisp[] = [];
	const particles: VfxParticle[] = [];
	const beams: MasterSparkBeam[] = [];
	const ribbons = new Map<string, RibbonTrail>();
	const grimoireBoost = new Map<string, number>();
	let prevProgress = 0;
	let prevYuyukoStep = -1;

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
				[0.18, 0.46],
				[0.29, 0.62],
				[0.74, 0.48],
				[0.9, 0.58],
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
		plane: "front",
		...extra,
	});

	const rand = (a: number, b: number) => a + Math.random() * (b - a);

	const drawGlow = (
		ctx: CanvasRenderingContext2D,
		img: HTMLCanvasElement,
		x: number,
		y: number,
		size: number,
	) => {
		ctx.drawImage(img, x - size / 2, y - size / 2, size, size);
	};

	/** 角色行走/飞行时的常规细节粒子 */
	const emit = (
		kind: ParticleKind,
		x: number,
		y: number,
		dir: 1 | -1,
		groundY = y + 30,
	) => {
		switch (kind) {
			case "half-phantom":
				// 苍青半灵磷光微尘（从原图自带半灵处轻柔逸散）
				return push(
					base(kind, x - dir * 28 + rand(-6, 6), y - 8 + rand(-8, 8), {
						vx: -dir * rand(8, 18),
						vy: rand(-12, -3),
						size: rand(3.5, 6),
						maxLife: rand(0.65, 0.95),
					}),
				);
			case "gap-ribbon":
				// 境界紫方格残片 + 红结微芒
				return push(
					base(kind, x + rand(-18, 18), y + rand(-28, 12), {
						vx: rand(-16, 16),
						vy: rand(-20, 8),
						size: rand(3.2, 5.8),
						maxLife: rand(0.65, 0.95),
						spin: rand(-3.5, 3.5),
					}),
				);
			case "ice-crystal":
				return push(
					base(kind, x + rand(-20, 20), y + rand(-22, 4), {
						variant: 1,
						vx: -dir * rand(5, 14) + rand(-6, 6),
						vy: rand(10, 22),
						size: rand(4.2, 6.8),
						maxLife: rand(0.95, 1.35),
						spin: rand(-2.2, 2.2),
					}),
				);
			case "stardust":
				// 八卦炉五色彗星尾流（从扫帚尾部喷出）
				return push(
					base(kind, x - dir * 30 + rand(-5, 5), y + 4 + rand(-8, 8), {
						vx: -dir * rand(28, 56),
						vy: rand(-10, 14),
						size: rand(3.8, 6.8),
						maxLife: rand(0.7, 1.05),
						spin: rand(-5, 5),
					}),
				);
			case "ofuda":
				// 博丽红白灵札（受风摇摆飘落）
				return push(
					base(kind, x + rand(-18, 18), y - 16, {
						vx: rand(-8, 8),
						vy: rand(13, 22),
						size: rand(5.8, 7.8),
						maxLife: rand(1.35, 1.85),
						spin: rand(-1.4, 1.4),
					}),
				);
			case "doll-thread":
				// 魔导书页升起的七色棱晶微芒（位于原图红皮魔导书一侧 x + dir * 18）
				return push(
					base(kind, x + dir * 18 + rand(-12, 12), y - 8 + rand(-12, 8), {
						vx: rand(-7, 7),
						vy: rand(-20, -9),
						size: rand(3, 5.2),
						maxLife: rand(0.95, 1.35),
						spin: rand(-2.5, 2.5),
					}),
				);
			case "bat": {
				const isMist = Math.random() < 0.42;
				return push(
					isMist
						? base(kind, x - dir * 16 + rand(-10, 10), groundY - 12, {
								variant: 0,
								vx: -dir * rand(6, 15),
								vy: rand(-4, 2),
								size: rand(18, 28),
								maxLife: rand(0.95, 1.35),
								plane: "back",
							})
						: base(kind, x - dir * 12, y - 6 + rand(-10, 10), {
								variant: 1,
								vx: -dir * rand(24, 48),
								vy: -rand(20, 44),
								size: rand(4.8, 7.6),
								maxLife: rand(0.9, 1.25),
								rotation: 0,
							}),
				);
			}
		}
	};

	/** 角色动作关键节点触发的招牌小演出（拔刀剑气、落地冰环、驻足开魔导阵、隙间迸发、压弯星环） */
	const accent = (
		kind: ParticleKind,
		x: number,
		y: number,
		dir: 1 | -1,
		groundY = y + 30,
	) => {
		switch (kind) {
			case "half-phantom": {
				// 楼观剑新月剑气弧 + 2 片斩落樱瓣
				push(
					base("sword-slash", x + dir * 16, y - 4, {
						vx: dir * 26,
						vy: -4,
						size: 34,
						maxLife: 0.42,
						rotation: dir === 1 ? -0.35 : Math.PI + 0.35,
						variant: dir,
					}),
				);
				for (let i = 0; i < 2; i++) {
					push(
						base("foot-petal", x + dir * 20 + rand(-8, 8), y - 6, {
							vx: dir * rand(18, 42),
							vy: rand(-22, 8),
							size: rand(6, 9),
							maxLife: rand(0.85, 1.2),
							spin: rand(-5, 5),
							gravity: 42,
						}),
					);
				}
				break;
			}
			case "ice-crystal":
				// 脚尖落地瞬间在地面绽开六角冰霜环（后景地面层）
				push(
					base("frost-ring", x, groundY - 3, {
						size: 26,
						maxLife: 0.85,
						plane: "back",
					}),
				);
				break;
			case "gap-ribbon":
				for (let i = 0; i < 5; i++) {
					const a = (i / 5) * TAU + Math.random() * 0.5;
					push(
						base("gap-ribbon", x + Math.cos(a) * 8, y - 10 + Math.sin(a) * 18, {
							vx: Math.cos(a) * 26,
							vy: Math.sin(a) * 22,
							size: rand(4, 6.5),
							maxLife: 0.72,
							spin: rand(-4, 4),
						}),
					);
				}
				break;
			case "stardust":
				for (let i = 0; i < 4; i++) {
					emit("stardust", x, y, dir, groundY);
				}
				break;
			case "doll-thread":
				grimoireBoost.set("alice", 1);
				break;
			case "ofuda":
				emit("ofuda", x, y, dir, groundY);
				break;
			case "bat":
				for (let i = 0; i < 2; i++) {
					push(
						base("bat", x, y - 6, {
							variant: 1,
							vx: -dir * rand(28, 52),
							vy: -rand(24, 48),
							size: rand(5.5, 8),
							maxLife: 1.05,
						}),
					);
				}
				break;
		}
	};

	/** 点击彩蛋：每位角色独一无二的原作符卡级小爆发 */
	const burst = (
		kind: ParticleKind,
		x: number,
		y: number,
		dir: 1 | -1,
		groundY = y + 30,
	) => {
		switch (kind) {
			case "half-phantom": {
				// 妖梦：「弦月斩」交叉双剑气 + 纷飞樱瓣
				for (const tilt of [-0.55, 0.55]) {
					push(
						base("sword-slash", x + dir * 12, y - 8, {
							vx: dir * 32,
							vy: tilt * 14,
							size: 46,
							maxLife: 0.52,
							rotation: (dir === 1 ? 0 : Math.PI) + tilt,
							variant: dir,
						}),
					);
				}
				for (let i = 0; i < 8; i++) {
					const a = (i / 8) * TAU;
					push(
						base("foot-petal", x, y - 6, {
							vx: Math.cos(a) * rand(35, 68),
							vy: Math.sin(a) * rand(25, 55) - 18,
							size: rand(6, 10),
							maxLife: rand(0.9, 1.35),
							spin: rand(-6, 6),
							gravity: 48,
						}),
					);
				}
				break;
			}
			case "ice-crystal": {
				// 琪露诺：「完美冻结 ⑨」9 向冰锥棱晶齐射 + 脚下大冰环
				push(
					base("frost-ring", x, groundY - 3, {
						size: 44,
						maxLife: 1.05,
						plane: "back",
					}),
				);
				for (let i = 0; i < 9; i++) {
					const a = -Math.PI / 2 + (i / 9) * TAU;
					push(
						base("icicle-lance", x, y - 8, {
							vx: Math.cos(a) * 78,
							vy: Math.sin(a) * 68,
							size: 11,
							rotation: a,
							maxLife: 0.72,
						}),
					);
				}
				break;
			}
			case "stardust": {
				// 魔理沙：迷你「恋符 · Master Spark」彩虹魔炮光束 + 后坐星屑！
				beams.push({ x: x + dir * 24, y: y - 4, dir, life: 0, maxLife: 0.58 });
				for (let i = 0; i < 10; i++) {
					const spread = rand(-0.65, 0.65);
					const sp = rand(45, 95);
					push(
						base("stardust", x + dir * 18, y - 4, {
							vx: Math.cos(spread) * sp * (i < 6 ? dir : -dir * 0.5),
							vy: Math.sin(spread) * sp - 8,
							size: rand(4.5, 8),
							maxLife: rand(0.65, 0.95),
							spin: rand(-7, 7),
						}),
					);
				}
				break;
			}
			case "ofuda": {
				// 灵梦：「灵符 · 梦想封印」6 枚光玉 + 6 张博丽御札螺旋飞旋
				for (let i = 0; i < 6; i++) {
					const a = (i / 6) * TAU;
					push(
						base("seal-orb", x, y - 10, {
							vx: Math.cos(a) * 64,
							vy: Math.sin(a) * 54 - 10,
							size: 9,
							variant: i / 6,
							maxLife: 0.85,
						}),
					);
					push(
						base("ofuda", x, y - 10, {
							vx: Math.cos(a + 0.52) * 46,
							vy: Math.sin(a + 0.52) * 40 - 16,
							size: 7.2,
							maxLife: 1.15,
							spin: rand(-4, 4),
							gravity: 24,
						}),
					);
				}
				break;
			}
			case "doll-thread": {
				// 爱丽丝：七色魔导阵盛放 + 彩虹棱晶四散
				grimoireBoost.set("alice", 1.4);
				for (let i = 0; i < 10; i++) {
					const a = (i / 10) * TAU;
					push(
						base("doll-thread", x, y - 10, {
							vx: Math.cos(a) * 48,
							vy: Math.sin(a) * 38 - 16,
							size: rand(4.2, 6.5),
							variant: i / 10,
							maxLife: 0.95,
						}),
					);
				}
				break;
			}
			case "bat": {
				// 蕾米莉亚：「神枪 · 冈格尼尔」绯红神枪斜贯 + 群蝠惊飞
				push(
					base("gungnir-spear", x + dir * 14, y - 14, {
						vx: dir * 210,
						vy: 42,
						size: 64,
						rotation: Math.atan2(42, dir * 210),
						maxLife: 0.48,
					}),
				);
				for (let i = 0; i < 9; i++) {
					const a = (i / 9) * TAU;
					push(
						base("bat", x, y - 10, {
							variant: 1,
							vx: Math.cos(a) * rand(38, 76),
							vy: Math.sin(a) * rand(30, 62) - 22,
							size: rand(5.5, 8.5),
							maxLife: rand(0.85, 1.2),
						}),
					);
				}
				break;
			}
			case "gap-ribbon": {
				// 八云紫：境界裂隙紫晶与红结飞旋扩散
				for (let i = 0; i < 12; i++) {
					const a = (i / 12) * TAU;
					push(
						base("gap-ribbon", x, y - 12, {
							vx: Math.cos(a) * 54,
							vy: Math.sin(a) * 44 - 8,
							size: rand(4.5, 7.2),
							maxLife: 0.88,
							spin: rand(-5, 5),
						}),
					);
				}
				break;
			}
		}
	};

	const renderAmbient = (
		ctx: CanvasRenderingContext2D,
		f: CourtyardVfxFrame,
	) => {
		const night = smooth(f.progress / 0.85);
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
			const a = (0.2 + night * 0.52) * breath * (1 - f.crowdPartFactor * 0.28);
			for (let i = w.trail.length - 1; i >= 0; i--) {
				const t = w.trail[i];
				const k = 1 - i / w.trail.length;
				ctx.globalAlpha = a * k * 0.52;
				drawGlow(ctx, glow.soul, t.x, t.y + i * 1.5, w.radius * 3.2 * k);
			}
			ctx.globalAlpha = a;
			drawGlow(ctx, glow.soul, x, y, w.radius * 5);
			ctx.globalAlpha = a * 0.9;
			ctx.fillStyle = "rgba(240, 248, 255, 0.95)";
			ctx.beginPath();
			ctx.arc(x, y, w.radius * 0.36, 0, TAU);
			ctx.fill();
		}
		ctx.globalCompositeOperation = "source-over";
	};

	const updatePetals = (f: CourtyardVfxFrame) => {
		const rush = 1 + f.depthRatio * (f.progress < 0.72 ? 0.88 : 0.28);
		const cx = f.yuyuko.x;
		const cy = f.yuyuko.footY - f.yuyuko.height * 0.5;
		const flowR = Math.max(64, f.yuyuko.height * 0.62);
		for (const p of petals) {
			p.phase += f.dt * (1.1 + p.layer * 0.5);
			let vx = p.vx + Math.sin(p.phase) * 18;
			if (f.progress > 0.12 && p.layer > 0) {
				const dx = p.x - cx;
				const dy = p.y - cy;
				const d = Math.hypot(dx, dy);
				if (d < flowR && d > 1) vx += (dx / d) * (1 - d / flowR) * 145;
			}
			p.x += vx * f.dt * rush;
			p.y += p.vy * f.dt * rush;
			p.rotation += p.spin * f.dt;
			if (p.y > height + 30 || p.x < -40) {
				Object.assign(p, spawnPetal(p.layer, false));
			}
		}
	};

	const drawPetalLayers = (
		ctx: CanvasRenderingContext2D,
		f: CourtyardVfxFrame,
		layers: ReadonlyArray<0 | 1 | 2>,
	) => {
		const inkRatio =
			0.08 +
			smooth((f.progress - 0.3) / 0.5) * 0.24 +
			smooth((f.progress - 0.72) / 0.1) *
				(1 - smooth((f.progress - 0.9) / 0.1)) *
				0.22;
		for (const p of petals) {
			if (!layers.includes(p.layer)) continue;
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
		pinkTint: boolean,
	) => {
		const wingColor = pinkTint
			? COURTYARD_PALETTE.sakura
			: COURTYARD_PALETTE.butterfly;
		ctx.globalCompositeOperation = "lighter";
		ctx.globalAlpha = alpha * 0.58;
		drawGlow(ctx, pinkTint ? glow.sakura : glow.butterfly, x, y, s * 4.4);
		ctx.globalCompositeOperation = "source-over";
		ctx.save();
		ctx.translate(x, y);
		ctx.rotate(heading);
		ctx.globalAlpha = alpha;
		const wx = 0.22 + flap * 0.78;
		ctx.fillStyle = rgba(wingColor, 0.88);
		for (const side of [-1, 1]) {
			ctx.beginPath();
			ctx.ellipse(
				side * s * 0.56 * wx,
				-s * 0.28,
				s * 0.62 * wx,
				s * 0.5,
				side * 0.48,
				0,
				TAU,
			);
			ctx.fill();
			ctx.beginPath();
			ctx.ellipse(
				side * s * 0.4 * wx,
				s * 0.32,
				s * 0.42 * wx,
				s * 0.34,
				-side * 0.4,
				0,
				TAU,
			);
			ctx.fill();
		}
		// 翅翼内侧浅粉高光斑
		ctx.fillStyle = "rgba(255, 240, 250, 0.52)";
		for (const side of [-1, 1]) {
			ctx.beginPath();
			ctx.arc(side * s * 0.42 * wx, -s * 0.24, s * 0.16 * wx, 0, TAU);
			ctx.fill();
		}
		ctx.fillStyle = "rgba(255, 246, 254, 0.95)";
		ctx.fillRect(-s * 0.055, -s * 0.48, s * 0.11, s * 0.96);
		ctx.restore();
	};

	/** 幽幽子主角演出：支持 3D 前后层遮挡（后半轨蝶群走 backCtx 绕过幽幽子身后） */
	const renderYuyuko = (
		backCtx: CanvasRenderingContext2D,
		frontCtx: CanvasRenderingContext2D,
		f: CourtyardVfxFrame,
	) => {
		const p = f.progress;
		const h = Math.max(40, f.yuyuko.height);
		const ax = f.yuyuko.x;
		const ay = f.yuyuko.footY - h * 0.55;
		const treeX = width * 0.5;
		const treeY = height * 0.28;
		const approach = smooth(p / 0.16);
		const ring = smooth((p - 0.72) / 0.08);
		const s = 6.8 + f.depthRatio * 9;

		// 1. 越过 0.80：反魂蝶法阵化作墨樱花雨
		if (prevProgress < 0.8 && p >= 0.8) {
			for (let i = 0; i < 24; i++) {
				const a = (i / 24) * TAU;
				push(
					base(
						"ink-petal",
						ax + Math.cos(a) * h * 0.92,
						ay - h * 0.22 + Math.sin(a) * h * 0.56,
						{
							vx: Math.cos(a) * rand(12, 42),
							vy: rand(12, 42),
							size: rand(9, 15),
							maxLife: rand(1.6, 2.4),
							spin: rand(-2.2, 2.2),
							gravity: 18,
						},
					),
				);
			}
		}

		// 2. 精确对齐每一步落脚：石板幽蓝灵波涟漪（后景地面）+ 脚尖扬起樱瓣（前景）
		if (
			f.yuyuko.isWalking &&
			f.yuyuko.stepIndex !== prevYuyukoStep &&
			prevYuyukoStep !== -1 &&
			p > prevProgress
		) {
			const stepSide = f.yuyuko.stepIndex % 2 === 0 ? -1 : 1;
			const stepX = ax + stepSide * h * 0.08;
			push(
				base("step-ripple", stepX, f.yuyuko.footY - 3, {
					size: 16 + f.depthRatio * 34,
					maxLife: 0.75,
					plane: "back",
				}),
			);
			for (let i = 0; i < 3; i++) {
				push(
					base(
						"foot-petal",
						stepX + rand(-h * 0.14, h * 0.14),
						f.yuyuko.footY - 4,
						{
							vx: stepSide * rand(10, 36) + rand(-18, 18),
							vy: -rand(22, 48),
							size: rand(5, 9),
							maxLife: rand(0.85, 1.25),
							spin: rand(-4, 4),
							gravity: 56,
						},
					),
				);
			}
		}
		prevYuyukoStep = f.yuyuko.isWalking ? f.yuyuko.stepIndex : -1;

		// 3. 8 只 3D 环绕反魂蝶（z < 0 画在 backCtx 穿过幽幽子身后，z >= 0 画在 frontCtx 掠过身前）
		for (let i = 0; i < BUTTERFLY_COUNT; i++) {
			const appear = smooth((p - 0.01 - i * 0.015) / 0.05);
			if (appear <= 0) continue;
			const fade = i < 2 ? 1 : 1 - smooth((p - 0.8) / 0.07);
			const alpha = appear * fade;
			if (alpha <= 0.01) continue;

			const tx = treeX + Math.cos(f.time * 0.9 + i) * 32 + (i - 3.5) * 15;
			const ty = treeY + Math.sin(f.time * 1.4 + i) * 16;
			const ang =
				f.time * (0.88 + (i % 3) * 0.08) + (i * TAU) / BUTTERFLY_COUNT;
			const depthZ = Math.sin(ang); // -1 (behind Yuyuko) .. +1 (in front of Yuyuko)
			const orbitR = h * (0.36 + 0.05 * Math.sin(f.time * 1.2 + i));
			const ox = ax + Math.cos(ang) * orbitR * 1.18;
			const oy = ay - h * 0.08 + depthZ * orbitR * 0.34 - Math.cos(ang * 2) * 6;

			const rAng = (i * TAU) / BUTTERFLY_COUNT + f.time * 0.28;
			const rx = ax + Math.cos(rAng) * h * 0.92;
			const ry = ay - h * 0.22 + Math.sin(rAng) * h * 0.56;

			// 余韵阶段（p > 0.85）：前 2 只蝶轻巧停驻在对话框左右两侧扇翅
			const perchT = i < 2 ? smooth((p - 0.84) / 0.08) : 0;
			const perchSide = i === 0 ? -1 : 1;
			const px = ax + perchSide * Math.min(210, width * 0.17);
			const py =
				Math.max(72, f.yuyuko.footY - h - 38) + Math.sin(f.time * 2.2 + i) * 4;

			const ringK = i < 2 ? ring * (1 - perchT) : ring;
			const baseX = lerp(lerp(tx, ox, approach), rx, ringK);
			const baseY = lerp(lerp(ty, oy, approach), ry, ringK);
			const x = lerp(baseX, px, perchT);
			const y = lerp(baseY, py, perchT);

			const isBehind =
				approach > 0.35 && ring < 0.35 && perchT < 0.2 && depthZ < 0;
			const targetCtx = isBehind ? backCtx : frontCtx;
			const depthScale = isBehind
				? 0.82 + (depthZ + 1) * 0.14
				: 0.96 + depthZ * 0.14;
			const flap = Math.abs(
				Math.sin(f.time * (perchT > 0.5 ? 4.2 : 7.2) + i * 1.7),
			);
			const heading =
				perchT > 0.5
					? perchSide * -0.22
					: Math.cos(ang) * -0.28 + Math.sin(f.time * 1.6 + i) * 0.18;

			drawButterfly(
				targetCtx,
				x,
				y,
				s * (0.82 + (i % 3) * 0.1) * depthScale,
				flap,
				heading,
				alpha * (isBehind ? 0.76 : 0.92),
				i % 3 === 1,
			);
		}
		prevProgress = p;
	};

	/** 角色专属常驻伴随特效（前后景精确分层，绝不与原图自带半灵/人偶重复） */
	const renderCompanions = (
		backCtx: CanvasRenderingContext2D,
		frontCtx: CanvasRenderingContext2D,
		f: CourtyardVfxFrame,
	) => {
		for (const [key, val] of grimoireBoost) {
			const next = val - f.dt * 1.1;
			if (next <= 0) grimoireBoost.delete(key);
			else grimoireBoost.set(key, next);
		}

		const companionFade = Math.max(0, 1 - f.crowdPartFactor * 0.88);
		if (companionFade <= 0.02) return;

		for (const rawActor of f.actors) {
			const a = { ...rawActor, alpha: rawActor.alpha * companionFade };
			if (a.alpha <= 0.05) continue;

			if (a.id === "youmu") {
				// 妖梦原图自带半灵（位于 x - dir * h * 0.27, y - h * 0.41）：为其牵引一条丝滑灵气尾带，不画重复白球
				const anchorX = a.x - a.direction * a.height * 0.27;
				const anchorY = a.y - a.height * 0.41 + Math.sin(f.time * 3.1) * 3.2;
				let trail = ribbons.get(a.id);
				if (!trail) {
					trail = { points: [] };
					ribbons.set(a.id, trail);
				}
				trail.points.unshift({ x: anchorX, y: anchorY });
				if (trail.points.length > 10) trail.points.pop();

				frontCtx.save();
				frontCtx.globalCompositeOperation = "lighter";
				for (let i = 1; i < trail.points.length; i++) {
					const pt = trail.points[i];
					const k = 1 - i / trail.points.length;
					frontCtx.globalAlpha = a.alpha * k * 0.34;
					drawGlow(
						frontCtx,
						glow.jade,
						pt.x - a.direction * i * 2.2,
						pt.y,
						22 * k + 6,
					);
				}
				frontCtx.restore();
			} else if (a.id === "cirno") {
				// 琪露诺冰翼背后的柔和寒气光晕（后景层）
				backCtx.save();
				backCtx.globalCompositeOperation = "lighter";
				backCtx.globalAlpha = a.alpha * (0.24 + Math.sin(f.time * 2.8) * 0.06);
				drawGlow(
					backCtx,
					glow.soul,
					a.x,
					a.y - a.height * 0.48,
					a.height * 0.72,
				);
				backCtx.restore();
			} else if (a.id === "reimu") {
				// 灵梦双阴阳玉 3D 环绕：转到身后（sin < 0）画在 backCtx，转到身前画在 frontCtx！
				for (let i = 0; i < 2; i++) {
					const ang = f.time * 1.85 + i * Math.PI;
					const depth = Math.sin(ang);
					const x = a.x + Math.cos(ang) * a.height * 0.38;
					const y = a.y - a.height * 0.52 + depth * a.height * 0.11;
					const target = depth < 0 ? backCtx : frontCtx;
					const orbScale = 0.86 + (depth + 1) * 0.12;
					target.save();
					target.globalCompositeOperation = "lighter";
					target.globalAlpha = a.alpha * 0.32;
					drawGlow(target, glow.crimson, x, y, 22 * orbScale);
					target.globalCompositeOperation = "source-over";
					target.globalAlpha = a.alpha * (depth >= 0 ? 0.94 : 0.62);
					target.translate(x, y);
					target.rotate(f.time * 3.2);
					drawYinYang(target, 5.2 * orbScale);
					target.restore();
				}
			} else if (a.id === "alice") {
				// 1. 精细金色操偶丝线：连接爱丽丝手部与原图自带的上海人偶（x - dir * h * 0.27, y - h * 0.31）
				const handX = a.x - a.direction * a.height * 0.06;
				const handY = a.y - a.height * 0.44;
				const dollX = a.x - a.direction * a.height * 0.27;
				const dollY = a.y - a.height * 0.31;
				frontCtx.save();
				frontCtx.strokeStyle = rgba(COURTYARD_PALETTE.lantern, 0.62 * a.alpha);
				frontCtx.lineWidth = 0.85;
				for (let sIdx = 0; sIdx < 2; sIdx++) {
					const sag = 7 + sIdx * 4 + Math.sin(f.time * 2.6 + sIdx) * 2.2;
					frontCtx.beginPath();
					frontCtx.moveTo(handX, handY + sIdx * 2);
					frontCtx.quadraticCurveTo(
						(handX + dollX) * 0.5,
						(handY + dollY) * 0.5 + sag,
						dollX,
						dollY + (sIdx === 0 ? -4 : 2),
					);
					frontCtx.stroke();
				}
				frontCtx.globalCompositeOperation = "lighter";
				frontCtx.globalAlpha = a.alpha * 0.38;
				drawGlow(frontCtx, glow.lantern, dollX, dollY, 20);
				frontCtx.restore();

				// 2. 驻足翻阅魔导书或点击时：脚下地面展开旋转七色魔导法阵（后景地面层）
				const reading = a.actionMode === "pause" ? 1 : 0;
				const boost = grimoireBoost.get("alice") ?? 0;
				const circleK = Math.min(1, Math.max(reading * 0.78, boost));
				if (circleK > 0.04) {
					const rx = a.height * 0.44 * (0.85 + circleK * 0.2);
					const ry = rx * 0.32;
					backCtx.save();
					backCtx.translate(a.x, a.groundY - 3);
					backCtx.globalCompositeOperation = "lighter";
					backCtx.strokeStyle = rgba(
						COURTYARD_PALETTE.butterfly,
						a.alpha * circleK * 0.55,
					);
					backCtx.lineWidth = 1.2;
					backCtx.beginPath();
					backCtx.ellipse(0, 0, rx, ry, 0, 0, TAU);
					backCtx.stroke();
					for (let k = 0; k < 7; k++) {
						const ang = f.time * 1.6 + (k / 7) * TAU;
						const px = Math.cos(ang) * rx;
						const py = Math.sin(ang) * ry;
						backCtx.fillStyle = rgba(PRISM_COLORS[k], a.alpha * circleK * 0.85);
						backCtx.beginPath();
						backCtx.arc(px, py, 2.2, 0, TAU);
						backCtx.fill();
					}
					backCtx.restore();
				}
			}
		}
	};

	const updateParticlesAndBeams = (f: CourtyardVfxFrame) => {
		for (let i = particles.length - 1; i >= 0; i--) {
			const p = particles[i];
			p.life += f.dt;
			if (p.life >= p.maxLife) {
				particles.splice(i, 1);
				continue;
			}
			p.vy += p.gravity * f.dt;
			if (p.kind === "ofuda") {
				// 灵符纸片随风摇摆下落
				p.x += (p.vx + Math.sin(p.life * 5.2 + p.variant * 6) * 22) * f.dt;
			} else {
				p.x += p.vx * f.dt;
			}
			p.y += p.vy * f.dt;
			p.rotation += p.spin * f.dt;
		}
		for (let i = beams.length - 1; i >= 0; i--) {
			beams[i].life += f.dt;
			if (beams[i].life >= beams[i].maxLife) {
				beams.splice(i, 1);
			}
		}
	};

	const drawParticlesOnPlane = (
		ctx: CanvasRenderingContext2D,
		f: CourtyardVfxFrame,
		plane: "back" | "front",
	) => {
		const scale = Math.max(0.18, 1 - f.crowdPartFactor * 0.72);
		for (const p of particles) {
			if (p.plane !== plane) continue;
			const fade = 1 - p.life / p.maxLife;
			const own =
				p.kind === "ink-petal" ||
				p.kind === "foot-petal" ||
				p.kind === "step-ripple";
			const alpha = fade * (own ? 0.9 : 0.84 * scale);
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
				case "step-ripple": {
					const grow = 0.45 + (1 - fade) * 0.85;
					ctx.globalCompositeOperation = "lighter";
					ctx.strokeStyle = rgba(COURTYARD_PALETTE.sakura, alpha * 0.55);
					ctx.lineWidth = 1.4;
					ctx.beginPath();
					ctx.ellipse(0, 0, p.size * grow, p.size * grow * 0.3, 0, 0, TAU);
					ctx.stroke();
					break;
				}
				case "frost-ring": {
					const grow = 0.4 + (1 - fade) * 0.85;
					const rx = p.size * grow;
					const ry = rx * 0.32;
					ctx.globalCompositeOperation = "lighter";
					ctx.strokeStyle = rgba(COURTYARD_PALETTE.soul, alpha * 0.75);
					ctx.lineWidth = 1.5;
					ctx.beginPath();
					for (let k = 0; k < 6; k++) {
						const a = (k / 6) * TAU;
						const px = Math.cos(a) * rx;
						const py = Math.sin(a) * ry;
						if (k === 0) ctx.moveTo(px, py);
						else ctx.lineTo(px, py);
					}
					ctx.closePath();
					ctx.stroke();
					ctx.fillStyle = rgba(COURTYARD_PALETTE.soul, alpha * 0.22);
					ctx.fill();
					break;
				}
				case "sword-slash": {
					// 楼观剑新月剑气弧光
					ctx.rotate(p.rotation);
					ctx.globalCompositeOperation = "lighter";
					const r = p.size * (0.75 + (1 - fade) * 0.35);
					ctx.strokeStyle = rgba(COURTYARD_PALETTE.jade, alpha * 0.95);
					ctx.lineWidth = 3.2 * fade + 0.8;
					ctx.lineCap = "round";
					ctx.beginPath();
					ctx.arc(0, 0, r, -0.82, 0.82);
					ctx.stroke();
					ctx.strokeStyle = "rgba(255, 255, 255, 0.95)";
					ctx.lineWidth = 1.4 * fade;
					ctx.beginPath();
					ctx.arc(0, 0, r * 1.02, -0.62, 0.62);
					ctx.stroke();
					break;
				}
				case "icicle-lance": {
					ctx.rotate(p.rotation);
					ctx.globalCompositeOperation = "lighter";
					drawGlow(ctx, glow.soul, 0, 0, p.size * 2.4);
					ctx.globalCompositeOperation = "source-over";
					ctx.fillStyle = "rgba(232, 248, 255, 0.95)";
					ctx.beginPath();
					ctx.moveTo(p.size * 1.3, 0);
					ctx.lineTo(-p.size * 0.5, -p.size * 0.32);
					ctx.lineTo(-p.size * 0.8, 0);
					ctx.lineTo(-p.size * 0.5, p.size * 0.32);
					ctx.closePath();
					ctx.fill();
					break;
				}
				case "gungnir-spear": {
					ctx.rotate(p.rotation);
					ctx.globalCompositeOperation = "lighter";
					drawGlow(ctx, glow.crimson, 0, 0, p.size * 1.3);
					ctx.strokeStyle = rgba(COURTYARD_PALETTE.crimson, alpha);
					ctx.lineWidth = 4.5 * fade;
					ctx.lineCap = "round";
					ctx.beginPath();
					ctx.moveTo(-p.size, 0);
					ctx.lineTo(p.size, 0);
					ctx.stroke();
					ctx.strokeStyle = "rgba(255, 236, 242, 0.96)";
					ctx.lineWidth = 1.8 * fade;
					ctx.beginPath();
					ctx.moveTo(-p.size * 0.6, 0);
					ctx.lineTo(p.size * 1.05, 0);
					ctx.stroke();
					break;
				}
				case "seal-orb": {
					const c = PRISM_COLORS[Math.floor(p.variant * PRISM_COLORS.length)];
					ctx.globalCompositeOperation = "lighter";
					drawGlow(ctx, glow.sakura, 0, 0, p.size * 3.8);
					ctx.fillStyle = rgba(c, alpha * 0.9);
					ctx.beginPath();
					ctx.arc(0, 0, p.size * 0.65, 0, TAU);
					ctx.fill();
					ctx.fillStyle = "rgba(255, 252, 255, 0.95)";
					ctx.beginPath();
					ctx.arc(0, 0, p.size * 0.32, 0, TAU);
					ctx.fill();
					break;
				}
				case "half-phantom":
					ctx.globalCompositeOperation = "lighter";
					drawGlow(ctx, glow.jade, 0, 0, p.size * (2.2 + (1 - fade) * 1.8));
					break;
				case "gap-ribbon":
					ctx.rotate(p.rotation);
					ctx.globalCompositeOperation = "lighter";
					drawGlow(ctx, glow.butterfly, 0, 0, p.size * 3.8);
					ctx.globalCompositeOperation = "source-over";
					ctx.fillStyle =
						p.variant < 0.3
							? rgba(COURTYARD_PALETTE.crimson, 0.92)
							: rgba(COURTYARD_PALETTE.butterfly, 0.95);
					ctx.strokeStyle = "rgba(255, 236, 250, 0.7)";
					ctx.lineWidth = 0.8;
					ctx.beginPath();
					ctx.moveTo(0, -p.size);
					ctx.lineTo(p.size * 0.58, 0);
					ctx.lineTo(0, p.size);
					ctx.lineTo(-p.size * 0.58, 0);
					ctx.closePath();
					ctx.fill();
					ctx.stroke();
					break;
				case "ice-crystal":
					ctx.rotate(p.rotation);
					ctx.strokeStyle = rgba(COURTYARD_PALETTE.soul, 0.95);
					ctx.lineWidth = 1.3;
					drawIceCrystal(ctx, p.size);
					break;
				case "stardust": {
					const c = PRISM_COLORS[Math.floor(p.variant * PRISM_COLORS.length)];
					ctx.globalCompositeOperation = "lighter";
					drawGlow(ctx, glow.lantern, 0, 0, p.size * 3.2);
					ctx.globalCompositeOperation = "source-over";
					ctx.rotate(p.rotation);
					ctx.fillStyle = rgba(c, 0.96);
					drawStar(ctx, p.size * (0.62 + fade * 0.38));
					break;
				}
				case "ofuda": {
					ctx.rotate(Math.sin(p.rotation) * 0.55);
					ctx.scale(Math.cos(p.life * 3.2 + p.variant * 6), 1);
					const w = p.size * 0.72;
					const hh = p.size * 1.62;
					ctx.fillStyle = "rgba(253, 249, 242, 0.96)";
					ctx.fillRect(-w / 2, -hh / 2, w, hh);
					ctx.fillStyle = "rgba(198, 48, 76, 0.9)";
					ctx.fillRect(-w / 2, -hh / 2, w, hh * 0.17);
					ctx.fillRect(-w * 0.13, -hh * 0.2, w * 0.26, hh * 0.56);
					break;
				}
				case "doll-thread": {
					const c = PRISM_COLORS[Math.floor(p.variant * PRISM_COLORS.length)];
					ctx.rotate(p.rotation);
					ctx.globalCompositeOperation = "lighter";
					drawGlow(ctx, glow.lantern, 0, 0, p.size * 3.8);
					ctx.globalCompositeOperation = "source-over";
					ctx.fillStyle = rgba(c, 0.95);
					ctx.beginPath();
					ctx.moveTo(0, -p.size);
					ctx.lineTo(p.size * 0.65, 0);
					ctx.lineTo(0, p.size);
					ctx.lineTo(-p.size * 0.65, 0);
					ctx.closePath();
					ctx.fill();
					break;
				}
				case "bat":
					if (p.variant === 0) {
						ctx.globalAlpha = alpha * 0.34;
						drawGlow(ctx, glow.crimson, 0, 0, p.size * (2 + (1 - fade)));
					} else {
						ctx.globalCompositeOperation = "lighter";
						ctx.globalAlpha = alpha * 0.35;
						drawGlow(ctx, glow.crimson, 0, 0, p.size * 2.8);
						ctx.globalCompositeOperation = "source-over";
						ctx.globalAlpha = alpha;
						ctx.fillStyle = "rgba(74, 18, 44, 0.92)";
						drawBat(ctx, p.size, Math.abs(Math.sin(p.life * 17)));
					}
					break;
			}
			ctx.restore();
		}
		ctx.globalAlpha = 1;
		ctx.globalCompositeOperation = "source-over";
	};

	const renderBeams = (ctx: CanvasRenderingContext2D) => {
		for (const b of beams) {
			const t = b.life / b.maxLife;
			const env =
				Math.sin(Math.min(1, t / 0.22) * (Math.PI / 2)) *
				(1 - smooth((t - 0.45) / 0.55));
			if (env <= 0.01) continue;
			const len =
				Math.min(width * 0.36, 380) * (0.45 + 0.55 * smooth(t / 0.18));
			const halfW = 15 * env;
			ctx.save();
			ctx.translate(b.x, b.y);
			ctx.scale(b.dir, 1);
			ctx.globalCompositeOperation = "lighter";

			// 八卦炉炮口魔导光环
			ctx.strokeStyle = rgba(COURTYARD_PALETTE.lantern, env * 0.85);
			ctx.lineWidth = 2;
			ctx.beginPath();
			ctx.ellipse(0, 0, 6, halfW * 1.35, 0, 0, TAU);
			ctx.stroke();

			// 外层彩虹星光包边
			const outerGrad = ctx.createLinearGradient(0, 0, len, 0);
			outerGrad.addColorStop(0, rgba(COURTYARD_PALETTE.lantern, env * 0.85));
			outerGrad.addColorStop(0.45, rgba(COURTYARD_PALETTE.sakura, env * 0.72));
			outerGrad.addColorStop(
				0.8,
				rgba(COURTYARD_PALETTE.butterfly, env * 0.45),
			);
			outerGrad.addColorStop(1, rgba(COURTYARD_PALETTE.soul, 0));
			ctx.fillStyle = outerGrad;
			ctx.beginPath();
			ctx.moveTo(0, -halfW);
			ctx.lineTo(len, -halfW * 1.35);
			ctx.lineTo(len, halfW * 1.35);
			ctx.lineTo(0, halfW);
			ctx.closePath();
			ctx.fill();

			// 内核炽白魔炮束
			const coreGrad = ctx.createLinearGradient(0, 0, len * 0.92, 0);
			coreGrad.addColorStop(0, `rgba(255, 255, 255, ${env * 0.96})`);
			coreGrad.addColorStop(0.7, `rgba(255, 248, 230, ${env * 0.75})`);
			coreGrad.addColorStop(1, "rgba(255, 255, 255, 0)");
			ctx.fillStyle = coreGrad;
			ctx.beginPath();
			ctx.moveTo(0, -halfW * 0.44);
			ctx.lineTo(len * 0.92, -halfW * 0.25);
			ctx.lineTo(len * 0.92, halfW * 0.25);
			ctx.lineTo(0, halfW * 0.44);
			ctx.closePath();
			ctx.fill();
			ctx.restore();
		}
		ctx.globalCompositeOperation = "source-over";
	};

	const render = (
		frontCtx: CanvasRenderingContext2D,
		backCtx: CanvasRenderingContext2D | null,
		f: CourtyardVfxFrame,
	) => {
		if (width <= 0 || height <= 0) return;
		const rear = backCtx ?? frontCtx;
		frontCtx.clearRect(0, 0, width, height);
		if (backCtx) backCtx.clearRect(0, 0, width, height);

		updatePetals(f);
		updateParticlesAndBeams(f);

		// 后景层（位于所有角色与幽幽子身后）：远樱、鬼火、地面冰环/魔导阵/绯雾、后半轨反魂蝶与阴阳玉
		drawPetalLayers(rear, f, [0]);
		renderAmbient(rear, f);
		drawParticlesOnPlane(rear, f, "back");

		// 伴随特效 & 幽幽子 3D 双层蝶群（同时向 rear 与 frontCtx 投射前后景）
		renderCompanions(rear, frontCtx, f);
		drawParticlesOnPlane(frontCtx, f, "front");
		renderBeams(frontCtx);
		drawPetalLayers(frontCtx, f, [1]);
		renderYuyuko(rear, frontCtx, f);
		drawPetalLayers(frontCtx, f, [2]);

		frontCtx.globalAlpha = 1;
		rear.globalAlpha = 1;
	};

	return { resize, render, emit, accent, burst };
}

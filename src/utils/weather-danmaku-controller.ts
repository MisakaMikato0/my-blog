import { waitForPageLoaderHidden } from "@/utils/page-loader-controller.js";

type BulletKind =
	| "scale-sakura"
	| "scale-violet"
	| "rice-cyan"
	| "rice-jade"
	| "ofuda-crimson"
	| "star-amber"
	| "butterfly-sakura"
	| "orb-soul";

interface SpriteEntry {
	canvas: HTMLCanvasElement;
	halfW: number;
	halfH: number;
	/** true 表示精灵朝向沿速度切线旋转（机头朝 +X 绘制） */
	directional: boolean;
	spinSpeed: number;
	trailColor: string;
	sparkColor: string;
}

interface AssemblyPiece {
	el: HTMLElement;
	cx: number;
	cy: number;
	width: number;
	height: number;
	revealAt: number;
	revealed: boolean;
	weight: number;
}

interface TrailPoint {
	x: number;
	y: number;
}

interface DanmakuBullet {
	kind: BulletKind;
	spawnAt: number;
	apexAt: number;
	impactAt: number;
	ox: number;
	oy: number;
	ax: number;
	ay: number;
	ctrlX: number;
	ctrlY: number;
	tx: number;
	ty: number;
	swirl: number;
	scale: number;
	baseAngle: number;
	impacted: boolean;
	trail: TrailPoint[];
}

interface CancelPetal {
	x: number;
	y: number;
	vx: number;
	vy: number;
	rot: number;
	vRot: number;
	size: number;
	bornAt: number;
	lifeMs: number;
	color: string;
	isPetal: boolean;
}

const CANVAS_BLEED_X = 84;
const CANVAS_BLEED_Y = 52;
const SHELL_REVEAL_MS = 930;
const TOTAL_DURATION_MS = 1840;

let cachedAtlasDpr = 0;
let cachedAtlas: Record<BulletKind, SpriteEntry> | null = null;

function clamp01(v: number): number {
	if (v <= 0) return 0;
	if (v >= 1) return 1;
	return v;
}

function easeOutQuart(t: number): number {
	const inv = 1 - t;
	return 1 - inv * inv * inv * inv;
}

function easeInOutCubic(t: number): number {
	return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
}

function createSpriteCanvas(
	w: number,
	h: number,
	dpr: number,
	draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
): HTMLCanvasElement {
	const canvas = document.createElement("canvas");
	canvas.width = Math.ceil(w * dpr);
	canvas.height = Math.ceil(h * dpr);
	const ctx = canvas.getContext("2d");
	if (ctx) {
		ctx.scale(dpr, dpr);
		draw(ctx, w, h);
	}
	return canvas;
}

function drawScaleSprite(
	ctx: CanvasRenderingContext2D,
	w: number,
	h: number,
	rimColor: string,
	glowColor: string,
): void {
	const cx = w * 0.5;
	const cy = h * 0.5;
	ctx.save();
	ctx.translate(cx, cy);

	const glow = ctx.createRadialGradient(0, 0, 1, 0, 0, w * 0.46);
	glow.addColorStop(0, glowColor);
	glow.addColorStop(1, "rgba(255,255,255,0)");
	ctx.fillStyle = glow;
	ctx.fillRect(-cx, -cy, w, h);

	// 东方经典鳞弹（箭头弧翼，朝 +X）
	ctx.beginPath();
	ctx.moveTo(9.5, 0);
	ctx.quadraticCurveTo(1.5, -7.2, -7.8, -5.6);
	ctx.quadraticCurveTo(-3.4, 0, -7.8, 5.6);
	ctx.quadraticCurveTo(1.5, 7.2, 9.5, 0);
	ctx.closePath();
	ctx.fillStyle = rimColor;
	ctx.fill();

	// 高亮白芯
	ctx.beginPath();
	ctx.moveTo(6.4, 0);
	ctx.quadraticCurveTo(0.8, -3.7, -4.2, -2.9);
	ctx.quadraticCurveTo(-1.5, 0, -4.2, 2.9);
	ctx.quadraticCurveTo(0.8, 3.7, 6.4, 0);
	ctx.closePath();
	ctx.fillStyle = "#ffffff";
	ctx.fill();
	ctx.restore();
}

function drawRiceSprite(
	ctx: CanvasRenderingContext2D,
	w: number,
	h: number,
	rimColor: string,
	glowColor: string,
): void {
	const cx = w * 0.5;
	const cy = h * 0.5;
	ctx.save();
	ctx.translate(cx, cy);

	const glow = ctx.createRadialGradient(0, 0, 1, 0, 0, w * 0.45);
	glow.addColorStop(0, glowColor);
	glow.addColorStop(1, "rgba(255,255,255,0)");
	ctx.fillStyle = glow;
	ctx.fillRect(-cx, -cy, w, h);

	// 东方经典米弹（两端尖锐梭形，朝 +X）
	ctx.beginPath();
	ctx.moveTo(9.8, 0);
	ctx.quadraticCurveTo(0, -4.4, -9.8, 0);
	ctx.quadraticCurveTo(0, 4.4, 9.8, 0);
	ctx.closePath();
	ctx.fillStyle = rimColor;
	ctx.fill();

	ctx.beginPath();
	ctx.moveTo(6.5, 0);
	ctx.quadraticCurveTo(0, -2.2, -6.5, 0);
	ctx.quadraticCurveTo(0, 2.2, 6.5, 0);
	ctx.closePath();
	ctx.fillStyle = "#ffffff";
	ctx.fill();
	ctx.restore();
}

function drawOfudaSprite(
	ctx: CanvasRenderingContext2D,
	w: number,
	h: number,
): void {
	const cx = w * 0.5;
	const cy = h * 0.5;
	ctx.save();
	ctx.translate(cx, cy);

	const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, w * 0.48);
	glow.addColorStop(0, "rgba(251, 113, 133, 0.52)");
	glow.addColorStop(1, "rgba(251, 113, 133, 0)");
	ctx.fillStyle = glow;
	ctx.fillRect(-cx, -cy, w, h);

	// 博丽灵梦式御札弹（朱红镶边灵符 + 符文墨迹，朝 +X）
	const rw = 16.5;
	const rh = 10.5;
	ctx.fillStyle = "#fff5f7";
	ctx.strokeStyle = "#e11d48";
	ctx.lineWidth = 1.6;
	ctx.beginPath();
	ctx.roundRect(-rw * 0.5, -rh * 0.5, rw, rh, 1.8);
	ctx.fill();
	ctx.stroke();

	// 内框与朱砂符纹
	ctx.strokeStyle = "rgba(225, 29, 72, 0.78)";
	ctx.lineWidth = 1;
	ctx.strokeRect(-rw * 0.5 + 2.2, -rh * 0.5 + 2, rw - 4.4, rh - 4);

	ctx.beginPath();
	ctx.moveTo(-3.6, 0);
	ctx.lineTo(3.8, 0);
	ctx.moveTo(-1.2, -1.8);
	ctx.lineTo(-1.2, 1.8);
	ctx.moveTo(1.8, -1.6);
	ctx.lineTo(1.8, 1.6);
	ctx.stroke();
	ctx.restore();
}

function drawStarSprite(
	ctx: CanvasRenderingContext2D,
	w: number,
	h: number,
): void {
	const cx = w * 0.5;
	const cy = h * 0.5;
	ctx.save();
	ctx.translate(cx, cy);

	const glow = ctx.createRadialGradient(0, 0, 1.5, 0, 0, w * 0.46);
	glow.addColorStop(0, "rgba(251, 191, 36, 0.62)");
	glow.addColorStop(1, "rgba(251, 191, 36, 0)");
	ctx.fillStyle = glow;
	ctx.fillRect(-cx, -cy, w, h);

	const drawStarPath = (outerR: number, innerR: number) => {
		ctx.beginPath();
		for (let i = 0; i < 10; i++) {
			const r = i % 2 === 0 ? outerR : innerR;
			const a = (i * Math.PI) / 5 - Math.PI * 0.5;
			const px = Math.cos(a) * r;
			const py = Math.sin(a) * r;
			if (i === 0) ctx.moveTo(px, py);
			else ctx.lineTo(px, py);
		}
		ctx.closePath();
	};

	drawStarPath(8.2, 3.8);
	ctx.fillStyle = "#f59e0b";
	ctx.fill();

	drawStarPath(5.1, 2.3);
	ctx.fillStyle = "#ffffff";
	ctx.fill();
	ctx.restore();
}

function drawButterflySprite(
	ctx: CanvasRenderingContext2D,
	w: number,
	h: number,
): void {
	const cx = w * 0.5;
	const cy = h * 0.5;
	ctx.save();
	ctx.translate(cx, cy);

	const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, w * 0.48);
	glow.addColorStop(0, "rgba(244, 114, 182, 0.58)");
	glow.addColorStop(1, "rgba(217, 70, 239, 0)");
	ctx.fillStyle = glow;
	ctx.fillRect(-cx, -cy, w, h);

	// 幽幽子冥蝶弹（四翼朝 +X 飞行）
	const drawWings = (scale: number, fill: string) => {
		ctx.save();
		ctx.scale(scale, scale);
		ctx.fillStyle = fill;
		// 上前翼 + 下前翼
		for (const sign of [-1, 1]) {
			ctx.beginPath();
			ctx.moveTo(1.2, 0);
			ctx.bezierCurveTo(6.8, sign * 2.2, 8.2, sign * 9.8, 0.5, sign * 8.4);
			ctx.bezierCurveTo(-2.4, sign * 7.6, -2.0, sign * 2.6, 1.2, 0);
			ctx.fill();

			ctx.beginPath();
			ctx.moveTo(-0.8, 0);
			ctx.bezierCurveTo(-2.8, sign * 3.8, -8.4, sign * 7.6, -7.2, sign * 3.2);
			ctx.bezierCurveTo(-6.5, sign * 1.1, -3.2, sign * 0.8, -0.8, 0);
			ctx.fill();
		}
		ctx.restore();
	};

	drawWings(1, "#ec4899");
	drawWings(0.62, "#ffffff");
	ctx.restore();
}

function drawOrbSprite(
	ctx: CanvasRenderingContext2D,
	w: number,
	h: number,
): void {
	const cx = w * 0.5;
	const cy = h * 0.5;
	// 实心高光幽冥中玉（不使用空心线框圈）
	const grad = ctx.createRadialGradient(cx, cy, 1.2, cx, cy, w * 0.46);
	grad.addColorStop(0, "#ffffff");
	grad.addColorStop(0.34, "#ffffff");
	grad.addColorStop(0.56, "#f472b6");
	grad.addColorStop(0.76, "rgba(168, 85, 247, 0.55)");
	grad.addColorStop(1, "rgba(168, 85, 247, 0)");
	ctx.fillStyle = grad;
	ctx.fillRect(0, 0, w, h);
}

function getBulletSpriteAtlas(dpr: number): Record<BulletKind, SpriteEntry> {
	if (cachedAtlas && cachedAtlasDpr === dpr) {
		return cachedAtlas;
	}
	cachedAtlasDpr = dpr;
	cachedAtlas = {
		"scale-sakura": {
			canvas: createSpriteCanvas(28, 24, dpr, (ctx, w, h) =>
				drawScaleSprite(ctx, w, h, "#ff4d8d", "rgba(255, 77, 141, 0.56)"),
			),
			halfW: 14,
			halfH: 12,
			directional: true,
			spinSpeed: 0,
			trailColor: "rgba(255, 112, 166, 0.44)",
			sparkColor: "#ff7aa8",
		},
		"scale-violet": {
			canvas: createSpriteCanvas(28, 24, dpr, (ctx, w, h) =>
				drawScaleSprite(ctx, w, h, "#a855f7", "rgba(168, 85, 247, 0.54)"),
			),
			halfW: 14,
			halfH: 12,
			directional: true,
			spinSpeed: 0,
			trailColor: "rgba(192, 132, 252, 0.42)",
			sparkColor: "#d8b4fe",
		},
		"rice-cyan": {
			canvas: createSpriteCanvas(28, 18, dpr, (ctx, w, h) =>
				drawRiceSprite(ctx, w, h, "#38bdf8", "rgba(56, 189, 248, 0.54)"),
			),
			halfW: 14,
			halfH: 9,
			directional: true,
			spinSpeed: 0,
			trailColor: "rgba(125, 211, 252, 0.42)",
			sparkColor: "#7dd3fc",
		},
		"rice-jade": {
			canvas: createSpriteCanvas(28, 18, dpr, (ctx, w, h) =>
				drawRiceSprite(ctx, w, h, "#10b981", "rgba(52, 211, 153, 0.52)"),
			),
			halfW: 14,
			halfH: 9,
			directional: true,
			spinSpeed: 0,
			trailColor: "rgba(110, 231, 183, 0.42)",
			sparkColor: "#6ee7b7",
		},
		"ofuda-crimson": {
			canvas: createSpriteCanvas(30, 24, dpr, drawOfudaSprite),
			halfW: 15,
			halfH: 12,
			directional: true,
			spinSpeed: 0,
			trailColor: "rgba(251, 113, 133, 0.42)",
			sparkColor: "#fda4af",
		},
		"star-amber": {
			canvas: createSpriteCanvas(26, 26, dpr, drawStarSprite),
			halfW: 13,
			halfH: 13,
			directional: false,
			spinSpeed: 0.0075,
			trailColor: "rgba(251, 191, 36, 0.4)",
			sparkColor: "#fde68a",
		},
		"butterfly-sakura": {
			canvas: createSpriteCanvas(30, 30, dpr, drawButterflySprite),
			halfW: 15,
			halfH: 15,
			directional: true,
			spinSpeed: 0,
			trailColor: "rgba(244, 114, 182, 0.45)",
			sparkColor: "#fbcfe8",
		},
		"orb-soul": {
			canvas: createSpriteCanvas(28, 28, dpr, drawOrbSprite),
			halfW: 14,
			halfH: 14,
			directional: false,
			spinSpeed: 0,
			trailColor: "rgba(232, 121, 249, 0.44)",
			sparkColor: "#f5d0fe",
		},
	};
	return cachedAtlas;
}

function queryDesktopPieceElements(container: HTMLElement): HTMLElement[] {
	const selectors = [
		".layout-frame__topline",
		".layout-frame__wide-grid .layout-frame__hero",
		".layout-frame__wide-grid .layout-frame__icon",
		".layout-frame__wide-grid .layout-frame__metric",
		".layout-frame__wide-grid .layout-frame__pollution > span",
		".layout-frame__footer",
	];
	const result: HTMLElement[] = [];
	for (const sel of selectors) {
		for (const el of container.querySelectorAll<HTMLElement>(sel)) {
			result.push(el);
		}
	}
	return result;
}

function measureStageAndPieces(container: HTMLElement): {
	cardW: number;
	cardH: number;
	pieces: AssemblyPiece[];
} {
	const content = container.querySelector<HTMLElement>(
		"[data-weather-content]",
	);
	const wasHidden = Boolean(content?.classList.contains("weather-hidden"));
	if (wasHidden) {
		container.dataset.danmakuMeasuring = "true";
	}

	const cardRect = container.getBoundingClientRect();
	const cardW = Math.max(cardRect.width, 640);
	const cardH = Math.max(cardRect.height, 286);
	const ox = CANVAS_BLEED_X + cardW * 0.5;
	const oy = CANVAS_BLEED_Y + cardH * 0.48;

	const rawElements = queryDesktopPieceElements(container);
	const pieces: AssemblyPiece[] = [];

	rawElements.forEach((el, idx) => {
		const r = el.getBoundingClientRect();
		const hasBox = r.width > 2 && r.height > 2;
		const cx = hasBox
			? CANVAS_BLEED_X + (r.left - cardRect.left) + r.width * 0.5
			: ox;
		const cy = hasBox
			? CANVAS_BLEED_Y + (r.top - cardRect.top) + r.height * 0.5
			: oy;
		const width = hasBox ? r.width : 84;
		const height = hasBox ? r.height : 36;

		const isHero = el.classList.contains("layout-frame__hero");
		const isIcon = el.classList.contains("layout-frame__icon");
		const isTopline = el.classList.contains("layout-frame__topline");
		const isFooter = el.classList.contains("layout-frame__footer");

		// 按空间波次依次由弹幕归位结晶：顶栏/主温度/天气大图标率先成型，随后 12 格指标斜向铺开，最后 6 枚污染胶囊与底栏收束
		let revealAt = 1090 + idx * 18;
		if (isTopline) revealAt = 1010;
		else if (isHero) revealAt = 1055;
		else if (isIcon) revealAt = 1075;
		else if (isFooter) revealAt = 1435;

		const weight = isHero ? 14 : isIcon ? 7 : isTopline || isFooter ? 5 : 4;

		// 预设微位移矢量（顺着弹幕汇入方向轻轻落锁）
		const dx = cx - ox;
		const dy = cy - oy;
		const dist = Math.hypot(dx, dy) || 1;
		const offsetX = (-dx / dist) * 18;
		const offsetY = (-dy / dist) * 14;
		el.style.setProperty("--danmaku-from-x", `${offsetX.toFixed(1)}px`);
		el.style.setProperty("--danmaku-from-y", `${offsetY.toFixed(1)}px`);
		el.dataset.danmakuPiece = "hidden";

		pieces.push({
			el,
			cx,
			cy,
			width,
			height,
			revealAt,
			revealed: false,
			weight,
		});
	});

	if (wasHidden) {
		delete container.dataset.danmakuMeasuring;
	}

	return { cardW, cardH, pieces };
}

function buildChoreographedBarrage(
	cardW: number,
	cardH: number,
	pieces: AssemblyPiece[],
): DanmakuBullet[] {
	const ox = CANVAS_BLEED_X + cardW * 0.5;
	const oy = CANVAS_BLEED_Y + cardH * 0.48;

	// 构建目标槽位池：每个真实 DOM 子块按权重分配多发弹幕，外加一圈卡片结界边框锻造点
	const targets: Array<{
		tx: number;
		ty: number;
		impactAt: number;
	}> = [];

	for (const piece of pieces) {
		for (let k = 0; k < piece.weight; k++) {
			const spread = k === 0 ? 0 : 0.34;
			const angle = (k / Math.max(1, piece.weight)) * Math.PI * 2;
			targets.push({
				tx: piece.cx + Math.cos(angle) * piece.width * spread * 0.5,
				ty: piece.cy + Math.sin(angle) * piece.height * spread * 0.5,
				impactAt: piece.revealAt - 18 + (k % 3) * 16,
			});
		}
	}

	// 外框锻造弹：落向卡片四周圆角边界，在 SHELL_REVEAL_MS 前后拼出完整卡片结界框
	const perimeterCount = 20;
	for (let i = 0; i < perimeterCount; i++) {
		const u = i / perimeterCount;
		let px = CANVAS_BLEED_X;
		let py = CANVAS_BLEED_Y;
		if (u < 0.32) {
			px = CANVAS_BLEED_X + (u / 0.32) * cardW;
			py = CANVAS_BLEED_Y + 6;
		} else if (u < 0.5) {
			px = CANVAS_BLEED_X + cardW - 6;
			py = CANVAS_BLEED_Y + ((u - 0.32) / 0.18) * cardH;
		} else if (u < 0.82) {
			px = CANVAS_BLEED_X + (1 - (u - 0.5) / 0.32) * cardW;
			py = CANVAS_BLEED_Y + cardH - 6;
		} else {
			px = CANVAS_BLEED_X + 6;
			py = CANVAS_BLEED_Y + (1 - (u - 0.82) / 0.18) * cardH;
		}
		targets.push({
			tx: px,
			ty: py,
			impactAt: SHELL_REVEAL_MS - 30 + (i % 5) * 22,
		});
	}

	const kindsWave1: BulletKind[] = [
		"butterfly-sakura",
		"scale-sakura",
		"scale-violet",
		"scale-sakura",
	];
	const kindsWave2: BulletKind[] = [
		"ofuda-crimson",
		"rice-cyan",
		"rice-jade",
		"ofuda-crimson",
	];
	const kindsWave3: BulletKind[] = [
		"star-amber",
		"orb-soul",
		"butterfly-sakura",
		"star-amber",
	];

	const totalBullets = targets.length;
	const bullets: DanmakuBullet[] = [];

	// 按方位角对目标排序，令旋转绽放的弹幕就近或呈优雅回旋弧归位，避免杂乱对穿
	const indexedTargets = targets
		.map((t) => ({
			...t,
			angle: Math.atan2(t.ty - oy, t.tx - ox),
		}))
		.sort((a, b) => a.angle - b.angle);

	for (let i = 0; i < totalBullets; i++) {
		const target = indexedTargets[i];
		const wave = i % 3;
		const armIndex = Math.floor(i / 3);
		const armTotal = Math.ceil(totalBullets / 3);

		// 经典东方妖妖梦双旋花瓣放射角（向外飞出至卡片边缘以外的弹幕舞台）
		const spiralDir = wave === 1 ? -1 : 1;
		const launchAngle =
			(armIndex / armTotal) * Math.PI * 2 +
			wave * 0.42 +
			spiralDir * 0.36 * Math.sin(armIndex * 0.7);

		// 椭圆外扩半径：横向张开越过卡片左右边界，纵向张开越过上下边界
		const radiusScale = 0.78 + (i % 4) * 0.1;
		const radX = (cardW * 0.52 + 46) * radiusScale;
		const radY = (cardH * 0.62 + 34) * radiusScale;
		const ax = ox + Math.cos(launchAngle) * radX;
		const ay = oy + Math.sin(launchAngle) * radY * 0.88;

		const spawnAt = wave * 78 + (armIndex % 6) * 18;
		const apexAt = spawnAt + 430 + (i % 3) * 34;
		const impactAt = Math.max(apexAt + 290, target.impactAt);

		// 回旋贝塞尔控制点：带东方诱导弹弧度地切入目标槽位
		const midX = (ax + target.tx) * 0.5;
		const midY = (ay + target.ty) * 0.5;
		const perpX = -(target.ty - ay) * 0.24 * spiralDir;
		const perpY = (target.tx - ax) * 0.24 * spiralDir;

		const kindPool =
			wave === 0 ? kindsWave1 : wave === 1 ? kindsWave2 : kindsWave3;
		const kind = kindPool[armIndex % kindPool.length];

		bullets.push({
			kind,
			spawnAt,
			apexAt,
			impactAt,
			ox,
			oy,
			ax,
			ay,
			ctrlX: midX + perpX,
			ctrlY: midY + perpY,
			tx: target.tx,
			ty: target.ty,
			swirl: spiralDir * (0.28 + (i % 3) * 0.08),
			scale: kind === "orb-soul" ? 1.08 : 0.92 + (i % 3) * 0.08,
			baseAngle: launchAngle,
			impacted: false,
			trail: [],
		});
	}

	return bullets;
}

function evaluateBulletPosition(
	b: DanmakuBullet,
	nowMs: number,
): { x: number; y: number; alpha: number; scale: number } | null {
	if (nowMs < b.spawnAt || nowMs > b.impactAt) return null;

	if (nowMs <= b.apexAt) {
		// 第一阶段：东方弹幕螺旋绽放飞出 + 顶点悬停凝滞（Graze Freeze）
		const t = clamp01((nowMs - b.spawnAt) / (b.apexAt - b.spawnAt));
		const eased = easeOutQuart(t);
		const swirlOffset = Math.sin(t * Math.PI) * b.swirl * 36;
		const nx = -(b.ay - b.oy);
		const ny = b.ax - b.ox;
		const nLen = Math.hypot(nx, ny) || 1;

		const x = b.ox + (b.ax - b.ox) * eased + (nx / nLen) * swirlOffset;
		const y = b.oy + (b.ay - b.oy) * eased + (ny / nLen) * swirlOffset;
		const alpha = clamp01(t * 5.5);
		const scale = b.scale * (0.55 + 0.45 * Math.min(1, t * 3));
		return { x, y, alpha, scale };
	}

	// 第二阶段：诱导回旋归位，加速汇入天气卡片各个子模块
	const t = clamp01((nowMs - b.apexAt) / (b.impactAt - b.apexAt));
	const u = easeInOutCubic(t);
	const inv = 1 - u;
	const x = inv * inv * b.ax + 2 * inv * u * b.ctrlX + u * u * b.tx;
	const y = inv * inv * b.ay + 2 * inv * u * b.ctrlY + u * u * b.ty;
	const alpha = 1 - u ** 6 * 0.25;
	const scale = b.scale * (1.04 - 0.22 * u);
	return { x, y, alpha, scale };
}

function drawEmitterStarflare(
	ctx: CanvasRenderingContext2D,
	ox: number,
	oy: number,
	elapsed: number,
): void {
	if (elapsed > 680) return;
	const p = clamp01(elapsed / 680);
	const alpha = (1 - p) * 0.88;
	const rot = elapsed * 0.0026;
	const radius = 16 + easeOutQuart(p) * 52;

	ctx.save();
	ctx.translate(ox, oy);
	ctx.rotate(rot);
	ctx.globalAlpha = alpha;

	// 中心樱灵核心辉光（实心星芒与八瓣樱花闪光，无任何空心圆圈）
	const glow = ctx.createRadialGradient(0, 0, 1, 0, 0, radius);
	glow.addColorStop(0, "rgba(255, 255, 255, 0.96)");
	glow.addColorStop(0.35, "rgba(255, 138, 184, 0.72)");
	glow.addColorStop(0.72, "rgba(192, 132, 252, 0.28)");
	glow.addColorStop(1, "rgba(192, 132, 252, 0)");
	ctx.fillStyle = glow;
	ctx.fillRect(-radius, -radius, radius * 2, radius * 2);

	// 十字八芒符卡星针
	ctx.fillStyle = "#ffffff";
	for (let i = 0; i < 8; i++) {
		const len = i % 2 === 0 ? radius * 1.15 : radius * 0.68;
		const wid = i % 2 === 0 ? 3.2 : 2.0;
		ctx.save();
		ctx.rotate((i * Math.PI) / 4);
		ctx.beginPath();
		ctx.moveTo(0, -wid);
		ctx.lineTo(len, 0);
		ctx.lineTo(0, wid);
		ctx.lineTo(-wid * 1.2, 0);
		ctx.closePath();
		ctx.fill();
		ctx.restore();
	}
	ctx.restore();
}

function spawnCancelPetals(
	pool: CancelPetal[],
	x: number,
	y: number,
	nowMs: number,
	color: string,
): void {
	for (let i = 0; i < 2; i++) {
		const angle = Math.random() * Math.PI * 2;
		const speed = 0.035 + Math.random() * 0.075;
		pool.push({
			x,
			y,
			vx: Math.cos(angle) * speed,
			vy: Math.sin(angle) * speed - 0.02,
			rot: Math.random() * Math.PI * 2,
			vRot: (Math.random() - 0.5) * 0.012,
			size: 3.4 + Math.random() * 3.2,
			bornAt: nowMs,
			lifeMs: 260 + Math.random() * 140,
			color: i === 0 ? "#ffffff" : color,
			isPetal: i === 1,
		});
	}
}

function drawCancelPetals(
	ctx: CanvasRenderingContext2D,
	pool: CancelPetal[],
	nowMs: number,
	dt: number,
): void {
	for (let i = pool.length - 1; i >= 0; i--) {
		const p = pool[i];
		const age = nowMs - p.bornAt;
		if (age >= p.lifeMs) {
			pool.splice(i, 1);
			continue;
		}
		p.x += p.vx * dt;
		p.y += p.vy * dt;
		p.rot += p.vRot * dt;

		const k = 1 - age / p.lifeMs;
		ctx.save();
		ctx.translate(p.x, p.y);
		ctx.rotate(p.rot);
		ctx.globalAlpha = k * 0.92;
		ctx.fillStyle = p.color;

		if (p.isPetal) {
			// 东方消弹樱瓣
			const s = p.size * (0.7 + 0.3 * k);
			ctx.beginPath();
			ctx.moveTo(-s, 0);
			ctx.quadraticCurveTo(0, -s * 0.82, s, -s * 0.22);
			ctx.lineTo(s * 0.62, 0);
			ctx.lineTo(s, s * 0.22);
			ctx.quadraticCurveTo(0, s * 0.82, -s, 0);
			ctx.closePath();
			ctx.fill();
		} else {
			// 菱形消弹星尘
			const s = p.size * k;
			ctx.beginPath();
			ctx.moveTo(0, -s * 1.3);
			ctx.lineTo(s * 0.65, 0);
			ctx.lineTo(0, s * 1.3);
			ctx.lineTo(-s * 0.65, 0);
			ctx.closePath();
			ctx.fill();
		}
		ctx.restore();
	}
}

function clearDanmakuDomResidue(
	container: HTMLElement,
	pieces: AssemblyPiece[],
): void {
	delete container.dataset.danmakuShell;
	delete container.dataset.danmakuMeasuring;
	for (const p of pieces) {
		delete p.el.dataset.danmakuPiece;
		p.el.style.removeProperty("--danmaku-from-x");
		p.el.style.removeProperty("--danmaku-from-y");
	}
}

export function setupWeatherDanmakuEnter(
	container: HTMLElement,
): (() => void) | undefined {
	if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
		container.dataset.danmakuState = "assembled";
		return;
	}
	if (!window.matchMedia("(min-width: 769px)").matches) {
		return;
	}

	const canvas = container.querySelector<HTMLCanvasElement>(
		"[data-weather-danmaku]",
	);
	if (!canvas) {
		return;
	}

	container.dataset.danmakuState = "primed";

	const abortController = new AbortController();
	let observer: IntersectionObserver | null = null;
	let rafId = 0;
	let activePieces: AssemblyPiece[] = [];
	let started = false;

	const finishImmediately = () => {
		if (rafId) {
			cancelAnimationFrame(rafId);
			rafId = 0;
		}
		clearDanmakuDomResidue(container, activePieces);
		activePieces = [];
		container.dataset.danmakuState = "assembled";
		const ctx = canvas.getContext("2d");
		ctx?.clearRect(0, 0, canvas.width, canvas.height);
	};

	const playDanmakuAssembly = () => {
		if (started || abortController.signal.aborted) return;
		started = true;

		const ctx = canvas.getContext("2d");
		if (!ctx) {
			finishImmediately();
			return;
		}

		const dpr = Math.min(window.devicePixelRatio || 1, 2);
		const { cardW, cardH, pieces } = measureStageAndPieces(container);
		activePieces = pieces;

		const stageW = Math.ceil(cardW + CANVAS_BLEED_X * 2);
		const stageH = Math.ceil(cardH + CANVAS_BLEED_Y * 2);
		canvas.width = Math.ceil(stageW * dpr);
		canvas.height = Math.ceil(stageH * dpr);

		const atlas = getBulletSpriteAtlas(dpr);
		const bullets = buildChoreographedBarrage(cardW, cardH, pieces);
		const cancelPetals: CancelPetal[] = [];
		const ox = CANVAS_BLEED_X + cardW * 0.5;
		const oy = CANVAS_BLEED_Y + cardH * 0.48;

		container.dataset.danmakuState = "playing";
		let shellRevealed = false;
		const startAt = performance.now();
		let prevAt = startAt;

		const tick = (now: number) => {
			if (abortController.signal.aborted) return;
			const elapsed = now - startAt;
			const dt = Math.min(48, Math.max(8, now - prevAt));
			prevAt = now;

			ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
			ctx.clearRect(0, 0, stageW, stageH);

			// 卡片外框与背景图层在弹幕围合撞击时显现
			if (!shellRevealed && elapsed >= SHELL_REVEAL_MS) {
				shellRevealed = true;
				container.dataset.danmakuShell = "visible";
			}

			// 各个真实子模块在对应弹幕小队命中的毫秒同步实体化
			for (const piece of pieces) {
				if (!piece.revealed && elapsed >= piece.revealAt) {
					piece.revealed = true;
					piece.el.dataset.danmakuPiece = "visible";
				}
			}

			drawEmitterStarflare(ctx, ox, oy, elapsed);

			for (const b of bullets) {
				if (b.impacted) continue;
				if (elapsed >= b.impactAt) {
					b.impacted = true;
					spawnCancelPetals(
						cancelPetals,
						b.tx,
						b.ty,
						elapsed,
						atlas[b.kind].sparkColor,
					);
					continue;
				}

				const pos = evaluateBulletPosition(b, elapsed);
				if (!pos) continue;

				const prevPoint = b.trail[b.trail.length - 1];
				const angle = prevPoint
					? Math.atan2(pos.y - prevPoint.y, pos.x - prevPoint.x)
					: b.baseAngle;

				b.trail.push({ x: pos.x, y: pos.y });
				if (b.trail.length > 5) {
					b.trail.shift();
				}

				const sprite = atlas[b.kind];

				// 丝滑光带尾迹
				if (b.trail.length >= 2) {
					ctx.save();
					ctx.strokeStyle = sprite.trailColor;
					ctx.lineWidth = 2.4 * pos.scale;
					ctx.lineCap = "round";
					ctx.globalAlpha = pos.alpha * 0.72;
					ctx.beginPath();
					ctx.moveTo(b.trail[0].x, b.trail[0].y);
					for (let tIdx = 1; tIdx < b.trail.length; tIdx++) {
						ctx.lineTo(b.trail[tIdx].x, b.trail[tIdx].y);
					}
					ctx.stroke();
					ctx.restore();
				}

				ctx.save();
				ctx.translate(pos.x, pos.y);
				if (sprite.directional) {
					ctx.rotate(angle);
				} else if (sprite.spinSpeed !== 0) {
					ctx.rotate(elapsed * sprite.spinSpeed + b.baseAngle);
				}
				ctx.scale(pos.scale, pos.scale);
				ctx.globalAlpha = pos.alpha;
				ctx.drawImage(
					sprite.canvas,
					-sprite.halfW,
					-sprite.halfH,
					sprite.halfW * 2,
					sprite.halfH * 2,
				);
				ctx.restore();
			}

			drawCancelPetals(ctx, cancelPetals, elapsed, dt);

			if (elapsed < TOTAL_DURATION_MS || cancelPetals.length > 0) {
				rafId = requestAnimationFrame(tick);
			} else {
				finishImmediately();
			}
		};

		rafId = requestAnimationFrame(tick);
	};

	const armObserver = () => {
		if (abortController.signal.aborted) return;
		if (typeof IntersectionObserver === "undefined") {
			playDanmakuAssembly();
			return;
		}
		observer = new IntersectionObserver(
			(entries) => {
				if (entries.some((entry) => entry.isIntersecting)) {
					observer?.disconnect();
					observer = null;
					playDanmakuAssembly();
				}
			},
			{ threshold: 0.2 },
		);
		observer.observe(container);
	};

	void waitForPageLoaderHidden({ signal: abortController.signal }).then(() => {
		armObserver();
	});

	return () => {
		abortController.abort();
		observer?.disconnect();
		observer = null;
		if (rafId) {
			cancelAnimationFrame(rafId);
			rafId = 0;
		}
		clearDanmakuDomResidue(container, activePieces);
	};
}

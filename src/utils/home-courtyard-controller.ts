import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import {
	advanceStrollerGait,
	COURTYARD_GREETING_TEXT,
	COURTYARD_STROLLERS,
	type CourtyardStrollerLane,
	computeYuyukoWalkState,
	createInitialStrollerGaitState,
	type ParticleKind,
	type StrollerGaitState,
	type YuyukoFrame,
} from "@/utils/home-courtyard-motion";
import {
	cancelScrollTriggerRefresh,
	requestScrollTriggerRefresh,
} from "@/utils/scroll-trigger-refresh";

gsap.registerPlugin(ScrollTrigger);

interface StrollerRuntime {
	lane: CourtyardStrollerLane;
	gait: StrollerGaitState;
	element: HTMLElement;
	sprite: HTMLElement;
	shadow: HTMLElement;
	hopBoost: number;
	pauseTimer: number;
	bubbleTimer: number;
}

interface SakuraPetal {
	x: number;
	y: number;
	size: number;
	vx: number;
	vy: number;
	rotation: number;
	spin: number;
	swayPhase: number;
	depth: number;
	alpha: number;
}

interface SignatureParticle {
	kind: ParticleKind;
	x: number;
	y: number;
	vx: number;
	vy: number;
	size: number;
	life: number;
	maxLife: number;
	rotation: number;
	spin: number;
}

function clearMotionPending() {
	document
		.querySelector(".home-page--motion-pending")
		?.classList.remove("home-page--motion-pending");
}

function createPetals(
	width: number,
	height: number,
	count: number,
): SakuraPetal[] {
	return Array.from({ length: count }, (_, index) => {
		const depth =
			index < count * 0.25
				? 0.8 + Math.random() * 0.25
				: 0.15 + Math.random() * 0.55;
		return {
			x: Math.random() * width,
			y: Math.random() * height,
			size: 5 + depth * 12,
			vx: -(16 + depth * 28 + Math.random() * 14),
			vy: 22 + depth * 36 + Math.random() * 16,
			rotation: Math.random() * Math.PI * 2,
			spin: (Math.random() - 0.5) * 2.2,
			swayPhase: Math.random() * Math.PI * 2,
			depth,
			alpha:
				depth > 0.78 ? 0.48 + Math.random() * 0.22 : 0.62 + Math.random() * 0.3,
		};
	});
}

function spawnSignatureParticle(
	kind: ParticleKind,
	x: number,
	y: number,
	direction: 1 | -1,
): SignatureParticle {
	switch (kind) {
		case "star":
			return {
				kind,
				x: x - direction * 26 + (Math.random() - 0.5) * 14,
				y: y - 16 + (Math.random() - 0.5) * 18,
				vx: -direction * (24 + Math.random() * 28),
				vy: -14 + (Math.random() - 0.5) * 26,
				size: 5 + Math.random() * 5,
				life: 0,
				maxLife: 0.75 + Math.random() * 0.35,
				rotation: Math.random() * Math.PI,
				spin: (Math.random() - 0.5) * 6,
			};
		case "snow":
			return {
				kind,
				x: x + (Math.random() - 0.5) * 44,
				y: y - 28 + (Math.random() - 0.5) * 24,
				vx: -direction * (8 + Math.random() * 16),
				vy: 14 + Math.random() * 22,
				size: 4 + Math.random() * 4,
				life: 0,
				maxLife: 0.9 + Math.random() * 0.45,
				rotation: Math.random() * Math.PI,
				spin: (Math.random() - 0.5) * 3,
			};
		case "wind":
			return {
				kind,
				x: x - direction * 24,
				y: y - 12 + (Math.random() - 0.5) * 16,
				vx: -direction * (38 + Math.random() * 24),
				vy: -6 + (Math.random() - 0.5) * 12,
				size: 14 + Math.random() * 10,
				life: 0,
				maxLife: 0.42 + Math.random() * 0.16,
				rotation: 0,
				spin: 0,
			};
		case "petal-glow":
			return {
				kind,
				x: x + (Math.random() - 0.5) * 38,
				y: y - 26 + (Math.random() - 0.5) * 22,
				vx: (Math.random() - 0.5) * 20,
				vy: -12 - Math.random() * 18,
				size: 5 + Math.random() * 4,
				life: 0,
				maxLife: 0.95 + Math.random() * 0.35,
				rotation: Math.random() * Math.PI,
				spin: (Math.random() - 0.5) * 3.5,
			};
		case "magic":
			return {
				kind,
				x: x + (Math.random() - 0.5) * 46,
				y: y - 34 + (Math.random() - 0.5) * 30,
				vx: (Math.random() - 0.5) * 22,
				vy: -18 - Math.random() * 14,
				size: 3.5 + Math.random() * 3.5,
				life: 0,
				maxLife: 1.0 + Math.random() * 0.4,
				rotation: 0,
				spin: 0,
			};
		case "mist":
			return {
				kind,
				x: x - direction * 18 + (Math.random() - 0.5) * 24,
				y: y - 22 + (Math.random() - 0.5) * 20,
				vx: -direction * (14 + Math.random() * 18),
				vy: -8 + (Math.random() - 0.5) * 14,
				size: 10 + Math.random() * 10,
				life: 0,
				maxLife: 0.72 + Math.random() * 0.35,
				rotation: 0,
				spin: 0,
			};
		case "gap-spark":
			return {
				kind,
				x: x + (Math.random() - 0.5) * 38,
				y: y - 42 + (Math.random() - 0.5) * 52,
				vx: (Math.random() - 0.5) * 34,
				vy: (Math.random() - 0.5) * 34,
				size: 4 + Math.random() * 4,
				life: 0,
				maxLife: 0.65 + Math.random() * 0.3,
				rotation: Math.random() * Math.PI,
				spin: (Math.random() - 0.5) * 5,
			};
	}
}

function drawFourPointStar(ctx: CanvasRenderingContext2D, size: number) {
	ctx.beginPath();
	for (let i = 0; i < 8; i++) {
		const angle = (i * Math.PI) / 4;
		const r = i % 2 === 0 ? size : size * 0.34;
		const px = Math.cos(angle) * r;
		const py = Math.sin(angle) * r;
		if (i === 0) ctx.moveTo(px, py);
		else ctx.lineTo(px, py);
	}
	ctx.closePath();
	ctx.fill();
}

export function mountHomeCourtyard() {
	const hero = document.querySelector<HTMLElement>("[data-home-hero]");
	if (!hero || hero.dataset.heroMounted === "true") return () => undefined;

	const mobileQuery = window.matchMedia("(max-width: 768px)");
	if (mobileQuery.matches) {
		clearMotionPending();
		const handleMobileChange = () => {
			window.dispatchEvent(new Event("astro:page-load"));
		};
		mobileQuery.addEventListener("change", handleMobileChange);
		return () => mobileQuery.removeEventListener("change", handleMobileChange);
	}

	hero.dataset.heroMounted = "true";
	clearMotionPending();

	const reducedMotionQuery = window.matchMedia(
		"(prefers-reduced-motion: reduce)",
	);
	const bgImage = hero.querySelector<HTMLElement>("[data-courtyard-bg]");
	const identity = hero.querySelector<HTMLElement>("[data-hero-title]");
	const contact = hero.querySelector<HTMLElement>("[data-hero-contact]");
	const scrollHint = hero.querySelector<HTMLElement>("[data-courtyard-hint]");
	const yukariGap = hero.querySelector<HTMLElement>("[data-yukari-gap]");
	const yuyukoWrap = hero.querySelector<HTMLElement>("[data-yuyuko]");
	const yuyukoRig = hero.querySelector<HTMLElement>("[data-yuyuko-rig]");
	const yuyukoShadow = hero.querySelector<HTMLElement>("[data-yuyuko-shadow]");
	const yuyukoFrames: Record<YuyukoFrame, HTMLElement | null> = {
		left: hero.querySelector<HTMLElement>('[data-yuyuko-frame="left"]'),
		right: hero.querySelector<HTMLElement>('[data-yuyuko-frame="right"]'),
		greet: hero.querySelector<HTMLElement>('[data-yuyuko-frame="greet"]'),
	};
	const speechBubble = hero.querySelector<HTMLElement>("[data-yuyuko-speech]");
	const speechText = hero.querySelector<HTMLElement>(
		"[data-yuyuko-speech-text]",
	);
	const speechCursor = hero.querySelector<HTMLElement>("[data-yuyuko-cursor]");
	const canvas = hero.querySelector<HTMLCanvasElement>(
		"[data-courtyard-petals]",
	);
	const greetingText =
		hero.dataset.greetingText?.trim() || COURTYARD_GREETING_TEXT;

	const laneById = new Map(COURTYARD_STROLLERS.map((lane) => [lane.id, lane]));
	const strollers: StrollerRuntime[] = Array.from(
		hero.querySelectorAll<HTMLElement>("[data-stroller]"),
	)
		.map((element) => {
			const id = element.dataset.stroller ?? "";
			const lane = laneById.get(id);
			const sprite = element.querySelector<HTMLElement>(
				"[data-stroller-sprite]",
			);
			const shadow = element.querySelector<HTMLElement>(
				"[data-stroller-shadow]",
			);
			if (!lane || !sprite || !shadow) return null;
			return {
				lane,
				gait: createInitialStrollerGaitState(lane),
				element,
				sprite,
				shadow,
				hopBoost: 0,
				pauseTimer: 0,
				bubbleTimer: 0,
			};
		})
		.filter((item): item is StrollerRuntime => item !== null);

	let currentProgress = 0;
	let currentFrame: YuyukoFrame | null = null;
	let lastGreetingSlice = "";
	let rafId = 0;
	let lastTime = 0;
	let disposed = false;
	let heroScrollTrigger: ReturnType<typeof ScrollTrigger.create> | null = null;
	let scrollDriver: ReturnType<typeof gsap.to> | null = null;

	let ctx: CanvasRenderingContext2D | null = null;
	let petals: SakuraPetal[] = [];
	const vfxParticles: SignatureParticle[] = [];
	let canvasW = 0;
	let canvasH = 0;

	const resizeCanvas = () => {
		if (!canvas) return;
		const dpr = Math.min(window.devicePixelRatio || 1, 2);
		canvasW = Math.max(1, hero.clientWidth);
		canvasH = Math.max(1, hero.clientHeight);
		canvas.width = Math.round(canvasW * dpr);
		canvas.height = Math.round(canvasH * dpr);
		canvas.style.width = `${canvasW}px`;
		canvas.style.height = `${canvasH}px`;
		ctx = canvas.getContext("2d");
		ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
		if (petals.length === 0) {
			petals = createPetals(canvasW, canvasH, 32);
		}
	};

	const setActiveFrame = (frame: YuyukoFrame) => {
		if (currentFrame === frame) return;
		currentFrame = frame;
		for (const key of ["left", "right", "greet"] as const) {
			const el = yuyukoFrames[key];
			if (!el) continue;
			el.classList.toggle("is-active", key === frame);
		}
	};

	const applyWalkProgress = (rawProgress: number, idleTime = 0) => {
		currentProgress = Math.min(1, Math.max(0, rawProgress));
		const state = computeYuyukoWalkState(currentProgress, greetingText);
		hero.dataset.scrolled = String(currentProgress > 0.025);
		hero.dataset.arrived = String(state.progress >= 0.72);

		if (bgImage) {
			bgImage.style.transform = `translate3d(0, ${state.bgOffsetYPercent.toFixed(3)}%, 0) scale(${state.bgScale.toFixed(4)})`;
			bgImage.style.filter =
				state.bgBlurPx > 0.05 ? `blur(${state.bgBlurPx.toFixed(2)}px)` : "none";
		}

		if (identity) {
			identity.style.opacity = state.uiFadeOpacity.toFixed(3);
			identity.style.transform = `translate3d(0, ${((1 - state.uiFadeOpacity) * -28).toFixed(2)}px, 0)`;
		}

		if (contact) {
			contact.style.opacity = state.uiFadeOpacity.toFixed(3);
			contact.style.transform = `translate3d(0, ${((1 - state.uiFadeOpacity) * 20).toFixed(2)}px, 0)`;
		}

		if (scrollHint) {
			const hintText = scrollHint.querySelector("span");
			if (hintText) {
				hintText.textContent = state.greetingComplete
					? "继续向下 · 探索白玉楼"
					: state.progress > 0.04
						? "幽幽子正在走来..."
						: "向下滚动 · 幽幽子正在走来";
			}
			scrollHint.style.opacity = state.progress > 0.92 ? "0.5" : "0.95";
		}

		if (yuyukoWrap) {
			yuyukoWrap.style.bottom = `${state.bottomPercent.toFixed(2)}%`;
			yuyukoWrap.style.transform = `translate3d(-50%, 0, 0) scale(${state.scale.toFixed(4)})`;
		}

		if (yuyukoRig) {
			const idleSway =
				state.activeFrame === "greet" ? Math.sin(idleTime * 2.1) * 1.1 : 0;
			const idleBob =
				state.activeFrame === "greet" ? Math.sin(idleTime * 2.1) * -3.5 : 0;
			const totalBob = state.bobY + idleBob;
			const totalSway = state.swayDeg + idleSway;
			yuyukoRig.style.transform = `perspective(900px) translate3d(0, ${totalBob.toFixed(2)}px, 0) rotate(${totalSway.toFixed(2)}deg) rotateX(${state.tiltXDeg.toFixed(2)}deg)`;
		}

		if (yuyukoShadow) {
			yuyukoShadow.style.opacity = state.shadowOpacity.toFixed(3);
			yuyukoShadow.style.transform = `translateX(-50%) scaleX(${state.shadowScale.toFixed(3)})`;
		}

		setActiveFrame(state.activeFrame);

		if (speechBubble) {
			speechBubble.style.opacity = state.speechOpacity.toFixed(3);
			speechBubble.style.transform = `translate3d(-50%, ${((1 - state.speechOpacity) * 14).toFixed(2)}px, 0) scale(${state.speechScale.toFixed(4)})`;
			speechBubble.style.pointerEvents =
				state.speechOpacity > 0.6 ? "auto" : "none";
		}

		if (speechText && lastGreetingSlice !== state.greetingSlice) {
			lastGreetingSlice = state.greetingSlice;
			speechText.textContent = state.greetingSlice;
		}

		if (speechCursor) {
			speechCursor.classList.toggle(
				"is-hidden",
				state.greetingComplete || state.speechOpacity <= 0.1,
			);
		}
	};

	const renderCanvas = (dt: number, rushFactor: number, partFactor: number) => {
		if (!ctx || canvasW <= 0 || canvasH <= 0) return;
		ctx.clearRect(0, 0, canvasW, canvasH);
		const speedBoost = 1 + rushFactor * 1.65;

		// 1. Character signature VFX particles (behind foreground sakura petals)
		const vfxOpacityScale = Math.max(0.15, 1 - partFactor * 0.78);
		for (let i = vfxParticles.length - 1; i >= 0; i--) {
			const p = vfxParticles[i];
			p.life += dt;
			if (p.life >= p.maxLife) {
				vfxParticles.splice(i, 1);
				continue;
			}
			p.x += p.vx * dt;
			p.y += p.vy * dt;
			p.rotation += p.spin * dt;
			const fade = 1 - p.life / p.maxLife;
			ctx.save();
			ctx.translate(p.x, p.y);
			ctx.rotate(p.rotation);
			ctx.globalAlpha = fade * 0.85 * vfxOpacityScale;

			switch (p.kind) {
				case "star":
					ctx.fillStyle = "#fde047";
					drawFourPointStar(ctx, p.size * (0.65 + fade * 0.35));
					break;
				case "snow":
					ctx.strokeStyle = "#e0f2fe";
					ctx.lineWidth = 1.6;
					ctx.beginPath();
					for (let k = 0; k < 3; k++) {
						const a = (k * Math.PI) / 3;
						ctx.moveTo(Math.cos(a) * -p.size, Math.sin(a) * -p.size);
						ctx.lineTo(Math.cos(a) * p.size, Math.sin(a) * p.size);
					}
					ctx.stroke();
					break;
				case "wind":
					ctx.strokeStyle = "rgba(220, 252, 231, 0.9)";
					ctx.lineWidth = 2;
					ctx.lineCap = "round";
					ctx.beginPath();
					ctx.moveTo(-p.size * 0.6, 0);
					ctx.quadraticCurveTo(0, -4, p.size * 0.6, 0);
					ctx.stroke();
					break;
				case "petal-glow":
					ctx.fillStyle = p.size > 7 ? "#fff1f2" : "#fb7185";
					ctx.fillRect(
						-p.size * 0.35,
						-p.size * 0.55,
						p.size * 0.7,
						p.size * 1.1,
					);
					break;
				case "magic":
					ctx.fillStyle = Math.sin(p.life * 20) > 0 ? "#93c5fd" : "#fde68a";
					ctx.beginPath();
					ctx.arc(0, 0, p.size * (0.6 + fade * 0.4), 0, Math.PI * 2);
					ctx.fill();
					break;
				case "mist":
					ctx.fillStyle = "rgba(225, 29, 72, 0.45)";
					ctx.beginPath();
					ctx.arc(0, 0, p.size * (1.2 - fade * 0.4), 0, Math.PI * 2);
					ctx.fill();
					break;
				case "gap-spark":
					ctx.fillStyle = "#c084fc";
					drawFourPointStar(ctx, p.size * (0.5 + fade * 0.5));
					break;
			}
			ctx.restore();
		}

		// 2. Ambient falling sakura petals
		for (const petal of petals) {
			petal.swayPhase += dt * (1.2 + petal.depth * 1.1);
			petal.x += (petal.vx + Math.sin(petal.swayPhase) * 20) * dt * speedBoost;
			petal.y += petal.vy * dt * (1 + rushFactor * 0.9);
			petal.rotation += petal.spin * dt;

			if (petal.y > canvasH + 24) {
				petal.y = -24;
				petal.x = Math.random() * (canvasW + 120);
			}
			if (petal.x < -30) {
				petal.x = canvasW + 24;
			}

			ctx.save();
			ctx.translate(petal.x, petal.y);
			ctx.rotate(petal.rotation);
			ctx.globalAlpha = petal.alpha;
			const grad = ctx.createLinearGradient(
				-petal.size,
				-petal.size,
				petal.size,
				petal.size,
			);
			grad.addColorStop(0, "rgba(255, 226, 236, 0.95)");
			grad.addColorStop(1, "rgba(255, 168, 198, 0.85)");
			ctx.fillStyle = grad;
			ctx.beginPath();
			ctx.moveTo(0, -petal.size * 0.55);
			ctx.bezierCurveTo(
				petal.size * 0.65,
				-petal.size * 0.45,
				petal.size * 0.55,
				petal.size * 0.55,
				0,
				petal.size * 0.72,
			);
			ctx.bezierCurveTo(
				-petal.size * 0.55,
				petal.size * 0.55,
				-petal.size * 0.65,
				-petal.size * 0.45,
				0,
				-petal.size * 0.55,
			);
			ctx.fill();
			ctx.restore();
		}
	};

	const renderStrollers = (dt: number) => {
		const walkState = computeYuyukoWalkState(currentProgress, greetingText);
		const partFactor = walkState.crowdPartFactor;

		for (const stroller of strollers) {
			if (stroller.bubbleTimer > 0) {
				stroller.bubbleTimer = Math.max(0, stroller.bubbleTimer - dt);
				if (stroller.bubbleTimer === 0) {
					stroller.element.classList.remove("is-chatting");
				}
			}

			if (stroller.hopBoost > 0) {
				stroller.hopBoost = Math.max(0, stroller.hopBoost - dt * 2.8);
			}

			if (stroller.pauseTimer > 0) {
				stroller.pauseTimer = Math.max(0, stroller.pauseTimer - dt);
			}

			const gaitState = advanceStrollerGait(
				stroller.gait,
				stroller.lane,
				dt,
				partFactor >= 0.75 || stroller.pauseTimer > 0,
			);

			const partOffsetX = stroller.lane.partDirection * partFactor * 16;
			const displayX = gaitState.x + partOffsetX;
			const boostHop = Math.sin(stroller.hopBoost * Math.PI) * 26;
			const bobY = gaitState.yOffsetPx - boostHop;
			const flipX = gaitState.direction * stroller.lane.naturalFacing;
			const opacity =
				Math.max(0.28, 1 - partFactor * 0.62) * gaitState.opacityMul;

			stroller.element.style.left = `${displayX.toFixed(2)}%`;
			stroller.element.style.opacity = opacity.toFixed(3);
			stroller.element.style.filter =
				partFactor > 0.15 ? `blur(${(partFactor * 2.2).toFixed(2)}px)` : "none";
			stroller.sprite.style.transform = `translate3d(0, ${bobY.toFixed(2)}px, 0) scaleX(${(flipX * gaitState.scaleXMul * stroller.lane.depthScale).toFixed(3)}) scaleY(${(gaitState.scaleYMul * stroller.lane.depthScale).toFixed(3)}) rotate(${gaitState.tiltDeg.toFixed(2)}deg)`;
			const shadowScale = Math.max(
				0.2,
				gaitState.shadowScaleMul * (1 - stroller.hopBoost * 0.25),
			);
			stroller.shadow.style.transform = `translateX(-50%) scaleX(${(shadowScale * stroller.lane.depthScale).toFixed(3)})`;
			stroller.shadow.style.opacity = (
				0.36 *
				shadowScale *
				gaitState.opacityMul
			).toFixed(3);

			if (stroller.lane.gait === "gap-teleport" && yukariGap) {
				const portalActive = gaitState.gapPortalScale * (1 - partFactor);
				const portalX =
					(gaitState.actionMode === "gap-in"
						? gaitState.gapTargetX
						: gaitState.gapOriginX) + partOffsetX;
				yukariGap.style.left = `${portalX.toFixed(2)}%`;
				yukariGap.style.bottom = `${stroller.lane.baseBottomPercent}%`;
				yukariGap.style.opacity = portalActive.toFixed(3);
				yukariGap.style.transform = `translate(-50%, 6%) scaleX(${Math.min(1, portalActive * 1.1).toFixed(3)}) scaleY(${Math.max(0.15, portalActive).toFixed(3)})`;
			}

			if (
				gaitState.emitParticle &&
				partFactor < 0.7 &&
				vfxParticles.length < 90 &&
				canvasW > 0 &&
				canvasH > 0
			) {
				const px = (displayX / 100) * canvasW;
				const py =
					canvasH * (1 - stroller.lane.baseBottomPercent / 100) + bobY - 30;
				vfxParticles.push(
					spawnSignatureParticle(
						stroller.lane.particle,
						px,
						py,
						gaitState.direction,
					),
				);
			}
		}
	};

	const clickCleanups: Array<() => void> = [];
	for (const stroller of strollers) {
		const onStrollerClick = () => {
			stroller.hopBoost = 1;
			stroller.pauseTimer = 1.6;
			stroller.bubbleTimer = 2.6;
			stroller.element.classList.add("is-chatting");
		};
		stroller.element.addEventListener("click", onStrollerClick);
		clickCleanups.push(() =>
			stroller.element.removeEventListener("click", onStrollerClick),
		);
	}

	const startLoop = () => {
		lastTime = performance.now();
		const tick = (now: number) => {
			if (disposed) return;
			const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
			lastTime = now;
			const elapsed = now / 1000;
			const walkState = computeYuyukoWalkState(currentProgress, greetingText);
			renderStrollers(dt);
			renderCanvas(
				dt,
				walkState.depthRatio * (currentProgress < 0.72 ? 1 : 0.35),
				walkState.crowdPartFactor,
			);
			applyWalkProgress(currentProgress, elapsed);
			rafId = window.requestAnimationFrame(tick);
		};
		rafId = window.requestAnimationFrame(tick);
	};

	const handleResize = () => {
		resizeCanvas();
	};
	window.addEventListener("resize", handleResize, { passive: true });

	const handleMobileChange = () => {
		window.dispatchEvent(new Event("astro:page-load"));
	};
	mobileQuery.addEventListener("change", handleMobileChange);

	resizeCanvas();

	if (reducedMotionQuery.matches) {
		hero.dataset.reducedMotion = "true";
		applyWalkProgress(1, 0);
		for (const stroller of strollers) {
			stroller.element.style.left = `${stroller.gait.x.toFixed(2)}%`;
			stroller.element.style.opacity = "0.9";
			stroller.sprite.style.transform = `scaleX(${(stroller.gait.direction * stroller.lane.naturalFacing * stroller.lane.depthScale).toFixed(3)}) scaleY(${stroller.lane.depthScale.toFixed(3)})`;
		}
	} else {
		applyWalkProgress(0, 0);
		const scrollState = { progress: 0 };
		scrollDriver = gsap.to(scrollState, {
			progress: 1,
			duration: 1,
			ease: "none",
			paused: true,
			onUpdate: () => {
				currentProgress = scrollState.progress;
				applyWalkProgress(currentProgress, performance.now() / 1000);
			},
		});

		heroScrollTrigger = ScrollTrigger.create({
			id: "home-courtyard-walk",
			trigger: hero,
			start: "top top",
			end: () => `+=${Math.max(1800, Math.round(window.innerHeight * 2.4))}`,
			pin: hero,
			pinSpacing: true,
			scrub: 0.25,
			anticipatePin: 1,
			animation: scrollDriver,
			invalidateOnRefresh: true,
			onRefresh: (self) => {
				self.update();
				currentProgress = scrollDriver?.progress() ?? self.progress;
				applyWalkProgress(currentProgress, performance.now() / 1000);
			},
		});

		requestScrollTriggerRefresh(ScrollTrigger);
		startLoop();
	}

	return () => {
		disposed = true;
		cancelScrollTriggerRefresh();
		window.cancelAnimationFrame(rafId);
		window.removeEventListener("resize", handleResize);
		mobileQuery.removeEventListener("change", handleMobileChange);
		for (const off of clickCleanups) off();
		heroScrollTrigger?.kill();
		heroScrollTrigger = null;
		scrollDriver?.kill();
		scrollDriver = null;
		delete hero.dataset.heroMounted;
		delete hero.dataset.scrolled;
		delete hero.dataset.arrived;
		delete hero.dataset.reducedMotion;
	};
}

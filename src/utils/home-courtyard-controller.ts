import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import {
	advanceStrollerGait,
	COURTYARD_GREETING_TEXT,
	COURTYARD_STROLLERS,
	COURTYARD_TIMELINE,
	type CourtyardStrollerLane,
	computeStrollerClickReaction,
	computeYuyukoWalkState,
	createInitialStrollerGaitState,
	type StrollerGaitState,
	type YuyukoFrame,
	type YuyukoWalkState,
} from "@/utils/home-courtyard-motion";
import {
	type CourtyardActorFrame,
	createCourtyardVfx,
} from "@/utils/home-courtyard-vfx";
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
	hovering: boolean;
	reactElapsed: number;
	reactDuration: number;
	reactOffsetX: number;
	reactOffsetY: number;
	reactTiltDeg: number;
	reactScaleX: number;
	reactScaleY: number;
	pauseTimer: number;
	bubbleTimer: number;
	lastX: number;
	lastY: number;
	lastGroundY: number;
	lastDir: 1 | -1;
}

const ROOT_FONT_PX = 16;

function damp(current: number, target: number, rate: number, dt: number) {
	return current + (target - current) * (1 - Math.exp(-rate * dt));
}

function smoothstep01(value: number) {
	const t = Math.min(1, Math.max(0, value));
	return t * t * (3 - 2 * t);
}

function strollerSpriteHeight(depthScale: number) {
	const w = Math.min(
		8.4 * ROOT_FONT_PX,
		Math.max(6.2 * ROOT_FONT_PX, window.innerWidth * 0.088),
	);
	return w * 1.5 * depthScale;
}

function clearMotionPending() {
	document
		.querySelector(".home-page--motion-pending")
		?.classList.remove("home-page--motion-pending");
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
	const yuyukoBlinkFrame = hero.querySelector<HTMLElement>(
		'[data-yuyuko-frame="blink"]',
	);
	const speechBubble = hero.querySelector<HTMLElement>("[data-yuyuko-speech]");
	const speechText = hero.querySelector<HTMLElement>(
		"[data-yuyuko-speech-text]",
	);
	const speechCursor = hero.querySelector<HTMLElement>("[data-yuyuko-cursor]");
	const backCanvas = hero.querySelector<HTMLCanvasElement>(
		"[data-courtyard-vfx-back]",
	);
	const frontCanvas = hero.querySelector<HTMLCanvasElement>(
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
				hovering: false,
				reactElapsed: 1,
				reactDuration: 0.56,
				reactOffsetX: 0,
				reactOffsetY: 0,
				reactTiltDeg: 0,
				reactScaleX: 1,
				reactScaleY: 1,
				pauseTimer: 0,
				bubbleTimer: 0,
				lastX: 0,
				lastY: 0,
				lastGroundY: 0,
				lastDir: lane.direction,
			};
		})
		.filter((item): item is StrollerRuntime => item !== null);

	let currentProgress = 0;
	let currentFrame: YuyukoFrame | null = null;
	let isYuyukoBlinking = false;
	let blinkCyclePhase = 0;
	let nextBlinkAt = performance.now() / 1000 + 2.8;
	let blinkEndAt = 0;
	let yuyukoIdleBlend = 0;
	let yuyukoBlinkBlend = 0;
	let hoverSmileCooldownUntil = 0;
	let lastGreetingSlice = "";
	let rafId = 0;
	let lastTime = 0;
	let disposed = false;
	let heroScrollTrigger: ReturnType<typeof ScrollTrigger.create> | null = null;
	let scrollDriver: ReturnType<typeof gsap.to> | null = null;

	let frontCtx: CanvasRenderingContext2D | null = null;
	let backCtx: CanvasRenderingContext2D | null = null;
	const vfx = createCourtyardVfx();
	const actorFrames: CourtyardActorFrame[] = [];
	let loopRunning = false;
	let heroVisible = true;
	let resizeRaf = 0;
	const bgWrap = hero.querySelector<HTMLElement>(".courtyard-bg-wrap");
	let lastBlurStep = -1;
	let canvasW = 0;
	let canvasH = 0;

	const setupCanvas = (
		canvasEl: HTMLCanvasElement | null,
		w: number,
		h: number,
		dpr: number,
	) => {
		if (!canvasEl) return null;
		canvasEl.width = Math.round(w * dpr);
		canvasEl.height = Math.round(h * dpr);
		canvasEl.style.width = `${w}px`;
		canvasEl.style.height = `${h}px`;
		const context = canvasEl.getContext("2d");
		context?.setTransform(dpr, 0, 0, dpr, 0, 0);
		return context;
	};

	const resizeCanvas = () => {
		const dpr = Math.min(window.devicePixelRatio || 1, 2);
		canvasW = Math.max(1, hero.clientWidth);
		canvasH = Math.max(1, hero.clientHeight);
		frontCtx = setupCanvas(frontCanvas, canvasW, canvasH, dpr);
		backCtx = setupCanvas(backCanvas, canvasW, canvasH, dpr);
		vfx.resize(canvasW, canvasH);
	};

	const applyYuyukoVisualFrame = (frame: YuyukoFrame, blinking: boolean) => {
		const showBlink =
			frame === "greet" && blinking && Boolean(yuyukoBlinkFrame);
		if (currentFrame === frame && isYuyukoBlinking === showBlink) return;
		currentFrame = frame;
		isYuyukoBlinking = showBlink;
		for (const key of ["left", "right", "greet"] as const) {
			const el = yuyukoFrames[key];
			if (!el) continue;
			el.classList.toggle(
				"is-active",
				key === frame && !(key === "greet" && showBlink),
			);
		}
		yuyukoBlinkFrame?.classList.toggle("is-active", showBlink);
	};

	const updateYuyukoBlinkState = (
		frame: YuyukoFrame,
		idleTime: number,
	): boolean => {
		if (reducedMotionQuery.matches || !yuyukoBlinkFrame || frame !== "greet") {
			return false;
		}
		if (idleTime < blinkEndAt) {
			return true;
		}
		if (idleTime >= nextBlinkAt) {
			blinkCyclePhase += 1;
			// 闭眼收扇微笑停留 0.68–0.84s，既自然又让人看清抬手合扇的互动感
			const hold = 0.68 + ((blinkCyclePhase * 37) % 10) * 0.018;
			const wait = 2.9 + ((blinkCyclePhase * 53) % 11) * 0.14;
			blinkEndAt = idleTime + hold;
			nextBlinkAt = blinkEndAt + wait;
			return true;
		}
		return false;
	};

	const applyWalkProgress = (
		rawProgress: number,
		idleTime = 0,
		dt = 0.016,
		precomputedState?: YuyukoWalkState,
	) => {
		currentProgress = Math.min(1, Math.max(0, rawProgress));
		const state =
			precomputedState ?? computeYuyukoWalkState(currentProgress, greetingText);
		hero.dataset.scrolled = String(currentProgress > 0.025);
		hero.dataset.arrived = String(state.progress >= 0.72);

		const bgTarget = bgWrap ?? bgImage;
		if (bgTarget) {
			bgTarget.style.transform = `translate3d(0, ${state.bgOffsetYPercent.toFixed(3)}%, 0) scale(${state.bgScale.toFixed(4)})`;
		}
		// 模糊按 0.5px 量化，避免每帧重新栅格化整张背景
		const blurStep = Math.round(state.bgBlurPx * 2);
		if (bgImage && blurStep !== lastBlurStep) {
			lastBlurStep = blurStep;
			bgImage.style.filter = blurStep > 0 ? `blur(${blurStep / 2}px)` : "none";
		}

		// 黄昏 → 入夜：天色、灯笼亮度
		const nightT = Math.min(1, Math.max(0, currentProgress / 0.85));
		const night = nightT * nightT * (3 - 2 * nightT);
		hero.style.setProperty("--courtyard-night", night.toFixed(3));

		if (identity) {
			identity.style.opacity = state.uiFadeOpacity.toFixed(3);
			identity.style.transform = `translate3d(0, ${((1 - state.uiFadeOpacity) * -28).toFixed(2)}px, 0)`;
		}

		if (contact) {
			contact.style.opacity = state.uiFadeOpacity.toFixed(3);
			contact.style.transform = `translate3d(0, ${((1 - state.uiFadeOpacity) * 20).toFixed(2)}px, 0)`;
		}

		if (scrollHint) {
			const hintText =
				scrollHint.querySelector("[data-courtyard-hint-text]") ??
				scrollHint.querySelector("span");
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
			yuyukoWrap.style.transform = `translate3d(calc(-50% + ${state.lateralOffsetPx.toFixed(2)}px), 0, 0) scale(${state.scale.toFixed(4)})`;
		}

		const blinking = updateYuyukoBlinkState(state.activeFrame, idleTime);
		const idleTarget = state.activeFrame === "greet" ? 1 : 0;
		yuyukoIdleBlend = damp(yuyukoIdleBlend, idleTarget, 5.5, dt);
		yuyukoBlinkBlend = damp(yuyukoBlinkBlend, blinking ? 1 : 0, 12, dt);

		if (yuyukoRig) {
			const idleSway = Math.sin(idleTime * 2.1) * 1.1 * yuyukoIdleBlend;
			const idleBob = Math.sin(idleTime * 2.1) * -3.5 * yuyukoIdleBlend;
			const blinkNodBob = yuyukoBlinkBlend * -2.6;
			const blinkNodSway = yuyukoBlinkBlend * 0.72;
			const totalBob = state.bobY + idleBob + blinkNodBob;
			const totalSway = state.swayDeg + idleSway + blinkNodSway;
			yuyukoRig.style.transform = `perspective(900px) translate3d(0, ${totalBob.toFixed(2)}px, 0) rotate(${totalSway.toFixed(2)}deg) rotateX(${state.tiltXDeg.toFixed(2)}deg)`;
		}

		if (yuyukoShadow) {
			yuyukoShadow.style.opacity = state.shadowOpacity.toFixed(3);
			yuyukoShadow.style.transform = `translateX(-50%) scaleX(${state.shadowScale.toFixed(3)})`;
		}

		applyYuyukoVisualFrame(state.activeFrame, blinking);

		if (speechBubble) {
			speechBubble.style.opacity = state.speechOpacity.toFixed(3);
			speechBubble.style.transform = `translate3d(-50%, ${((1 - state.speechOpacity) * 14).toFixed(2)}px, 0) scale(${state.speechScale.toFixed(4)})`;
			speechBubble.style.pointerEvents =
				state.speechOpacity > 0.6 ? "auto" : "none";
		}

		if (speechText && lastGreetingSlice !== state.greetingSlice) {
			lastGreetingSlice = state.greetingSlice;
			speechText.textContent = state.greetingSlice;
			speechBubble?.setAttribute("aria-busy", String(!state.greetingComplete));
		}

		if (speechCursor) {
			speechCursor.classList.toggle(
				"is-hidden",
				state.greetingComplete || state.speechOpacity <= 0.1,
			);
		}
	};

	const renderStrollers = (dt: number, walkState: YuyukoWalkState) => {
		const partFactor = walkState.crowdPartFactor;
		actorFrames.length = 0;

		// 0.42 -> 0.62 先平滑收步减速，0.62 后再停步转向幽幽子，彻底消除倒着走的“太空步”
		const approachSpeedScale =
			partFactor <= 0.42
				? 1
				: partFactor >= 0.62
					? 0
					: 1 - smoothstep01((partFactor - 0.42) / 0.2);

		for (const stroller of strollers) {
			if (stroller.bubbleTimer > 0) {
				stroller.bubbleTimer = Math.max(0, stroller.bubbleTimer - dt);
				if (stroller.bubbleTimer === 0) {
					stroller.element.classList.remove("is-chatting");
				}
			}

			if (stroller.pauseTimer > 0) {
				stroller.pauseTimer = Math.max(0, stroller.pauseTimer - dt);
			}

			const yieldingToYuyuko = partFactor >= 0.62;
			const frozen =
				yieldingToYuyuko || stroller.pauseTimer > 0 || stroller.hovering;
			const effectiveDir: 1 | -1 =
				yieldingToYuyuko && stroller.pauseTimer <= 0 && !stroller.hovering
					? (-stroller.lane.partDirection as 1 | -1)
					: stroller.gait.direction;

			const gaitState = advanceStrollerGait(
				stroller.gait,
				stroller.lane,
				dt,
				frozen,
				{
					speedScale: approachSpeedScale,
					targetFacing: effectiveDir,
				},
			);

			if (stroller.reactElapsed < stroller.reactDuration) {
				stroller.reactElapsed = Math.min(
					stroller.reactDuration,
					stroller.reactElapsed + dt,
				);
			}
			const reactP = stroller.reactElapsed / stroller.reactDuration;
			const reaction = computeStrollerClickReaction(
				stroller.lane.id,
				reactP,
				stroller.lastDir,
			);
			stroller.reactOffsetX = damp(
				stroller.reactOffsetX,
				reaction.offsetX,
				20,
				dt,
			);
			stroller.reactOffsetY = damp(
				stroller.reactOffsetY,
				reaction.offsetY,
				20,
				dt,
			);
			stroller.reactTiltDeg = damp(
				stroller.reactTiltDeg,
				reaction.tiltDeg,
				18,
				dt,
			);
			stroller.reactScaleX = damp(
				stroller.reactScaleX,
				reaction.scaleXMul,
				20,
				dt,
			);
			stroller.reactScaleY = damp(
				stroller.reactScaleY,
				reaction.scaleYMul,
				20,
				dt,
			);

			// 按角色所在内外圈施加强弱有别的退避幅度，并钳制在画面安全边界内
			const partOffsetX =
				stroller.lane.partDirection * partFactor * stroller.lane.partSpan;
			const displayX = Math.min(93.5, Math.max(5.5, gaitState.x + partOffsetX));
			const displayBottom =
				stroller.lane.baseBottomPercent +
				gaitState.bottomOffsetPercent * (1 - partFactor * 0.35);

			const bobY = gaitState.yOffsetPx + stroller.reactOffsetY;
			const rawFlipX = gaitState.facingVisual * stroller.lane.naturalFacing;
			const flipX =
				Math.abs(rawFlipX) < 0.06 ? (rawFlipX < 0 ? -0.06 : 0.06) : rawFlipX;
			const perspectiveScale =
				stroller.lane.depthScale * gaitState.depthScaleMul;
			const opacity =
				Math.max(0.32, 1 - partFactor * 0.58) * gaitState.opacityMul;

			stroller.element.style.left = `${displayX.toFixed(2)}%`;
			stroller.element.style.bottom = `${displayBottom.toFixed(2)}%`;
			stroller.element.style.opacity = opacity.toFixed(3);
			stroller.element.style.filter =
				partFactor > 0.18 ? `blur(${(partFactor * 1.9).toFixed(2)}px)` : "none";
			stroller.sprite.style.transform = `translate3d(${stroller.reactOffsetX.toFixed(1)}px, ${bobY.toFixed(2)}px, 0) scaleX(${(flipX * gaitState.scaleXMul * stroller.reactScaleX * perspectiveScale).toFixed(3)}) scaleY(${(gaitState.scaleYMul * stroller.reactScaleY * perspectiveScale).toFixed(3)}) rotate(${(gaitState.tiltDeg + stroller.reactTiltDeg).toFixed(2)}deg)`;

			const reactLiftRatio = Math.max(0, -stroller.reactOffsetY) / 28;
			const shadowScale = Math.max(
				0.2,
				gaitState.shadowScaleMul * (1 - reactLiftRatio * 0.25),
			);
			stroller.shadow.style.transform = `translateX(-50%) scaleX(${(shadowScale * perspectiveScale).toFixed(3)})`;
			stroller.shadow.style.opacity = (
				0.36 *
				shadowScale *
				gaitState.opacityMul
			).toFixed(3);

			if (stroller.lane.gait === "gap-teleport" && yukariGap) {
				const portalActive = gaitState.gapPortalScale * (1 - partFactor);
				const rawPortalX =
					gaitState.actionMode === "gap-in"
						? gaitState.gapTargetX
						: gaitState.gapOriginX;
				const portalSpan = Math.max(
					0.1,
					stroller.lane.maxX - stroller.lane.minX,
				);
				const portalRatio = Math.min(
					1,
					Math.max(0, (rawPortalX - stroller.lane.minX) / portalSpan),
				);
				const portalBottom =
					stroller.lane.baseBottomPercent +
					(portalRatio - 0.5) * stroller.lane.depthSlopePercent;
				const portalDepthScale = Math.max(
					0.85,
					1 - (portalRatio - 0.5) * stroller.lane.depthSlopePercent * 0.018,
				);
				const portalX = Math.min(93.5, Math.max(5.5, rawPortalX + partOffsetX));
				yukariGap.style.left = `${portalX.toFixed(2)}%`;
				yukariGap.style.bottom = `${portalBottom.toFixed(2)}%`;
				yukariGap.style.opacity = portalActive.toFixed(3);
				yukariGap.style.transform = `translate(-50%, 6%) scaleX(${(Math.min(1, portalActive * 1.1) * portalDepthScale).toFixed(3)}) scaleY(${(Math.max(0.15, portalActive) * portalDepthScale).toFixed(3)})`;
			}

			const groundY = canvasH * (1 - displayBottom / 100);
			const footX = (displayX / 100) * canvasW + stroller.reactOffsetX;
			const footY = groundY + bobY;
			const spriteH = strollerSpriteHeight(perspectiveScale);
			stroller.lastX = footX;
			stroller.lastY = footY - spriteH * 0.32;
			stroller.lastGroundY = groundY;
			stroller.lastDir = effectiveDir;

			actorFrames.push({
				id: stroller.lane.id,
				kind: stroller.lane.particle,
				x: footX,
				y: footY,
				groundY,
				height: spriteH,
				direction: effectiveDir,
				facing: gaitState.facingVisual,
				actionMode: gaitState.actionMode,
				alpha: opacity,
			});

			if (canvasW > 0 && partFactor < 0.62) {
				if (gaitState.emitAccent) {
					vfx.accent(
						stroller.lane.particle,
						footX,
						stroller.lastY,
						effectiveDir,
						groundY,
					);
				}
				if (gaitState.emitParticle) {
					vfx.emit(
						stroller.lane.particle,
						footX,
						stroller.lastY,
						effectiveDir,
						groundY,
					);
				}
			}
		}
	};

	const clickCleanups: Array<() => void> = [];
	for (const stroller of strollers) {
		const onStrollerClick = () => {
			stroller.reactDuration =
				stroller.lane.id === "cirno"
					? 0.72
					: stroller.lane.id === "youmu"
						? 0.48
						: 0.56;
			stroller.reactElapsed = 0;
			stroller.pauseTimer = 2.45;
			stroller.bubbleTimer = 2.7;
			stroller.element.classList.add("is-chatting");
			vfx.burst(
				stroller.lane.particle,
				stroller.lastX,
				stroller.lastY,
				stroller.lastDir,
				stroller.lastGroundY,
			);
		};
		const onHoverEnter = () => {
			stroller.hovering = true;
		};
		const onHoverLeave = () => {
			stroller.hovering = false;
		};
		stroller.element.addEventListener("click", onStrollerClick);
		stroller.element.addEventListener("pointerenter", onHoverEnter);
		stroller.element.addEventListener("pointerleave", onHoverLeave);
		stroller.element.addEventListener("focusin", onHoverEnter);
		stroller.element.addEventListener("focusout", onHoverLeave);
		clickCleanups.push(() => {
			stroller.element.removeEventListener("click", onStrollerClick);
			stroller.element.removeEventListener("pointerenter", onHoverEnter);
			stroller.element.removeEventListener("pointerleave", onHoverLeave);
			stroller.element.removeEventListener("focusin", onHoverEnter);
			stroller.element.removeEventListener("focusout", onHoverLeave);
		});
	}

	// 鼠标拂过幽幽子身边时轻轻闭眼微笑收扇（不拦截底层点击掉落）
	const onHeroPointerMove = (event: PointerEvent) => {
		if (reducedMotionQuery.matches || !yuyukoBlinkFrame || !yuyukoRig) return;
		if (currentFrame !== "greet") return;
		const nowSec = performance.now() / 1000;
		if (nowSec < hoverSmileCooldownUntil) return;
		const rect = yuyukoRig.getBoundingClientRect();
		const inside =
			event.clientX >= rect.left + rect.width * 0.14 &&
			event.clientX <= rect.right - rect.width * 0.14 &&
			event.clientY >= rect.top + rect.height * 0.08 &&
			event.clientY <= rect.bottom - rect.height * 0.08;
		if (!inside) return;
		blinkEndAt = nowSec + 0.9;
		nextBlinkAt = blinkEndAt + 3.1;
		hoverSmileCooldownUntil = nowSec + 4.2;
	};
	hero.addEventListener("pointermove", onHeroPointerMove, { passive: true });
	clickCleanups.push(() =>
		hero.removeEventListener("pointermove", onHeroPointerMove),
	);

	const tick = (now: number) => {
		if (disposed || !loopRunning) return;
		const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
		lastTime = now;
		const elapsed = now / 1000;
		const walkState = computeYuyukoWalkState(currentProgress, greetingText);
		renderStrollers(dt, walkState);
		if (frontCtx) {
			const rigH = Math.min(window.innerHeight * 0.64, 540);
			const isWalking =
				walkState.progress >= COURTYARD_TIMELINE.walkStart + 0.01 &&
				walkState.progress < COURTYARD_TIMELINE.walkEnd &&
				walkState.walkProgress < 1;
			vfx.render(frontCtx, backCtx, {
				dt,
				time: elapsed,
				progress: currentProgress,
				depthRatio: walkState.depthRatio,
				crowdPartFactor: walkState.crowdPartFactor,
				yuyuko: {
					x: canvasW / 2 + walkState.lateralOffsetPx,
					footY: canvasH * (1 - walkState.bottomPercent / 100),
					height: rigH * walkState.scale,
					stepIndex: walkState.stepIndex,
					isWalking,
				},
				actors: actorFrames,
			});
		}
		applyWalkProgress(currentProgress, elapsed, dt, walkState);
		rafId = window.requestAnimationFrame(tick);
	};

	const startLoop = () => {
		if (loopRunning || disposed) return;
		loopRunning = true;
		lastTime = performance.now();
		rafId = window.requestAnimationFrame(tick);
	};

	const stopLoop = () => {
		loopRunning = false;
		window.cancelAnimationFrame(rafId);
	};

	// 离开首屏或标签页隐藏时暂停逐帧渲染
	const syncLoop = () => {
		if (reducedMotionQuery.matches) return;
		if (heroVisible && document.visibilityState === "visible") startLoop();
		else stopLoop();
	};
	const visibilityObserver = new IntersectionObserver((entries) => {
		heroVisible = entries.some((entry) => entry.isIntersecting);
		syncLoop();
	});
	visibilityObserver.observe(hero);
	document.addEventListener("visibilitychange", syncLoop);

	const handleResize = () => {
		if (resizeRaf) return;
		resizeRaf = window.requestAnimationFrame(() => {
			resizeRaf = 0;
			if (hero.clientWidth !== canvasW || hero.clientHeight !== canvasH) {
				resizeCanvas();
			}
		});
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
			const saluteDir = -stroller.lane.partDirection as 1 | -1;
			stroller.element.style.left = `${stroller.gait.x.toFixed(2)}%`;
			stroller.element.style.bottom = `${stroller.lane.baseBottomPercent.toFixed(2)}%`;
			stroller.element.style.opacity = "0.9";
			stroller.sprite.style.transform = `scaleX(${(saluteDir * stroller.lane.naturalFacing * stroller.lane.depthScale).toFixed(3)}) scaleY(${stroller.lane.depthScale.toFixed(3)})`;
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
				// 只更新进度；样式统一在 rAF 里写
				currentProgress = scrollState.progress;
				if (!loopRunning) {
					applyWalkProgress(currentProgress, performance.now() / 1000);
				}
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
		syncLoop();
	}

	return () => {
		disposed = true;
		cancelScrollTriggerRefresh();
		stopLoop();
		window.cancelAnimationFrame(resizeRaf);
		visibilityObserver.disconnect();
		document.removeEventListener("visibilitychange", syncLoop);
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

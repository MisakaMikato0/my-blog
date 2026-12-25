import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import {
	advanceStrollerGait,
	COURTYARD_GREETING_TEXT,
	COURTYARD_STROLLERS,
	type CourtyardStrollerLane,
	computeYuyukoWalkState,
	createInitialStrollerGaitState,
	type StrollerGaitState,
	type YuyukoFrame,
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
	hopBoost: number;
	pauseTimer: number;
	bubbleTimer: number;
	lastX: number;
	lastY: number;
	lastDir: 1 | -1;
}

const ROOT_FONT_PX = 16;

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
				lastX: 0,
				lastY: 0,
				lastDir: 1 as 1 | -1,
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
	const vfx = createCourtyardVfx();
	const actorFrames: CourtyardActorFrame[] = [];
	let loopRunning = false;
	let heroVisible = true;
	let resizeRaf = 0;
	const bgWrap = hero.querySelector<HTMLElement>(".courtyard-bg-wrap");
	const fan = hero.querySelector<HTMLElement>("[data-yuyuko-fan]");
	let lastBlurStep = -1;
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
		vfx.resize(canvasW, canvasH);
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

		// 展扇：0.60–0.72 展开，0.86–0.96 收起
		if (fan) {
			const open = Math.min(1, Math.max(0, (currentProgress - 0.6) / 0.12));
			const close = Math.min(1, Math.max(0, (currentProgress - 0.86) / 0.1));
			const k =
				open * open * (3 - 2 * open) * (1 - close * close * (3 - 2 * close));
			fan.style.setProperty("--fan-angle", `${(k * 150).toFixed(1)}deg`);
			fan.style.opacity = k > 0.01 ? Math.min(1, k * 1.6).toFixed(3) : "0";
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
			speechBubble?.setAttribute("aria-busy", String(!state.greetingComplete));
		}

		if (speechCursor) {
			speechCursor.classList.toggle(
				"is-hidden",
				state.greetingComplete || state.speechOpacity <= 0.1,
			);
		}
	};

	const renderStrollers = (dt: number) => {
		const walkState = computeYuyukoWalkState(currentProgress, greetingText);
		const partFactor = walkState.crowdPartFactor;
		actorFrames.length = 0;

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

			const footX = (displayX / 100) * canvasW;
			const footY =
				canvasH * (1 - stroller.lane.baseBottomPercent / 100) + bobY;
			stroller.lastX = footX;
			stroller.lastY = footY - 30;
			stroller.lastDir = gaitState.direction;
			actorFrames.push({
				id: stroller.lane.id,
				kind: stroller.lane.particle,
				x: footX,
				y: footY,
				height: strollerSpriteHeight(stroller.lane.depthScale),
				direction: gaitState.direction,
				alpha: opacity,
			});

			if (gaitState.emitParticle && partFactor < 0.7 && canvasW > 0) {
				vfx.emit(
					stroller.lane.particle,
					footX,
					footY - 30,
					gaitState.direction,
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
			vfx.burst(
				stroller.lane.particle,
				stroller.lastX,
				stroller.lastY,
				stroller.lastDir,
			);
		};
		stroller.element.addEventListener("click", onStrollerClick);
		clickCleanups.push(() =>
			stroller.element.removeEventListener("click", onStrollerClick),
		);
	}

	const tick = (now: number) => {
		if (disposed || !loopRunning) return;
		const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
		lastTime = now;
		const elapsed = now / 1000;
		const walkState = computeYuyukoWalkState(currentProgress, greetingText);
		renderStrollers(dt);
		if (ctx) {
			const rigH = Math.min(window.innerHeight * 0.64, 540);
			vfx.render(ctx, {
				dt,
				time: elapsed,
				progress: currentProgress,
				depthRatio: walkState.depthRatio,
				crowdPartFactor: walkState.crowdPartFactor,
				yuyuko: {
					x: canvasW / 2,
					footY: canvasH * (1 - walkState.bottomPercent / 100),
					height: rigH * walkState.scale,
				},
				actors: actorFrames,
			});
		}
		applyWalkProgress(currentProgress, elapsed);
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

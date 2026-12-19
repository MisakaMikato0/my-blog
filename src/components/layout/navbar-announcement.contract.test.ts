import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { describe, expect, it, vi } from "vitest";

const navbarSource = fs.readFileSync(
	path.resolve(process.cwd(), "src/components/layout/Navbar.astro"),
	"utf8",
);

function mountAnnouncementClickHandler() {
	const match = navbarSource.match(
		/announcementModal\?\.addEventListener\("click",\s*\(event\)\s*=>\s*\{[\s\S]*?\n\}\);/,
	);
	expect(match, "Navbar.astro 应包含公告弹窗 click 委托监听").toBeTruthy();

	document.body.innerHTML = `
		<div class="nav-announcement-modal is-open" id="nav-announcement-modal" role="dialog">
			<div class="nav-announcement-backdrop" data-nav-announcement-close></div>
			<div class="nav-announcement-panel">
				<div class="nav-announcement-header">
					<span>公告</span>
					<button aria-label="关闭公告" class="nav-announcement-close" data-nav-announcement-close type="button">
						<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
							<path fill="currentColor" d="M6 6L18 18" />
						</svg>
					</button>
				</div>
				<div class="nav-announcement-list">
					<article class="nav-announcement-item">
						<p class="nav-announcement-item__content">公告内容</p>
					</article>
				</div>
			</div>
		</div>
	`;

	const announcementModal = document.getElementById("nav-announcement-modal");
	const closeAnnouncementModal = vi.fn(() => {
		announcementModal?.classList.remove("is-open");
	});

	vm.runInNewContext(match?.[0] ?? "", {
		announcementModal,
		closeAnnouncementModal,
		Element: window.Element,
		HTMLElement: window.HTMLElement,
		SVGElement: window.SVGElement,
	});

	return { announcementModal, closeAnnouncementModal };
}

describe("导航栏公告弹窗关闭交互", () => {
	it("点击关闭按钮内的 SVG 或 path 图标也能关闭弹窗", () => {
		const { announcementModal, closeAnnouncementModal } =
			mountAnnouncementClickHandler();
		const svg = announcementModal?.querySelector("svg");
		const pathEl = announcementModal?.querySelector("path");

		expect(svg).toBeTruthy();
		expect(pathEl).toBeTruthy();

		pathEl?.dispatchEvent(
			new MouseEvent("click", { bubbles: true, cancelable: true }),
		);
		expect(closeAnnouncementModal).toHaveBeenCalledTimes(1);
		expect(announcementModal?.classList.contains("is-open")).toBe(false);

		announcementModal?.classList.add("is-open");
		svg?.dispatchEvent(
			new MouseEvent("click", { bubbles: true, cancelable: true }),
		);
		expect(closeAnnouncementModal).toHaveBeenCalledTimes(2);
		expect(announcementModal?.classList.contains("is-open")).toBe(false);
	});

	it("点击关闭按钮外缘与遮罩可关闭，点击面板正文不会误关", () => {
		const { announcementModal, closeAnnouncementModal } =
			mountAnnouncementClickHandler();
		const button = announcementModal?.querySelector(".nav-announcement-close");
		const backdrop = announcementModal?.querySelector(
			".nav-announcement-backdrop",
		);
		const content = announcementModal?.querySelector(
			".nav-announcement-item__content",
		);

		content?.dispatchEvent(
			new MouseEvent("click", { bubbles: true, cancelable: true }),
		);
		expect(closeAnnouncementModal).not.toHaveBeenCalled();

		button?.dispatchEvent(
			new MouseEvent("click", { bubbles: true, cancelable: true }),
		);
		expect(closeAnnouncementModal).toHaveBeenCalledTimes(1);

		announcementModal?.classList.add("is-open");
		backdrop?.dispatchEvent(
			new MouseEvent("click", { bubbles: true, cancelable: true }),
		);
		expect(closeAnnouncementModal).toHaveBeenCalledTimes(2);
	});
});

import { describe, expect, it, vi } from "vitest";
import { waitForPageLoaderHidden } from "@/utils/page-loader-controller.js";

describe("waitForPageLoaderHidden", () => {
	it("resolves when the hidden event is lost and timeout expires", async () => {
		document.body.innerHTML = '<div id="page-loader"></div>';
		vi.useFakeTimers();

		const promise = waitForPageLoaderHidden({ timeout: 10 });
		await vi.advanceTimersByTimeAsync(10);

		await expect(promise).resolves.toBeUndefined();
		vi.useRealTimers();
	});

	it("settles immediately when AbortSignal aborts", async () => {
		document.body.innerHTML = '<div id="page-loader"></div>';
		const controller = new AbortController();

		const promise = waitForPageLoaderHidden({
			signal: controller.signal,
			timeout: 10000,
		});
		controller.abort();

		await expect(promise).resolves.toBeUndefined();
	});
});

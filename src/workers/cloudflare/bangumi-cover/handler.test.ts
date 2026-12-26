import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
	extractBangumiCoverPath,
	toBangumiCoverProxyUrl,
} from "@/utils/bangumi-image";
import { handleBangumiCover } from "./handler";

const SAMPLE_JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xd9]);

describe("Bangumi 封面路径白名单与 URL 改写", () => {
	it("将 lain.bgm.tv 的封面、缩放图与默认占位图改写为站内代理路径", () => {
		expect(
			toBangumiCoverProxyUrl(
				"https://lain.bgm.tv/pic/cover/m/c2/0a/253_t3XWb.jpg",
			),
		).toBe("/api/bangumi-cover/pic/cover/m/c2/0a/253_t3XWb.jpg");

		expect(
			toBangumiCoverProxyUrl(
				"http://lain.bgm.tv/r/400/pic/cover/l/0e/1e/424883_Bpz5y.jpg",
			),
		).toBe("/api/bangumi-cover/r/400/pic/cover/l/0e/1e/424883_Bpz5y.jpg");

		expect(
			toBangumiCoverProxyUrl("https://lain.bgm.tv/img/no_icon_subject.png"),
		).toBe("/api/bangumi-cover/img/no_icon_subject.png");
	});

	it("非 lain.bgm.tv 域名、已代理路径或非法后缀保持原样", () => {
		expect(toBangumiCoverProxyUrl("https://example.com/m.jpg")).toBe(
			"https://example.com/m.jpg",
		);
		expect(
			toBangumiCoverProxyUrl(
				"/api/bangumi-cover/pic/cover/m/c2/0a/253_t3XWb.jpg",
			),
		).toBe("/api/bangumi-cover/pic/cover/m/c2/0a/253_t3XWb.jpg");
		expect(toBangumiCoverProxyUrl("https://lain.bgm.tv/evil.html")).toBe(
			"https://lain.bgm.tv/evil.html",
		);
		expect(toBangumiCoverProxyUrl("")).toBe("");
	});

	it("拒绝目录穿越、非白名单目录与非法扩展名", () => {
		expect(
			extractBangumiCoverPath("/api/bangumi-cover/pic/cover/../../secret.jpg"),
		).toBeNull();
		expect(
			extractBangumiCoverPath("/api/bangumi-cover/pic/cover/%2e%2e/secret.jpg"),
		).toBeNull();
		expect(
			extractBangumiCoverPath("/api/bangumi-cover/user/avatar.jpg"),
		).toBeNull();
		expect(
			extractBangumiCoverPath("/api/bangumi-cover/pic/cover/m/1.svg"),
		).toBeNull();
	});
});

describe("handleBangumiCover", () => {
	beforeEach(() => {
		vi.stubGlobal("fetch", vi.fn());
	});

	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it("非 GET/HEAD 请求返回 405", async () => {
		const response = await handleBangumiCover(
			new Request(
				"https://hakugyokurou.fun/api/bangumi-cover/pic/cover/m/c2/0a/253.jpg",
				{ method: "POST" },
			),
		);
		expect(response.status).toBe(405);
	});

	it("非法路径返回 400 且不触发上游请求", async () => {
		const fetchMock = vi.fn();
		vi.stubGlobal("fetch", fetchMock);

		const response = await handleBangumiCover(
			new Request("https://hakugyokurou.fun/api/bangumi-cover/other/253.jpg"),
		);
		expect(response.status).toBe(400);
		expect(fetchMock).not.toHaveBeenCalled();
	});

	it("成功反代 lain.bgm.tv 图片并写入长效缓存头与 Edge Cache", async () => {
		const fetchMock = vi.fn().mockResolvedValue(
			new Response(SAMPLE_JPEG, {
				status: 200,
				headers: {
					"Content-Type": "image/jpeg",
					ETag: '"bgm-253"',
				},
			}),
		);
		const cacheMatch = vi.fn().mockResolvedValue(undefined);
		const cachePut = vi.fn().mockResolvedValue(undefined);
		const waitUntil = vi.fn();

		vi.stubGlobal("fetch", fetchMock);
		vi.stubGlobal("caches", {
			default: { match: cacheMatch, put: cachePut },
		});

		const response = await handleBangumiCover(
			new Request(
				"https://hakugyokurou.fun/api/bangumi-cover/pic/cover/m/c2/0a/253.jpg?bust=123",
			),
			{ waitUntil },
		);

		expect(response.status).toBe(200);
		expect(response.headers.get("Content-Type")).toBe("image/jpeg");
		expect(response.headers.get("Cache-Control")).toContain("max-age=2592000");
		expect(response.headers.get("Cache-Control")).toContain("immutable");
		expect(response.headers.get("X-Content-Type-Options")).toBe("nosniff");
		expect(response.headers.get("ETag")).toBe('"bgm-253"');
		expect(new Uint8Array(await response.arrayBuffer())).toEqual(SAMPLE_JPEG);

		const [upstreamUrl, init] = fetchMock.mock.calls[0] as [
			string,
			RequestInit,
		];
		expect(upstreamUrl).toBe("https://lain.bgm.tv/pic/cover/m/c2/0a/253.jpg");
		expect((init.headers as Record<string, string>).Referer).toBe(
			"https://bgm.tv/",
		);

		// 缓存键忽略随机 query 参数，防止缓存穿透
		const matchedKey = cacheMatch.mock.calls[0]?.[0] as Request;
		expect(matchedKey.url).toBe(
			"https://hakugyokurou.fun/api/bangumi-cover/pic/cover/m/c2/0a/253.jpg",
		);
		expect(cachePut).toHaveBeenCalledTimes(1);
		expect(waitUntil).toHaveBeenCalledTimes(1);
	});

	it("命中 Edge Cache 时直接返回缓存，不再请求上游", async () => {
		const fetchMock = vi.fn();
		const cachedResponse = new Response(SAMPLE_JPEG, {
			status: 200,
			headers: { "Content-Type": "image/jpeg" },
		});
		vi.stubGlobal("fetch", fetchMock);
		vi.stubGlobal("caches", {
			default: {
				match: vi.fn().mockResolvedValue(cachedResponse),
				put: vi.fn(),
			},
		});

		const response = await handleBangumiCover(
			new Request(
				"https://hakugyokurou.fun/api/bangumi-cover/pic/cover/m/c2/0a/253.jpg",
			),
		);
		expect(response.status).toBe(200);
		expect(fetchMock).not.toHaveBeenCalled();
	});

	it("上游返回非 image/* 类型时拒绝透传并返回 502", async () => {
		vi.stubGlobal(
			"fetch",
			vi.fn().mockResolvedValue(
				new Response("<html>blocked</html>", {
					status: 200,
					headers: { "Content-Type": "text/html; charset=utf-8" },
				}),
			),
		);

		const response = await handleBangumiCover(
			new Request(
				"https://hakugyokurou.fun/api/bangumi-cover/pic/cover/m/c2/0a/253.jpg",
			),
		);
		expect(response.status).toBe(502);
	});

	it("上游 404 时透传 404 状态", async () => {
		vi.stubGlobal(
			"fetch",
			vi.fn().mockResolvedValue(new Response("Not Found", { status: 404 })),
		);

		const response = await handleBangumiCover(
			new Request(
				"https://hakugyokurou.fun/api/bangumi-cover/pic/cover/m/c2/0a/404.jpg",
			),
		);
		expect(response.status).toBe(404);
	});
});

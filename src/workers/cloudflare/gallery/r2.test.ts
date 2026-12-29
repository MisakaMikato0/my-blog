import { describe, expect, it, vi } from "vitest";
import { handleDynamic } from "../dynamic/handler";
import { DYNAMIC_FEED_CACHE_KEY } from "../dynamic/storage";
import { handleGallery } from "./handler";
import { getMediaCdnHost, readMediaIndex, updateMediaJson } from "./r2";

function createMockR2Bucket() {
	const store = new Map<
		string,
		{
			body: Uint8Array;
			etag: string;
			contentType?: string;
			cacheControl?: string;
		}
	>();
	let seq = 0;

	const bucket = {
		async get(key: string) {
			const entry = store.get(key);
			if (!entry) return null;
			const bytes = entry.body;
			return {
				key,
				etag: entry.etag,
				async text() {
					return new TextDecoder().decode(bytes);
				},
				async json() {
					return JSON.parse(new TextDecoder().decode(bytes));
				},
				async arrayBuffer() {
					return bytes.buffer.slice(
						bytes.byteOffset,
						bytes.byteOffset + bytes.byteLength,
					);
				},
			};
		},
		async put(
			key: string,
			value: string | ArrayBuffer | ArrayBufferView,
			options?: {
				httpMetadata?: { contentType?: string; cacheControl?: string };
				onlyIf?: { etagMatches?: string; etagDoesNotMatch?: string };
			},
		) {
			const existing = store.get(key);
			if (
				options?.onlyIf?.etagMatches &&
				existing?.etag !== options.onlyIf.etagMatches
			) {
				return null;
			}
			if (options?.onlyIf?.etagDoesNotMatch === "*" && existing) {
				return null;
			}
			let body: Uint8Array;
			if (typeof value === "string") {
				body = new TextEncoder().encode(value);
			} else if (value instanceof ArrayBuffer) {
				body = new Uint8Array(value.slice(0));
			} else {
				body = new Uint8Array(
					value.buffer.slice(
						value.byteOffset,
						value.byteOffset + value.byteLength,
					),
				);
			}
			const etag = `etag-${++seq}`;
			store.set(key, {
				body,
				etag,
				contentType: options?.httpMetadata?.contentType,
				cacheControl: options?.httpMetadata?.cacheControl,
			});
			return { key, etag };
		},
		async delete(key: string) {
			store.delete(key);
		},
		_store: store,
	};

	return bucket as unknown as R2Bucket & { _store: typeof store };
}

function makeEnv(bucket: R2Bucket): Env {
	return {
		ASSETS: { fetch: vi.fn() } as unknown as Fetcher,
		GALLERY_ADMIN_TOKEN: "test-token",
		DYNAMIC_ADMIN_TOKEN: "dyn-token",
		MEDIA_BUCKET: bucket,
		MEDIA_CDN_HOST: "https://r2-media.hakugyokurou.fun/",
	};
}

describe("R2 media storage adapter", () => {
	it("normalizes MEDIA_CDN_HOST cleanly", () => {
		const bucket = createMockR2Bucket();
		expect(getMediaCdnHost(makeEnv(bucket))).toBe(
			"https://r2-media.hakugyokurou.fun",
		);
	});

	it("retries updateMediaJson on ETag mismatch", async () => {
		const bucket = createMockR2Bucket();
		const env = makeEnv(bucket);
		await updateMediaJson<{ version?: number; items: string[] }>(
			env,
			"test.json",
			(data) => {
				data.items = ["first"];
			},
		);

		let calls = 0;
		const origPut = bucket.put.bind(bucket);
		bucket.put = (async (key: string, value: string, opts?: unknown) => {
			calls++;
			if (calls === 1) {
				// Simulate a competing write before our first conditional put lands
				await origPut(
					key,
					JSON.stringify({ version: 2, items: ["first", "other"] }),
				);
				return null;
			}
			return await origPut(key, value, opts as never);
		}) as typeof bucket.put;

		const updated = await updateMediaJson<{
			version?: number;
			items: string[];
		}>(env, "test.json", (data) => {
			data.items = [...(data.items || []), "mine"];
		});
		expect(calls).toBe(2);
		expect(updated.version).toBe(3);
		expect(updated.items).toEqual(["first", "other", "mine"]);
	});

	it("handles gallery upload with thumbnail and registers it in index", async () => {
		const bucket = createMockR2Bucket();
		const env = makeEnv(bucket);
		const form = new FormData();
		form.append("albumId", "fumo");
		form.append(
			"file",
			new File([new Uint8Array([1, 2, 3, 4])], "photo.png", {
				type: "image/png",
			}),
		);
		form.append(
			"thumb",
			new File([new Uint8Array([9, 8, 7])], "photo.webp", {
				type: "image/webp",
			}),
		);

		const uploadReq = new Request(
			"https://hakugyokurou.fun/api/gallery/upload",
			{
				method: "POST",
				headers: { Authorization: "Bearer test-token" },
			},
		);
		Object.defineProperty(uploadReq, "formData", {
			value: async () => form,
		});
		const uploadRes = await handleGallery(uploadReq, env);
		expect(uploadRes.status, await uploadRes.clone().text()).toBe(200);
		const uploaded = (await uploadRes.json()) as {
			path: string;
			thumb: string;
			size: number;
			cdnUrl: string;
		};
		expect(uploaded.path).toMatch(/^\/gallery\/fumo\/.+\.png$/);
		expect(uploaded.thumb).toMatch(/^\/gallery\/\.thumbs\/fumo\/.+\.webp$/);
		expect(uploaded.cdnUrl).toBe(
			`https://r2-media.hakugyokurou.fun${uploaded.path}`,
		);
		expect(bucket._store.get(uploaded.path.slice(1))?.cacheControl).toBe(
			"public, max-age=31536000, immutable",
		);
		expect(bucket._store.get(uploaded.thumb.slice(1))?.contentType).toBe(
			"image/webp",
		);

		const completeRes = await handleGallery(
			new Request("https://hakugyokurou.fun/api/gallery/complete", {
				method: "POST",
				headers: {
					Authorization: "Bearer test-token",
					"Content-Type": "application/json",
				},
				body: JSON.stringify({
					albumId: "fumo",
					path: uploaded.path,
					thumb: uploaded.thumb,
					size: uploaded.size,
				}),
			}),
			env,
		);
		expect(completeRes.status).toBe(200);
		const index = await readMediaIndex(env);
		expect(index.albums[0].photos[0].thumb).toBe(uploaded.thumb);

		const getRes = await handleGallery(
			new Request("https://hakugyokurou.fun/api/gallery/index"),
			env,
		);
		expect(getRes.status).toBe(200);
		expect(getRes.headers.get("Cache-Control")).toContain("s-maxage=3600");

		const headRes = await handleGallery(
			new Request("https://hakugyokurou.fun/api/gallery/index", {
				method: "HEAD",
			}),
			env,
		);
		expect(headRes.status).toBe(200);
		expect(await headRes.text()).toBe("");

		const delRes = await handleGallery(
			new Request("https://hakugyokurou.fun/api/gallery/delete", {
				method: "POST",
				headers: {
					Authorization: "Bearer test-token",
					"Content-Type": "application/json",
				},
				body: JSON.stringify({ albumId: "fumo", path: uploaded.path }),
			}),
			env,
		);
		expect(delRes.status).toBe(200);
		expect(bucket._store.has(uploaded.path.slice(1))).toBe(false);
		expect(bucket._store.has(uploaded.thumb.slice(1))).toBe(false);
	});

	it("caches dynamic feed in R2 snapshot, supports HEAD, and invalidates on write", async () => {
		const bucket = createMockR2Bucket();
		const env = makeEnv(bucket);
		const pending: Promise<unknown>[] = [];
		const ctx = {
			waitUntil(promise: Promise<unknown>) {
				pending.push(promise);
			},
		};

		const createRes = await handleDynamic(
			new Request("https://hakugyokurou.fun/api/dynamic/manage", {
				method: "POST",
				headers: {
					Authorization: "Bearer dyn-token",
					"Content-Type": "application/json",
				},
				body: JSON.stringify({ content: "你好 **白玉楼**" }),
			}),
			env,
			ctx,
		);
		expect(createRes.status).toBe(200);
		await Promise.all(pending.splice(0));

		const missRes = await handleDynamic(
			new Request("https://hakugyokurou.fun/api/dynamic.json"),
			env,
			ctx,
		);
		expect(missRes.status).toBe(200);
		expect(missRes.headers.get("X-Dynamic-Cache")).toBe("MISS");
		expect(missRes.headers.get("Cache-Control")).toContain("s-maxage=3600");
		const missItems = (await missRes.json()) as Array<{ html: string }>;
		expect(missItems[0].html).toContain("<strong>白玉楼</strong>");
		await Promise.all(pending.splice(0));
		expect(bucket._store.has(DYNAMIC_FEED_CACHE_KEY)).toBe(true);

		const snapRes = await handleDynamic(
			new Request("https://hakugyokurou.fun/api/dynamic.json"),
			env,
			ctx,
		);
		expect(snapRes.status).toBe(200);
		expect(snapRes.headers.get("X-Dynamic-Cache")).toBe("MISS-SNAP");

		const headRes = await handleDynamic(
			new Request("https://hakugyokurou.fun/api/dynamic.json", {
				method: "HEAD",
			}),
			env,
			ctx,
		);
		expect(headRes.status).toBe(200);
		expect(await headRes.text()).toBe("");
		expect(headRes.headers.get("X-Dynamic-Cache")).toBe("MISS-SNAP");

		const secondCreateRes = await handleDynamic(
			new Request("https://hakugyokurou.fun/api/dynamic/manage", {
				method: "POST",
				headers: {
					Authorization: "Bearer dyn-token",
					"Content-Type": "application/json",
				},
				body: JSON.stringify({ content: "第二条动态" }),
			}),
			env,
			ctx,
		);
		expect(secondCreateRes.status).toBe(200);
		await Promise.all(pending.splice(0));
		expect(bucket._store.has(DYNAMIC_FEED_CACHE_KEY)).toBe(false);
	});
});

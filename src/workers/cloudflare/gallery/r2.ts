/**
 * 媒体存储适配层：优先使用 Cloudflare R2 绑定（env.MEDIA_BUCKET），
 * 未绑定 R2 时自动回退到又拍云 REST（便于本地开发与灰度回滚）。
 */

import type { GalleryIndex } from "./types";
import {
	deleteFile as deleteUpyunFile,
	getUpyunConfig,
	readBucketFile as readUpyunFile,
	readJsonFile as readUpyunJson,
	updateJsonFile as updateUpyunJson,
	writeBucketFile as writeUpyunFile,
} from "./upyun";

export const GALLERY_INDEX_KEY = "gallery-index.json";
export const IMMUTABLE_CACHE_CONTROL = "public, max-age=31536000, immutable";
export const PUBLIC_INDEX_CACHE_CONTROL =
	"public, max-age=120, s-maxage=3600, stale-while-revalidate=604800";

type EdgeCacheStorage = CacheStorage & {
	readonly default?: Cache;
};

export function normalizeCdnHost(host: string): string {
	const normalized = host.trim().replace(/\/+$/, "");
	if (/^[a-z][a-z0-9+.-]*:\/\//i.test(normalized)) return normalized;
	return `https://${normalized}`;
}

export function normalizeObjectKey(keyOrPath: string): string {
	return keyOrPath.replace(/^\/+/, "");
}

export function hasR2Bucket(env: Env): env is Env & { MEDIA_BUCKET: R2Bucket } {
	return Boolean(env.MEDIA_BUCKET);
}

export function getMediaCdnHost(env: Env): string {
	if (env.MEDIA_CDN_HOST?.trim()) {
		return normalizeCdnHost(env.MEDIA_CDN_HOST);
	}
	if (env.UPYUN_CDN_HOST?.trim()) {
		return normalizeCdnHost(env.UPYUN_CDN_HOST);
	}
	return getUpyunConfig(env).cdnHost;
}

export function getDefaultEdgeCache(): Cache | undefined {
	const storage = (globalThis as { caches?: EdgeCacheStorage }).caches;
	return storage?.default;
}

export function buildCanonicalCacheKey(
	origin: string,
	pathname: string,
): Request {
	return new Request(`${origin}${pathname}`, { method: "GET" });
}

export function purgeEdgeCache(
	ctx: Pick<ExecutionContext, "waitUntil"> | undefined,
	origin: string,
	pathname: string,
): void {
	const cache = getDefaultEdgeCache();
	if (!cache) return;
	const work = cache
		.delete(buildCanonicalCacheKey(origin, pathname))
		.catch(() => {
			// 缓存淘汰失败不阻断写入响应，TTL 到期后会自动刷新
		});
	if (ctx) {
		ctx.waitUntil(work);
	}
}

export async function readMediaText(
	env: Env,
	keyOrPath: string,
): Promise<string | null> {
	const key = normalizeObjectKey(keyOrPath);
	if (hasR2Bucket(env)) {
		const obj = await env.MEDIA_BUCKET.get(key);
		if (!obj) return null;
		return await obj.text();
	}
	return await readUpyunFile(env, key);
}

export async function readMediaJson<T>(
	env: Env,
	keyOrPath: string,
): Promise<T | null> {
	if (hasR2Bucket(env)) {
		const key = normalizeObjectKey(keyOrPath);
		const obj = await env.MEDIA_BUCKET.get(key);
		if (!obj) return null;
		return (await obj.json()) as T;
	}
	return await readUpyunJson<T>(env, normalizeObjectKey(keyOrPath));
}

export async function writeMediaText(
	env: Env,
	keyOrPath: string,
	body: string,
	contentType: string,
	cacheControl?: string,
): Promise<void> {
	const key = normalizeObjectKey(keyOrPath);
	if (hasR2Bucket(env)) {
		await env.MEDIA_BUCKET.put(key, body, {
			httpMetadata: {
				contentType,
				...(cacheControl ? { cacheControl } : {}),
			},
		});
		return;
	}
	await writeUpyunFile(env, key, body, contentType);
}

export async function putMediaObject(
	env: Env,
	keyOrPath: string,
	body: ArrayBuffer | ArrayBufferView | ReadableStream,
	contentType: string,
	cacheControl: string = IMMUTABLE_CACHE_CONTROL,
): Promise<void> {
	if (!hasR2Bucket(env)) {
		throw new Error("MEDIA_BUCKET is not configured");
	}
	const key = normalizeObjectKey(keyOrPath);
	await env.MEDIA_BUCKET.put(key, body, {
		httpMetadata: {
			contentType,
			cacheControl,
		},
	});
}

export async function deleteMediaFile(
	env: Env,
	pathWithLeadingSlash: string,
): Promise<void> {
	if (hasR2Bucket(env)) {
		const key = normalizeObjectKey(pathWithLeadingSlash);
		await env.MEDIA_BUCKET.delete(key);
		return;
	}
	await deleteUpyunFile(env, pathWithLeadingSlash);
}

/**
 * 读-改-写 JSON 索引。
 * R2 路径使用 ETag 条件写（onlyIf），并发冲突时自动重试，无额外竞态窗口。
 */
export async function updateMediaJson<T extends { version?: number }>(
	env: Env,
	keyOrPath: string,
	mutate: (data: T) => void,
): Promise<T> {
	const key = normalizeObjectKey(keyOrPath);
	if (!hasR2Bucket(env)) {
		return await updateUpyunJson<T>(env, key, mutate);
	}

	for (let attempt = 0; attempt < 6; attempt++) {
		const existing = await env.MEDIA_BUCKET.get(key);
		const data = existing ? ((await existing.json()) as T) : ({} as T);
		const nextVersion = (data.version || 0) + 1;
		mutate(data);
		data.version = nextVersion;

		const written = await env.MEDIA_BUCKET.put(key, JSON.stringify(data), {
			httpMetadata: {
				contentType: "application/json; charset=utf-8",
				cacheControl: "no-store",
			},
			onlyIf: existing
				? { etagMatches: existing.etag }
				: { etagDoesNotMatch: "*" },
		});
		if (written !== null) {
			return data;
		}
	}
	throw new Error(`update ${key} conflict, please retry`);
}

export async function readMediaIndex(env: Env): Promise<GalleryIndex> {
	const data = await readMediaJson<GalleryIndex>(env, GALLERY_INDEX_KEY);
	if (
		!data ||
		!Array.isArray(data.albums) ||
		typeof data.version !== "number"
	) {
		return { version: 0, albums: [] };
	}
	return data;
}

export function updateMediaIndex(
	env: Env,
	mutate: (index: GalleryIndex) => void,
): Promise<GalleryIndex> {
	return updateMediaJson<GalleryIndex>(env, GALLERY_INDEX_KEY, (data) => {
		if (!Array.isArray(data.albums)) data.albums = [];
		if (typeof data.version !== "number") data.version = 0;
		mutate(data);
	});
}

export function generateMediaPath(
	prefix: string,
	ext: string,
): {
	path: string;
	stem: string;
} {
	const normalizedPrefix = prefix.replace(/\/+$/, "");
	const random = Math.random().toString(36).slice(2, 6);
	const stem = `${Date.now()}-${random}`;
	return {
		path: `${normalizedPrefix}/${stem}.${ext}`,
		stem,
	};
}

export function getImageContentType(ext: string): string {
	switch (ext.toLowerCase()) {
		case "jpg":
		case "jpeg":
			return "image/jpeg";
		case "png":
			return "image/png";
		case "webp":
			return "image/webp";
		case "gif":
			return "image/gif";
		default:
			return "application/octet-stream";
	}
}

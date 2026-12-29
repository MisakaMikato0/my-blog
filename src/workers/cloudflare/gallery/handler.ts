/**
 * 相册后台管理 API（/api/gallery/*）
 *
 * 公开：GET  /api/gallery/index
 * 管理：POST /api/gallery/verify
 *       POST /api/gallery/upload-token
 *       POST /api/gallery/complete
 *       POST /api/gallery/delete
 *       POST /api/gallery/album
 *       DELETE /api/gallery/album
 *       POST /api/gallery/album/cover
 *
 * 鉴权：Authorization: Bearer <GALLERY_ADMIN_TOKEN>（checkAdmin 抽象，
 * 将来接入 Cloudflare Access 时仅需修改 checkAdmin 一处）。
 */

import { MAX_UPLOAD_FILE_SIZE } from "../../../constants/upload";
import { runWithConcurrency } from "../../../utils/run-with-concurrency";
import {
	buildCanonicalCacheKey,
	deleteMediaFile,
	generateMediaPath,
	getDefaultEdgeCache,
	getImageContentType,
	getMediaCdnHost,
	hasR2Bucket,
	PUBLIC_INDEX_CACHE_CONTROL,
	purgeEdgeCache,
	putMediaObject,
	readMediaIndex,
	updateMediaIndex,
} from "./r2";
import type { GalleryIndexResponse } from "./types";
import { createUploadToken } from "./upyun";

const GALLERY_INDEX_PATH = "/api/gallery/index";
const MAX_THUMB_FILE_SIZE = 2 * 1024 * 1024;
const DELETE_CONCURRENCY = 5;

const ALBUM_ID_RE = /^[a-z0-9][a-z0-9-]{0,46}[a-z0-9]$/i;
const FILE_EXT_RE = /\.(jpe?g|png|webp|gif)$/i;

type GalleryEnv = Env;

function jsonResponse(
	payload: unknown,
	status: number,
	extraHeaders?: Record<string, string>,
): Response {
	return new Response(JSON.stringify(payload), {
		status,
		headers: {
			"Cache-Control": "no-store",
			"Content-Type": "application/json; charset=utf-8",
			"X-Content-Type-Options": "nosniff",
			...extraHeaders,
		},
	});
}

function errorResponse(
	code: string,
	status: number,
	message?: string,
): Response {
	return jsonResponse({ error: code, message: message || "" }, status);
}

/**
 * 管理鉴权。当前实现：Bearer Token 比对。
 * 升级路径：将来在 Cloudflare 控制台给 /gallery/admin/* 与 /api/gallery/* 挂
 * Access Application，Access 会在 Worker 之前拦截，此处可改为信任
 * Cf-Access-Authenticated-User-Email 头（或直接放行）。
 */
export function checkAdmin(request: Request, env: GalleryEnv): boolean {
	const token = env.GALLERY_ADMIN_TOKEN;
	if (!token) return false;
	const auth = request.headers.get("Authorization") || "";
	const match = auth.match(/^Bearer\s+(.+)$/i);
	if (!match) return false;
	const presented = match[1].trim();
	if (presented.length !== token.length) return false;
	let diff = 0;
	for (let i = 0; i < token.length; i++) {
		diff |= presented.charCodeAt(i) ^ token.charCodeAt(i);
	}
	return diff === 0;
}

async function readJsonBody(
	request: Request,
): Promise<Record<string, unknown>> {
	try {
		return (await request.json()) as Record<string, unknown>;
	} catch {
		throw new Error("invalid JSON body");
	}
}

function asString(value: unknown): string {
	return typeof value === "string" ? value.trim() : "";
}

function asStringArray(value: unknown): string[] {
	if (!Array.isArray(value)) return [];
	return value
		.filter((v): v is string => typeof v === "string")
		.map((v) => v.trim())
		.filter((v) => v.length > 0)
		.slice(0, 20);
}

function validateAlbumId(id: string): boolean {
	return (
		ALBUM_ID_RE.test(id) &&
		id.toLowerCase() !== "admin" &&
		id.toLowerCase() !== "_dynamic"
	);
}

function validatePhotoPath(albumId: string, path: string): boolean {
	return (
		typeof path === "string" &&
		path.startsWith(`/gallery/${albumId}/`) &&
		FILE_EXT_RE.test(path) &&
		!path.includes("..")
	);
}

function validateThumbPath(albumId: string, path: string): boolean {
	return (
		typeof path === "string" &&
		path.startsWith(`/gallery/.thumbs/${albumId}/`) &&
		/\.webp$/i.test(path) &&
		!path.includes("..")
	);
}

function getExtension(filename: string): string | null {
	const m = filename.toLowerCase().match(FILE_EXT_RE);
	if (!m) return null;
	// 统一规范化扩展名：jpeg -> jpg
	const ext = m[0].slice(1);
	return ext === "jpeg" ? "jpg" : ext;
}

async function handleGetIndex(
	request: Request,
	env: GalleryEnv,
	ctx?: Pick<ExecutionContext, "waitUntil">,
): Promise<Response> {
	const url = new URL(request.url);
	const bypassCache = url.searchParams.has("fresh");
	const cache = bypassCache ? undefined : getDefaultEdgeCache();
	const cacheKey = buildCanonicalCacheKey(url.origin, GALLERY_INDEX_PATH);

	if (cache) {
		const cached = await cache.match(cacheKey);
		if (cached) {
			const headers = new Headers(cached.headers);
			headers.set("X-Gallery-Cache", "HIT");
			return new Response(request.method === "HEAD" ? null : cached.body, {
				status: cached.status,
				headers,
			});
		}
	}

	const index = await readMediaIndex(env);
	const cdnBase = getMediaCdnHost(env);
	const payload: GalleryIndexResponse = { ...index, cdnBase };
	const response = jsonResponse(payload, 200, {
		"Cache-Control": bypassCache ? "no-store" : PUBLIC_INDEX_CACHE_CONTROL,
		"X-Gallery-Cache": bypassCache ? "BYPASS" : "MISS",
	});
	if (cache) {
		const write = cache.put(cacheKey, response.clone()).catch(() => {});
		if (ctx) {
			ctx.waitUntil(write);
		}
	}
	if (request.method === "HEAD") {
		return new Response(null, {
			status: response.status,
			headers: response.headers,
		});
	}
	return response;
}

async function handleVerify(): Promise<Response> {
	return jsonResponse({ ok: true }, 200);
}

async function handleUpload(
	request: Request,
	env: GalleryEnv,
): Promise<Response> {
	if (!hasR2Bucket(env)) {
		return errorResponse("r2_not_configured", 503);
	}
	let formData: FormData;
	try {
		formData = await request.formData();
	} catch {
		return errorResponse("invalid_form_data", 400);
	}
	const albumId = asString(formData.get("albumId"));
	if (!validateAlbumId(albumId)) {
		return errorResponse("invalid_album_id", 400);
	}
	const file = formData.get("file");
	if (!(file instanceof File)) {
		return errorResponse("missing_file", 400);
	}
	const ext = getExtension(file.name);
	if (!ext) {
		return errorResponse(
			"invalid_file_type",
			400,
			"Only jpg/png/webp/gif are allowed",
		);
	}
	if (file.size <= 0 || file.size > MAX_UPLOAD_FILE_SIZE) {
		return errorResponse("file_too_large", 413, "FILE_TOO_LARGE");
	}

	const { path, stem } = generateMediaPath(`/gallery/${albumId}`, ext);
	const cdnBase = getMediaCdnHost(env);
	const thumbEntry = formData.get("thumb");
	const thumbFile =
		thumbEntry instanceof File &&
		thumbEntry.size > 0 &&
		thumbEntry.size <= MAX_THUMB_FILE_SIZE &&
		thumbEntry.type === "image/webp"
			? thumbEntry
			: null;
	const thumbPath = thumbFile
		? `/gallery/.thumbs/${albumId}/${stem}.webp`
		: undefined;

	const tasks: Promise<void>[] = [
		file
			.arrayBuffer()
			.then((buf) => putMediaObject(env, path, buf, getImageContentType(ext))),
	];
	if (thumbFile && thumbPath) {
		tasks.push(
			thumbFile
				.arrayBuffer()
				.then((buf) => putMediaObject(env, thumbPath, buf, "image/webp")),
		);
	}
	await Promise.all(tasks);

	return jsonResponse(
		{
			ok: true,
			path,
			thumb: thumbPath,
			size: file.size,
			cdnUrl: `${cdnBase}${path}`,
			thumbUrl: thumbPath ? `${cdnBase}${thumbPath}` : undefined,
		},
		200,
	);
}

async function handleUploadToken(
	request: Request,
	env: GalleryEnv,
): Promise<Response> {
	const body = await readJsonBody(request);
	const albumId = asString(body.albumId);
	const filename = asString(body.filename);
	if (!validateAlbumId(albumId)) {
		return errorResponse("invalid_album_id", 400);
	}
	const ext = getExtension(filename);
	if (!ext) {
		return errorResponse(
			"invalid_file_type",
			400,
			"Only jpg/png/webp/gif are allowed",
		);
	}
	const token = createUploadToken(env, albumId, ext);
	return jsonResponse(token, 200);
}

async function handleComplete(
	request: Request,
	env: GalleryEnv,
	ctx?: Pick<ExecutionContext, "waitUntil">,
): Promise<Response> {
	const body = await readJsonBody(request);
	const albumId = asString(body.albumId);
	const path = asString(body.path);
	const thumbRaw = asString(body.thumb);
	const thumb = thumbRaw ? thumbRaw : undefined;
	if (
		!validateAlbumId(albumId) ||
		!validatePhotoPath(albumId, path) ||
		(thumb && !validateThumbPath(albumId, thumb))
	) {
		return errorResponse("invalid_path", 400);
	}
	const size =
		typeof body.size === "number" && Number.isFinite(body.size)
			? body.size
			: undefined;
	await updateMediaIndex(env, (index) => {
		let album = index.albums.find((a) => a.id === albumId);
		if (!album) {
			// 静态相册首次上传时自动建档
			album = {
				id: albumId,
				name: albumId,
				dynamic: false,
				photos: [],
				createdAt: new Date().toISOString(),
			};
			index.albums.push(album);
		}
		if (!album.photos.some((p) => p.path === path)) {
			album.photos.push({
				path,
				...(thumb ? { thumb } : {}),
				size,
				uploadedAt: new Date().toISOString(),
			});
		}
	});
	purgeEdgeCache(ctx, new URL(request.url).origin, GALLERY_INDEX_PATH);
	return jsonResponse({ ok: true }, 200);
}

async function handleDelete(
	request: Request,
	env: GalleryEnv,
	ctx?: Pick<ExecutionContext, "waitUntil">,
): Promise<Response> {
	const body = await readJsonBody(request);
	const albumId = asString(body.albumId);
	const path = asString(body.path);
	if (!validateAlbumId(albumId) || !validatePhotoPath(albumId, path)) {
		return errorResponse("invalid_path", 400);
	}
	const current = await readMediaIndex(env);
	const existingThumb = current.albums
		.find((a) => a.id === albumId)
		?.photos.find((p) => p.path === path)?.thumb;
	await deleteMediaFile(env, path);
	if (existingThumb) {
		await deleteMediaFile(env, existingThumb).catch(() => {});
	}
	await updateMediaIndex(env, (index) => {
		const album = index.albums.find((a) => a.id === albumId);
		if (!album) return;
		album.photos = album.photos.filter((p) => p.path !== path);
		if (album.cover === path) {
			album.cover = album.photos[0]?.path;
		}
	});
	purgeEdgeCache(ctx, new URL(request.url).origin, GALLERY_INDEX_PATH);
	return jsonResponse({ ok: true }, 200);
}

async function handleCreateAlbum(
	request: Request,
	env: GalleryEnv,
	ctx?: Pick<ExecutionContext, "waitUntil">,
): Promise<Response> {
	const body = await readJsonBody(request);
	const id = asString(body.id).toLowerCase();
	const name = asString(body.name);
	if (!validateAlbumId(id)) {
		return errorResponse("invalid_album_id", 400);
	}
	if (!name || name.length > 60) {
		return errorResponse("invalid_album_name", 400);
	}
	const description = asString(body.description).slice(0, 300) || undefined;
	const date = asString(body.date).slice(0, 20) || undefined;
	const location = asString(body.location).slice(0, 60) || undefined;
	const tags = asStringArray(body.tags);
	const created = new Date().toISOString();

	const result = await updateMediaIndex(env, (index) => {
		if (index.albums.some((a) => a.id === id)) {
			throw new Error("album_exists");
		}
		index.albums.push({
			id,
			name,
			description,
			date,
			location,
			tags: tags.length > 0 ? tags : undefined,
			dynamic: true,
			createdAt: created,
			photos: [],
		});
	});
	purgeEdgeCache(ctx, new URL(request.url).origin, GALLERY_INDEX_PATH);
	const album = result.albums.find((a) => a.id === id);
	return jsonResponse({ ok: true, album }, 200);
}

async function handleRenameAlbum(
	request: Request,
	env: GalleryEnv,
	ctx?: Pick<ExecutionContext, "waitUntil">,
): Promise<Response> {
	const body = await readJsonBody(request);
	const id = asString(body.id).toLowerCase();
	const name = asString(body.name);
	if (!validateAlbumId(id)) {
		return errorResponse("invalid_album_id", 400);
	}
	if (!name || name.length > 60) {
		return errorResponse("invalid_album_name", 400);
	}
	const description = asString(body.description).slice(0, 300) || undefined;
	const date = asString(body.date).slice(0, 20) || undefined;
	const location = asString(body.location).slice(0, 60) || undefined;
	const tags = asStringArray(body.tags);

	await updateMediaIndex(env, (index) => {
		const album = index.albums.find((a) => a.id === id);
		if (!album) {
			throw new Error("album_not_found");
		}
		// 静态相册元数据由 galleryConfig.ts 管理，只允许改动态相册
		if (!album.dynamic) {
			throw new Error("album_not_editable");
		}
		album.name = name;
		album.description = description;
		album.date = date;
		album.location = location;
		album.tags = tags.length > 0 ? tags : undefined;
	});
	purgeEdgeCache(ctx, new URL(request.url).origin, GALLERY_INDEX_PATH);
	return jsonResponse({ ok: true }, 200);
}

async function handleDeleteAlbum(
	request: Request,
	env: GalleryEnv,
	ctx?: Pick<ExecutionContext, "waitUntil">,
): Promise<Response> {
	const url = new URL(request.url);
	const id = asString(url.searchParams.get("id")).toLowerCase();
	if (!validateAlbumId(id)) {
		return errorResponse("invalid_album_id", 400);
	}
	const index = await readMediaIndex(env);
	const album = index.albums.find((a) => a.id === id);
	if (!album?.dynamic) {
		return errorResponse("album_not_found", 404);
	}
	// 尽力删除文件（并发执行，忽略单文件失败，避免留下无法删除的相册）
	const targets = album.photos.flatMap((photo) =>
		photo.thumb ? [photo.path, photo.thumb] : [photo.path],
	);
	const failures: string[] = [];
	await runWithConcurrency(targets, DELETE_CONCURRENCY, async (targetPath) => {
		try {
			await deleteMediaFile(env, targetPath);
		} catch {
			failures.push(targetPath);
		}
	});
	await updateMediaIndex(env, (cur) => {
		cur.albums = cur.albums.filter((a) => a.id !== id);
	});
	purgeEdgeCache(ctx, url.origin, GALLERY_INDEX_PATH);
	return jsonResponse({ ok: true, failedDeletes: failures }, 200);
}

async function handleSetCover(
	request: Request,
	env: GalleryEnv,
	ctx?: Pick<ExecutionContext, "waitUntil">,
): Promise<Response> {
	const body = await readJsonBody(request);
	const albumId = asString(body.albumId);
	const path = asString(body.path);
	if (!validateAlbumId(albumId) || !validatePhotoPath(albumId, path)) {
		return errorResponse("invalid_path", 400);
	}
	await updateMediaIndex(env, (index) => {
		const album = index.albums.find((a) => a.id === albumId);
		if (!album) {
			throw new Error("album_not_found");
		}
		if (!album.photos.some((p) => p.path === path)) {
			throw new Error("photo_not_found");
		}
		album.cover = path;
	});
	purgeEdgeCache(ctx, new URL(request.url).origin, GALLERY_INDEX_PATH);
	return jsonResponse({ ok: true }, 200);
}

export async function handleGallery(
	request: Request,
	env: GalleryEnv,
	ctx?: Pick<ExecutionContext, "waitUntil">,
): Promise<Response> {
	const url = new URL(request.url);
	const path = url.pathname;
	const method = request.method;

	try {
		if (
			(method === "GET" || method === "HEAD") &&
			path === GALLERY_INDEX_PATH
		) {
			return await handleGetIndex(request, env, ctx);
		}

		// 以下均为管理接口
		if (!checkAdmin(request, env)) {
			return errorResponse("unauthorized", 401);
		}

		if (method === "POST" && path === "/api/gallery/verify") {
			return handleVerify();
		}
		if (method === "POST" && path === "/api/gallery/upload") {
			return await handleUpload(request, env);
		}
		if (method === "POST" && path === "/api/gallery/upload-token") {
			return await handleUploadToken(request, env);
		}
		if (method === "POST" && path === "/api/gallery/complete") {
			return await handleComplete(request, env, ctx);
		}
		if (method === "POST" && path === "/api/gallery/delete") {
			return await handleDelete(request, env, ctx);
		}
		if (method === "POST" && path === "/api/gallery/album") {
			return await handleCreateAlbum(request, env, ctx);
		}
		if (method === "POST" && path === "/api/gallery/album/rename") {
			return await handleRenameAlbum(request, env, ctx);
		}
		if (method === "DELETE" && path === "/api/gallery/album") {
			return await handleDeleteAlbum(request, env, ctx);
		}
		if (method === "POST" && path === "/api/gallery/album/cover") {
			return await handleSetCover(request, env, ctx);
		}

		return errorResponse("not_found", 404);
	} catch (err) {
		const message = err instanceof Error ? err.message : String(err);
		if (message === "invalid JSON body") {
			return errorResponse("invalid_json", 400);
		}
		if (message === "album_exists") {
			return errorResponse("album_exists", 409);
		}
		if (message === "album_not_found") {
			return errorResponse("album_not_found", 404);
		}
		if (message === "album_not_editable") {
			return errorResponse("album_not_editable", 400);
		}
		if (message === "photo_not_found") {
			return errorResponse("photo_not_found", 404);
		}
		if (
			message.startsWith("UPYUN_* environment variables") ||
			message.includes("MEDIA_BUCKET is not configured")
		) {
			return errorResponse("not_configured", 503);
		}
		console.error("gallery handler error:", message);
		return errorResponse("internal_error", 500, message);
	}
}

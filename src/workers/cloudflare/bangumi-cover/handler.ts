import {
	BANGUMI_COVER_PROXY_PREFIX,
	BANGUMI_IMAGE_ORIGIN,
	extractBangumiCoverPath,
} from "../../../utils/bangumi-image";

const CACHE_TTL_SECONDS = 2592000; // 30 天
const CACHE_CONTROL_SUCCESS = `public, max-age=${CACHE_TTL_SECONDS}, s-maxage=${CACHE_TTL_SECONDS}, immutable`;
const CACHE_CONTROL_NOT_FOUND = "public, max-age=300, s-maxage=300";
const REQUEST_TIMEOUT_MS = 10000;

type EdgeCacheStorage = CacheStorage & {
	readonly default?: Cache;
};

function jsonErrorResponse(code: string, status: number): Response {
	return new Response(JSON.stringify({ error: code }), {
		status,
		headers: {
			"Cache-Control": "no-store",
			"Content-Type": "application/json; charset=utf-8",
			"X-Content-Type-Options": "nosniff",
		},
	});
}

function getDefaultEdgeCache(): Cache | undefined {
	const storage = (globalThis as { caches?: EdgeCacheStorage }).caches;
	return storage?.default;
}

function createCanonicalCacheKey(origin: string, imagePath: string): Request {
	return new Request(`${origin}${BANGUMI_COVER_PROXY_PREFIX}${imagePath}`, {
		method: "GET",
	});
}

export async function handleBangumiCover(
	request: Request,
	ctx?: Pick<ExecutionContext, "waitUntil">,
): Promise<Response> {
	if (request.method !== "GET" && request.method !== "HEAD") {
		return jsonErrorResponse("method_not_allowed", 405);
	}

	const url = new URL(request.url);
	const imagePath = extractBangumiCoverPath(url.pathname);
	if (!imagePath) {
		return jsonErrorResponse("invalid_cover_path", 400);
	}

	const cache = getDefaultEdgeCache();
	const cacheKey = createCanonicalCacheKey(url.origin, imagePath);
	if (cache) {
		const cached = await cache.match(cacheKey);
		if (cached) {
			if (request.method === "HEAD") {
				return new Response(null, {
					status: cached.status,
					headers: cached.headers,
				});
			}
			return cached;
		}
	}

	const controller = new AbortController();
	const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

	try {
		const upstream = await fetch(`${BANGUMI_IMAGE_ORIGIN}${imagePath}`, {
			method: "GET",
			headers: {
				Accept:
					request.headers.get("Accept") ||
					"image/avif,image/webp,image/apng,image/*,*/*;q=0.8",
				Referer: "https://bgm.tv/",
				"User-Agent": "YuuOuRou-Blog-Cover-Proxy/1.0",
			},
			signal: controller.signal,
			cf: {
				cacheEverything: true,
				cacheTtl: CACHE_TTL_SECONDS,
			},
		} as RequestInit);

		if (upstream.status === 404) {
			return new Response("Not Found", {
				status: 404,
				headers: {
					"Cache-Control": CACHE_CONTROL_NOT_FOUND,
					"Content-Type": "text/plain; charset=utf-8",
					"X-Content-Type-Options": "nosniff",
				},
			});
		}

		if (!upstream.ok) {
			return jsonErrorResponse("bangumi_cover_upstream_error", 502);
		}

		const contentType = upstream.headers.get("content-type")?.trim() ?? "";
		if (!contentType.toLowerCase().startsWith("image/")) {
			return jsonErrorResponse("bangumi_cover_invalid_content_type", 502);
		}

		const headers = new Headers({
			"Access-Control-Allow-Origin": "*",
			"Cache-Control": CACHE_CONTROL_SUCCESS,
			"Content-Type": contentType,
			"Cross-Origin-Resource-Policy": "cross-origin",
			"X-Content-Type-Options": "nosniff",
		});

		for (const headerName of ["ETag", "Last-Modified", "Content-Length"]) {
			const value = upstream.headers.get(headerName);
			if (value) {
				headers.set(headerName, value);
			}
		}

		const response = new Response(upstream.body, {
			status: 200,
			headers,
		});

		if (cache) {
			const putTask = cache
				.put(cacheKey, response.clone())
				.catch((error: unknown) => {
					console.warn(
						JSON.stringify({
							event: "bangumi_cover_cache_error",
							error: error instanceof Error ? error.message : "unknown",
						}),
					);
				});
			if (ctx?.waitUntil) {
				ctx.waitUntil(putTask);
			} else {
				await putTask;
			}
		}

		if (request.method === "HEAD") {
			return new Response(null, {
				status: 200,
				headers: response.headers,
			});
		}

		return response;
	} catch (error) {
		console.warn(
			JSON.stringify({
				event: "bangumi_cover_request_error",
				error: error instanceof Error ? error.name : "unknown",
			}),
		);
		return jsonErrorResponse("bangumi_cover_unavailable", 502);
	} finally {
		clearTimeout(timeoutId);
	}
}

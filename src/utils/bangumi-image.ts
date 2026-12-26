/**
 * Bangumi（lain.bgm.tv）封面代理路径白名单与 URL 改写。
 *
 * 保持零依赖纯函数，供服务端渲染、客户端刷新、Cloudflare Worker 与本地 Vite 开发中间件共用。
 */

export const BANGUMI_COVER_PROXY_PREFIX = "/api/bangumi-cover";
export const BANGUMI_IMAGE_HOST = "lain.bgm.tv";
export const BANGUMI_IMAGE_ORIGIN = `https://${BANGUMI_IMAGE_HOST}`;

/**
 * 仅放行 Bangumi 官方静态图路径：
 * - `/pic/...`（条目封面、角色图等）
 * - `/r/<尺寸>/pic/...`（官方动态缩略图）
 * - `/img/...`（如官方无图占位 `/img/no_icon_subject.png`）
 * 并限制为常见位图扩展名，杜绝 SVG / HTML 脚本注入与任意路径探测。
 */
const ALLOWED_BANGUMI_IMAGE_PATH =
	/^\/(?:(?:r\/[0-9]+(?:x[0-9]+)?\/)?pic|img)\/[A-Za-z0-9/_%+.-]+\.(?:jpe?g|png|webp|gif|avif)$/i;

/**
 * 校验并规范化 `lain.bgm.tv` 上的图片路径（以 `/` 开头，不含查询串）。
 * 不符合白名单或包含目录穿越时返回 `null`。
 */
export function normalizeBangumiImagePath(pathname: string): string | null {
	if (
		!pathname.startsWith("/") ||
		pathname.includes("..") ||
		pathname.includes("//") ||
		pathname.includes("\\") ||
		pathname.includes("?") ||
		pathname.includes("#")
	) {
		return null;
	}

	let decoded: string;
	try {
		decoded = decodeURIComponent(pathname);
	} catch {
		return null;
	}

	if (
		decoded.includes("..") ||
		decoded.includes("//") ||
		decoded.includes("\\") ||
		decoded.includes("\0")
	) {
		return null;
	}

	if (!ALLOWED_BANGUMI_IMAGE_PATH.test(pathname)) {
		return null;
	}

	try {
		const resolved = new URL(pathname, BANGUMI_IMAGE_ORIGIN);
		if (
			resolved.origin !== BANGUMI_IMAGE_ORIGIN ||
			resolved.pathname !== pathname
		) {
			return null;
		}
		return resolved.pathname;
	} catch {
		return null;
	}
}

/**
 * 从站内代理请求路径（如 `/api/bangumi-cover/pic/cover/m/...`）提取上游合法路径。
 */
export function extractBangumiCoverPath(
	requestPathname: string,
): string | null {
	const prefixWithSlash = `${BANGUMI_COVER_PROXY_PREFIX}/`;
	if (!requestPathname.startsWith(prefixWithSlash)) {
		return null;
	}
	const subpath = requestPathname.slice(BANGUMI_COVER_PROXY_PREFIX.length);
	return normalizeBangumiImagePath(subpath);
}

/**
 * 将 `http(s)://lain.bgm.tv/...` 图片地址改写为站内同源反代路径 `/api/bangumi-cover/...`。
 * 非 `lain.bgm.tv` 地址、已代理路径或不符合白名单的 URL 原样返回。
 */
export function toBangumiCoverProxyUrl(rawUrl: string): string {
	if (!rawUrl) {
		return rawUrl;
	}
	if (rawUrl.startsWith(`${BANGUMI_COVER_PROXY_PREFIX}/`)) {
		return extractBangumiCoverPath(rawUrl) ? rawUrl : rawUrl;
	}
	if (!rawUrl.startsWith("http://") && !rawUrl.startsWith("https://")) {
		return rawUrl;
	}

	try {
		const parsed = new URL(rawUrl);
		if (parsed.hostname.toLowerCase() !== BANGUMI_IMAGE_HOST) {
			return rawUrl;
		}
		const validPath = normalizeBangumiImagePath(parsed.pathname);
		if (!validPath) {
			return rawUrl;
		}
		return `${BANGUMI_COVER_PROXY_PREFIX}${validPath}`;
	} catch {
		return rawUrl;
	}
}

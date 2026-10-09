/**
 * api.bgm.tv 抓取的共享实现。
 *
 * 构建期（`@/utils/bangumi`）与浏览器运行期（刷新按钮）共用这一份分页 + 重试逻辑，
 * 不再各抄一遍。
 *
 * 本模块不读 `siteConfig`、不读 `import.meta.env` —— 令牌与用户名都由调用方传入。
 * 原因是 `BANGUMI_TOKEN` 没有 `PUBLIC_` 前缀，客户端 bundle 里取不到；服务端从
 * `import.meta.env` 拿，客户端则拿不到（刷新按钮只请求公开收藏，见其组件注释）。
 */

import type {
	UserSubjectCollection,
	UserSubjectCollectionResponse,
} from "@/types/bangumi";

export const BANGUMI_API_BASE = "https://api.bgm.tv";
export const BANGUMI_PAGE_LIMIT = 50;
export const BANGUMI_REQUEST_DELAY = 50;
export const BANGUMI_MAX_TOTAL = 1000;
export const BANGUMI_REQUEST_TIMEOUT_MS = 15000;
export const BANGUMI_MAX_RETRIES = 3;

/** 占位用户名：`siteConfig` 里没改过时不发请求 */
export const BANGUMI_PLACEHOLDER_USER_ID = "you-user-id";

export interface FetchBangumiCollectionsOptions {
	/** bgm 用户名 */
	readonly userId: string;
	/** 条目类型：1=书籍 2=动画 3=音乐 4=游戏 6=三次元 */
	readonly subjectType: number;
	/** 可选访问令牌，携带后可读私有收藏并获得更高配额 */
	readonly token?: string;
	/** 只抓第一页（开发模式加速） */
	readonly singlePage?: boolean;
	/** 抓取上限，默认 `BANGUMI_MAX_TOTAL` */
	readonly maxTotal?: number;
	/** 外部取消信号，与内部超时叠加 */
	readonly signal?: AbortSignal;
}

function buildHeaders(token?: string): Record<string, string> {
	const headers: Record<string, string> = {
		"User-Agent": "YuuOuRou Blog",
		Accept: "application/json",
	};
	if (token) {
		headers.Authorization = `Bearer ${token}`;
	}
	return headers;
}

/**
 * 带超时与指数退避的单次请求。
 *
 * 网络错误与超时走同一个重试路径；用尽重试后返回 `null`，由调用方决定降级行为
 * （构建期当作空列表，刷新按钮当作失败态）。
 */
export async function fetchBangumiWithRetry(
	url: string,
	options: { readonly token?: string; readonly signal?: AbortSignal } = {},
	attempt = 0,
): Promise<Response | null> {
	const controller = new AbortController();
	const timer = setTimeout(
		() => controller.abort(),
		BANGUMI_REQUEST_TIMEOUT_MS,
	);

	// 外部取消要能立刻打断这次请求，而不只是等下一次循环
	const onExternalAbort = (): void => controller.abort();
	options.signal?.addEventListener("abort", onExternalAbort, { once: true });

	try {
		const response = await fetch(url, {
			headers: buildHeaders(options.token),
			signal: controller.signal,
		});
		clearTimeout(timer);

		if (response.ok) {
			return response;
		}
		if (attempt < BANGUMI_MAX_RETRIES) {
			await new Promise((resolve) => setTimeout(resolve, 1000 * (attempt + 1)));
			return fetchBangumiWithRetry(url, options, attempt + 1);
		}
		return null;
	} catch (_error) {
		clearTimeout(timer);
		if (options.signal?.aborted) {
			return null;
		}
		if (attempt < BANGUMI_MAX_RETRIES) {
			await new Promise((resolve) => setTimeout(resolve, 1000 * (attempt + 1)));
			return fetchBangumiWithRetry(url, options, attempt + 1);
		}
		return null;
	} finally {
		options.signal?.removeEventListener("abort", onExternalAbort);
	}
}

/**
 * 分页抓取指定类型的收藏条目。
 *
 * 数据量小（几十条）时仅需 1~2 个请求。任何一页失败都保留已抓到的部分，
 * 不整体丢弃 —— 半份数据比空白页有用。
 */
export async function fetchBangumiCollectionsFromApi(
	options: FetchBangumiCollectionsOptions,
): Promise<UserSubjectCollection[]> {
	const { userId, subjectType, singlePage = false } = options;
	const maxTotal = options.maxTotal ?? BANGUMI_MAX_TOTAL;
	const signal = options.signal;

	if (!userId || userId === BANGUMI_PLACEHOLDER_USER_ID || !userId.trim()) {
		return [];
	}

	let offset = 0;
	let allData: UserSubjectCollection[] = [];
	let hasMore = true;

	while (hasMore) {
		if (signal?.aborted) {
			break;
		}
		if (maxTotal > 0 && allData.length >= maxTotal) {
			break;
		}
		if (singlePage && allData.length >= BANGUMI_PAGE_LIMIT) {
			break;
		}

		const url = `${BANGUMI_API_BASE}/v0/users/${encodeURIComponent(userId)}/collections?subject_type=${subjectType}&limit=${BANGUMI_PAGE_LIMIT}&offset=${offset}`;

		const response = await fetchBangumiWithRetry(url, {
			token: options.token,
			signal,
		});
		if (!response) {
			break;
		}

		const data = (await response.json()) as UserSubjectCollectionResponse;
		const batch = data.data || [];
		allData = allData.concat(batch);
		offset += BANGUMI_PAGE_LIMIT;

		if (batch.length < BANGUMI_PAGE_LIMIT) {
			hasMore = false;
		}

		if (hasMore && !singlePage) {
			await new Promise((resolve) =>
				setTimeout(resolve, BANGUMI_REQUEST_DELAY),
			);
		}
	}

	return allData;
}

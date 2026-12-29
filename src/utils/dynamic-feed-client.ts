export interface DynamicFeedImage {
	alt: string;
	src: string;
}

export interface DynamicFeedItem {
	id: string;
	published: number;
	html: string;
	images: DynamicFeedImage[];
	pinned: boolean;
	location: string;
}

const CACHE_KEY = "hakugyokurou:dynamic-feed:v1";
const CACHE_FRESH_MS = 60_000;
const REQUEST_TIMEOUT_MS = 8_000;

interface CachedEntry {
	savedAt: number;
	data: DynamicFeedItem[];
}

let inFlight: Promise<DynamicFeedItem[]> | null = null;

function readCachedEntry(): CachedEntry | null {
	try {
		const raw = sessionStorage.getItem(CACHE_KEY);
		if (!raw) return null;
		const parsed = JSON.parse(raw) as CachedEntry;
		if (
			!parsed ||
			typeof parsed.savedAt !== "number" ||
			!Array.isArray(parsed.data)
		) {
			return null;
		}
		return parsed;
	} catch {
		return null;
	}
}

function writeCachedEntry(data: DynamicFeedItem[]): void {
	try {
		const entry: CachedEntry = { savedAt: Date.now(), data };
		sessionStorage.setItem(CACHE_KEY, JSON.stringify(entry));
	} catch {
		// 忽略隐私模式或配额限制
	}
}

export function clearDynamicFeedCache(): void {
	try {
		sessionStorage.removeItem(CACHE_KEY);
	} catch {
		// 忽略
	}
}

async function fetchOnce(apiUrl: string): Promise<DynamicFeedItem[]> {
	const controller = new AbortController();
	const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
	try {
		const res = await fetch(apiUrl, { signal: controller.signal });
		if (!res.ok) throw new Error(`HTTP ${res.status}`);
		const data = (await res.json()) as DynamicFeedItem[];
		if (!Array.isArray(data)) throw new Error("Invalid dynamic feed response");
		writeCachedEntry(data);
		return data;
	} finally {
		clearTimeout(timer);
	}
}

export function fetchDynamicFeed(apiUrl: string): Promise<DynamicFeedItem[]> {
	if (inFlight) return inFlight;
	inFlight = fetchOnce(apiUrl)
		.catch(async () => await fetchOnce(apiUrl))
		.finally(() => {
			inFlight = null;
		});
	return inFlight;
}

/**
 * 读取动态列表（SWR）：
 * - 命中 sessionStorage 缓存时立即通过 onData 回填；
 * - 超过新鲜窗口或强制刷新时，发起带超时去重请求并回调最新数据。
 */
export async function loadDynamicFeed(
	apiUrl: string,
	onData?: (data: DynamicFeedItem[], fromCache: boolean) => void,
	opts?: { force?: boolean },
): Promise<DynamicFeedItem[]> {
	const force = opts?.force === true;
	const cached = force ? null : readCachedEntry();
	if (cached) {
		onData?.(cached.data, true);
		if (Date.now() - cached.savedAt < CACHE_FRESH_MS) {
			return cached.data;
		}
		try {
			const fresh = await fetchDynamicFeed(apiUrl);
			onData?.(fresh, false);
			return fresh;
		} catch {
			return cached.data;
		}
	}
	const fresh = await fetchDynamicFeed(apiUrl);
	onData?.(fresh, false);
	return fresh;
}

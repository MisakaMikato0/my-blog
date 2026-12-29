import type { GalleryIndexDto } from "@/components/pages/gallery/types";

const CACHE_KEY = "hakugyokurou:gallery-index:v1";
const CACHE_FRESH_MS = 60_000;
const REQUEST_TIMEOUT_MS = 8_000;

interface CachedEntry {
	savedAt: number;
	data: GalleryIndexDto;
}

let inFlight: Promise<GalleryIndexDto> | null = null;

function readCachedEntry(): CachedEntry | null {
	try {
		const raw = sessionStorage.getItem(CACHE_KEY);
		if (!raw) return null;
		const parsed = JSON.parse(raw) as CachedEntry;
		if (
			!parsed ||
			typeof parsed.savedAt !== "number" ||
			!Array.isArray(parsed.data?.albums)
		) {
			return null;
		}
		return parsed;
	} catch {
		return null;
	}
}

function writeCachedEntry(data: GalleryIndexDto): void {
	try {
		const entry: CachedEntry = { savedAt: Date.now(), data };
		sessionStorage.setItem(CACHE_KEY, JSON.stringify(entry));
	} catch {
		// 忽略隐私模式或存储配额错误
	}
}

export function clearGalleryIndexCache(): void {
	try {
		sessionStorage.removeItem(CACHE_KEY);
	} catch {
		// 忽略
	}
}

async function fetchIndexOnce(): Promise<GalleryIndexDto> {
	const controller = new AbortController();
	const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
	try {
		const res = await fetch("/api/gallery/index", {
			signal: controller.signal,
		});
		if (!res.ok) {
			throw new Error(`HTTP ${res.status}`);
		}
		const data = (await res.json()) as GalleryIndexDto;
		if (!data || !Array.isArray(data.albums)) {
			throw new Error("Invalid gallery index response");
		}
		writeCachedEntry(data);
		return data;
	} finally {
		clearTimeout(timer);
	}
}

export function fetchGalleryIndex(): Promise<GalleryIndexDto> {
	if (inFlight) return inFlight;
	inFlight = fetchIndexOnce()
		.catch(async () => {
			// 短暂抖动时自动重试一次
			return await fetchIndexOnce();
		})
		.finally(() => {
			inFlight = null;
		});
	return inFlight;
}

/**
 * 读取相册索引（SWR）：
 * - 命中 sessionStorage 缓存时立即通过 onData 回填首屏；
 * - 若缓存已过期或无缓存，则发起带超时的去重请求并回调最新数据。
 */
export async function loadGalleryIndex(
	onData?: (data: GalleryIndexDto, fromCache: boolean) => void,
): Promise<GalleryIndexDto> {
	const cached = readCachedEntry();
	if (cached) {
		onData?.(cached.data, true);
		if (Date.now() - cached.savedAt < CACHE_FRESH_MS) {
			return cached.data;
		}
		try {
			const fresh = await fetchGalleryIndex();
			onData?.(fresh, false);
			return fresh;
		} catch {
			return cached.data;
		}
	}
	const fresh = await fetchGalleryIndex();
	onData?.(fresh, false);
	return fresh;
}

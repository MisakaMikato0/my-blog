import type { GalleryIndexDto } from "@/components/pages/gallery/types";

export interface DynamicSnapshotImage {
	alt: string;
	src: string;
}

export interface DynamicSnapshotItem {
	id: string;
	published: number;
	html: string;
	images: DynamicSnapshotImage[];
	pinned: boolean;
	location: string;
}

const SNAPSHOT_TIMEOUT_MS = 5_000;
const PAGES_DIRECT_ORIGIN = "https://my-blog-ama.pages.dev";
const R2_INDEX_FALLBACK_URL =
	"https://r2-media.hakugyokurou.fun/gallery-index.json";
const DEFAULT_MEDIA_CDN = "https://media.hakugyokurou.fun";

async function fetchJsonWithTimeout<T>(url: string): Promise<T | null> {
	const controller = new AbortController();
	const timer = setTimeout(() => controller.abort(), SNAPSHOT_TIMEOUT_MS);
	try {
		const res = await fetch(url, {
			signal: controller.signal,
			headers: { Accept: "application/json" },
		});
		if (!res.ok) return null;
		return (await res.json()) as T;
	} catch {
		return null;
	} finally {
		clearTimeout(timer);
	}
}

/**
 * 构建期拉取相册索引快照用于首屏直出（失败时静默降级为客户端拉取）。
 * 优先走直连 Cloudflare Pages 接口，回退 R2 公共源站并规范化 cdnBase。
 */
export async function fetchBuildGalleryIndex(): Promise<GalleryIndexDto | null> {
	const live = await fetchJsonWithTimeout<GalleryIndexDto>(
		`${PAGES_DIRECT_ORIGIN}/api/gallery/index`,
	);
	if (live && Array.isArray(live.albums)) {
		return live;
	}
	const fallback = await fetchJsonWithTimeout<GalleryIndexDto>(
		R2_INDEX_FALLBACK_URL,
	);
	if (fallback && Array.isArray(fallback.albums)) {
		return { ...fallback, cdnBase: DEFAULT_MEDIA_CDN };
	}
	return null;
}

/**
 * 构建期拉取动态快照用于首屏直出（失败时静默降级为客户端拉取）。
 */
export async function fetchBuildDynamicFeed(): Promise<
	DynamicSnapshotItem[] | null
> {
	const data = await fetchJsonWithTimeout<DynamicSnapshotItem[]>(
		`${PAGES_DIRECT_ORIGIN}/api/dynamic.json`,
	);
	return Array.isArray(data) ? data : null;
}

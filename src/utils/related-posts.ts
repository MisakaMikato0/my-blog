/**
 * 相关文章卡片数据层。
 *
 * 评分逻辑与旧 RelatedPosts.astro 一致：同 tag +2、同 category +1、排除自身，
 * 同分按发布时间倒序，取前 limit 篇后解析封面路径。
 * 面板（ArticleTocPanel）与底部（RelatedPosts）两个消费者共用，避免重复计算。
 * 适配本地 CoverImage.astro 的 `{ src, basePath }` 接口（本地无 cover-image.ts / lqip）。
 */

import type { CollectionEntry } from "astro:content";
import { getSortedPosts } from "@/utils/content-utils";
import { formatDateToYYYYMMDD } from "@/utils/date-utils";
import { processCoverImageSync } from "@/utils/image-utils";
import { getFileDirFromPath, getPostUrlBySlug } from "@/utils/url-utils";

export interface RelatedPostCover {
	src: string;
	basePath: string;
}

export interface RelatedPostCard {
	id: string;
	title: string;
	category: string | undefined;
	/** YYYY-MM-DD */
	dateText: string;
	url: string;
	cover: RelatedPostCover | null;
}

interface GetRelatedOptions {
	currentId: string;
	tags?: string[];
	category?: string;
	limit?: number;
	posts?: CollectionEntry<"posts">[];
}

export async function getRelatedPostCards(
	opts: GetRelatedOptions,
): Promise<RelatedPostCard[]> {
	const {
		currentId,
		tags = [],
		category,
		limit = 3,
		posts = await getSortedPosts(),
	} = opts;

	const tagged = tags.map((t) => t.trim());
	const scored = posts
		.filter((p) => p.id !== currentId)
		.map((p) => {
			let score = 0;
			const common = (p.data.tags ?? []).filter((t) =>
				tagged.includes(t.trim()),
			);
			score += common.length * 2;
			if (category && p.data.category === category) score += 1;
			return { p, score };
		})
		.filter((x) => x.score > 0)
		.sort((a, b) =>
			b.score !== a.score
				? b.score - a.score
				: new Date(b.p.data.published) > new Date(a.p.data.published)
					? 1
					: -1,
		);

	const picked = scored.slice(0, limit).map((x) => x.p);

	return picked.map((p) => {
		const src = processCoverImageSync(p.data.image, p.id);
		const cover: RelatedPostCover | null = src
			? { src, basePath: getFileDirFromPath(p.filePath || "") }
			: null;
		return {
			id: p.id,
			title: p.data.title,
			category: p.data.category?.trim() || undefined,
			dateText: formatDateToYYYYMMDD(p.data.published),
			url: getPostUrlBySlug(p.id),
			cover,
		} satisfies RelatedPostCard;
	});
}

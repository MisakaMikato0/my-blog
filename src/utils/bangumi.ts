import { siteConfig } from "@/config";
import type { UserSubjectCollection } from "@/types/bangumi";
import {
	BANGUMI_MAX_TOTAL,
	fetchBangumiCollectionsFromApi,
} from "@/utils/bangumi-fetch";

// 可选：BANGUMI_TOKEN 从 .env 读取（已 gitignore，不提交仓库）。
// 携带令牌可读取私有收藏条目，并获得更高的 API 限流配额。
// 注意该变量没有 PUBLIC_ 前缀，只在服务端可用 —— 客户端刷新按钮读不到它。
const bangumiToken = import.meta.env.BANGUMI_TOKEN as string | undefined;

/**
 * 构建时从 api.bgm.tv 分页抓取指定类型的收藏条目。
 * 数据量小（几十条）时仅需 1~2 个请求，对构建时间影响可忽略。
 * 开发模式下只抓取一页以加速调试。
 *
 * 抓取与重试逻辑在 `@/utils/bangumi-fetch`，与客户端刷新按钮共用同一份实现。
 */
export async function fetchBangumiCollections(
	subjectType: number,
): Promise<UserSubjectCollection[]> {
	return fetchBangumiCollectionsFromApi({
		userId: siteConfig.bangumi?.userId ?? "",
		subjectType,
		token: bangumiToken,
		singlePage: import.meta.env.DEV,
		maxTotal: BANGUMI_MAX_TOTAL,
	});
}

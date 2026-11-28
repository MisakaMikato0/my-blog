import { describe, expect, it } from "vitest";
import type { ChangelogEntry } from "@/utils/changelog";
import {
	commitToChangelogEntry,
	inferPagesFromPaths,
	isNoiseCommit,
	mergeChangelogEntries,
	parseCommitHeader,
	parseGitLogOutput,
} from "@/utils/git-changelog";

describe("git-changelog", () => {
	it("filters noisy commits like auto deploy and short throwaway messages", () => {
		expect(isNoiseCommit("auto deploy")).toBe(true);
		expect(isNoiseCommit("Merge pull request #12")).toBe(true);
		expect(isNoiseCommit("bio")).toBe(true);
		expect(isNoiseCommit("feat(ui): redesign gallery page")).toBe(false);
		expect(isNoiseCommit("动态图片样式")).toBe(false);
	});

	it("parses conventional commit headers and falls back cleanly", () => {
		expect(parseCommitHeader("feat(ui): 重设计相册页")).toEqual({
			type: "feat",
			scope: "ui",
			title: "重设计相册页",
		});
		expect(parseCommitHeader("perf(home): 优化首屏加载")).toEqual({
			type: "refactor",
			scope: "home",
			title: "优化首屏加载",
		});
		expect(parseCommitHeader("修复订阅联系bug")).toEqual({
			type: "fix",
			scope: "",
			title: "修复订阅联系bug",
		});
		expect(parseCommitHeader("友链分类css")).toEqual({
			type: "style",
			scope: "",
			title: "友链分类css",
		});
	});

	it("infers page keys from changed file paths and scope", () => {
		expect(
			inferPagesFromPaths([
				"src/pages/bangumi.astro",
				"src/components/layout/Footer.astro",
				"src/pages/gallery/index.astro",
			]),
		).toEqual(["bangumi", "site", "gallery"]);

		expect(inferPagesFromPaths(["package.json"], "about")).toEqual(["about"]);
		expect(inferPagesFromPaths(["package.json"])).toEqual(["site"]);
	});

	it("parses git log record output and builds changelog entries", () => {
		const raw =
			"\x1e882d1e74f0da83454fd9d717e0e99af384b0cad6\x1f2026-11-28\x1ffeat(ui): 重设计追番与相册页\x1f全面升级二次元手帐风格\x1d\nsrc/pages/bangumi.astro\nsrc/pages/gallery/index.astro\n";
		const commits = parseGitLogOutput(raw);
		expect(commits).toHaveLength(1);

		const entry = commitToChangelogEntry(commits[0]);
		expect(entry.title).toBe("重设计追番与相册页");
		expect(entry.date).toBe("2026-11-28");
		expect(entry.type).toBe("feat");
		expect(entry.pages).toEqual(["bangumi", "gallery"]);
		expect(entry.summary).toBe("全面升级二次元手帐风格");
		expect(entry.detail).toContain("Git Commit：882d1e7");
	});

	it("merges git entries before manual entries without duplicates", () => {
		const manual: ChangelogEntry[] = [
			{
				title: "旧记录",
				date: "2026-08-21",
				summary: "手动记录",
				detail: "正文\n\nGit Commit：aaaa111",
				pages: ["about"],
				type: "feat",
			},
		];
		const git: ChangelogEntry[] = [
			{
				title: "新提交",
				date: "2026-11-28",
				summary: "自动同步",
				detail: "详情\n\nGit Commit：bbbb222",
				pages: ["gallery"],
				type: "style",
			},
			{
				title: "旧记录重复哈希",
				date: "2026-08-21",
				summary: "重复",
				detail: "详情\n\nGit Commit：aaaa111",
				pages: ["about"],
				type: "feat",
			},
		];

		const merged = mergeChangelogEntries(git, manual);
		expect(merged).toHaveLength(2);
		expect(merged[0].title).toBe("新提交");
		expect(merged[1].title).toBe("旧记录");
	});
});

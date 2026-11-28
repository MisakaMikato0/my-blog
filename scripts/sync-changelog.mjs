#!/usr/bin/env node
/**
 * 将最新 Git 提交同步写入 src/content/spec/log.md 顶部（保留原有手动记录并自动去重）。
 * 用法：pnpm changelog:sync
 * 说明：关于页在构建时也会自动读取 git log 合并最新提交；在浅克隆 CI（如 Cloudflare Pages --depth=1）
 * 场景下，运行一次本脚本可把历史区间内的提交持久化到 log.md。
 */

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const LOG_PATH = path.resolve(process.cwd(), "src/content/spec/log.md");

const NOISE_RE =
	/^(auto\s*deploy|merge\b|revert\b|wip\b|update\s+readme|chore\(release\))/i;
const CONVENTIONAL_RE =
	/^(feat|fix|style|refactor|perf|chore|docs|test|build|ci)(?:\(([^)]+)\))?!?:\s*(.+)$/i;

const PAGE_LABELS = {
	home: "首页",
	archive: "归档页",
	list: "文章列表",
	categories: "标签图谱",
	collections: "导航页",
	friends: "友链页",
	gallery: "相册页",
	bangumi: "追番页",
	books: "书架页",
	divination: "占卜页",
	dynamic: "动态页",
	guestbook: "留言板",
	post: "文章详情页",
	about: "关于页",
	site: "全站",
};

const PATH_RULES = [
	[/(?:^|\/)(?:pages\/index\.|home|HomeBlinds|PageLoader|WeatherWidget)/i, "home"],
	[/(?:^|\/)archive/i, "archive"],
	[/(?:^|\/)(?:pages\/list|article-list)/i, "list"],
	[/(?:^|\/)categories/i, "categories"],
	[/(?:^|\/)collections/i, "collections"],
	[/(?:^|\/)friends/i, "friends"],
	[/(?:^|\/)gallery/i, "gallery"],
	[/(?:^|\/)bangumi/i, "bangumi"],
	[/(?:^|\/)books/i, "books"],
	[/(?:^|\/)divination/i, "divination"],
	[/(?:^|\/)dynamic/i, "dynamic"],
	[/(?:^|\/)guestbook/i, "guestbook"],
	[/(?:^|\/)(?:content\/posts|pages\/posts)/i, "post"],
	[/(?:^|\/)(?:pages\/about|components\/about|about-|spec\/about)/i, "about"],
	[/(?:^|\/)(?:Footer|Navbar|MainGridLayout|Layout|global\.css|siteConfig)/i, "site"],
];

function parseHeader(subject) {
	const trimmed = subject.trim();
	const m = trimmed.match(CONVENTIONAL_RE);
	if (m) {
		const raw = m[1].toLowerCase();
		let type = "feat";
		if (raw === "fix") type = "fix";
		else if (raw === "style") type = "style";
		else if (raw === "refactor" || raw === "perf") type = "refactor";
		else if (["chore", "docs", "test", "build", "ci"].includes(raw))
			type = "chore";
		return { type, scope: (m[2] ?? "").trim().toLowerCase(), title: m[3].trim() };
	}
	let type = "feat";
	if (/bug|修复|fix/i.test(trimmed)) type = "fix";
	else if (/css|样式|美化|重设计|配色|排版|style/i.test(trimmed)) type = "style";
	else if (/重构|优化|refactor|perf/i.test(trimmed)) type = "refactor";
	return { type, scope: "", title: trimmed };
}

function inferPages(files, scope) {
	const pages = new Set();
	if (scope) {
		for (const part of scope.split(/[,/\s]+/)) {
			const k = part.trim().toLowerCase();
			if (k && k in PAGE_LABELS) pages.add(k);
		}
	}
	for (const f of files) {
		for (const [re, key] of PATH_RULES) {
			if (re.test(f)) pages.add(key);
		}
	}
	if (pages.size === 0) pages.add("site");
	return [...pages];
}

const existing = fs.readFileSync(LOG_PATH, "utf8");
const firstHeadingIdx = existing.search(/^##[ \t]+/m);
const headerPart =
	firstHeadingIdx >= 0 ? existing.slice(0, firstHeadingIdx) : `${existing}\n\n`;
const bodyPart = firstHeadingIdx >= 0 ? existing.slice(firstHeadingIdx) : "";

const latestDateMatch = bodyPart.match(/^-\s*日期\s*[:：]\s*(\d{4}-\d{2}-\d{2})/m);
const latestDate = latestDateMatch ? latestDateMatch[1] : "";

const existingHashes = new Set(
	[...bodyPart.matchAll(/Git Commit[:：]\s*([0-9a-f]{7,40})/gi)].map((m) =>
		m[1].slice(0, 7).toLowerCase(),
	),
);

const stdout = execFileSync(
	"git",
	[
		"log",
		"-n",
		"30",
		"--no-merges",
		"--date=short",
		"--pretty=format:%x1e%H%x1f%ad%x1f%s%x1f%b%x1d",
		"--name-only",
	],
	{ encoding: "utf8", maxBuffer: 2 * 1024 * 1024 },
);

const newBlocks = [];
for (const record of stdout.split("\x1e")) {
	const trimmed = record.trim();
	if (!trimmed) continue;
	const [hash = "", date = "", subject = "", rest = ""] = trimmed.split("\x1f");
	const shortHash = hash.trim().slice(0, 7).toLowerCase();
	if (!shortHash || !subject.trim()) continue;
	if (latestDate && date.trim() <= latestDate) continue;
	if (NOISE_RE.test(subject.trim()) || subject.trim().length <= 3) continue;
	if (existingHashes.has(shortHash)) continue;

	const [body = "", filesRaw = ""] = rest.split("\x1d");
	const files = filesRaw
		.split(/\r?\n/)
		.map((s) => s.trim())
		.filter(Boolean);
	const { type, scope, title } = parseHeader(subject);
	const pages = inferPages(files, scope);
	const pageLabels = pages.map((p) => PAGE_LABELS[p] ?? p).join("、");
	const bodyLines = body
		.split(/\r?\n/)
		.map((s) => s.trim())
		.filter(Boolean);
	const summary =
		bodyLines[0] || `涉及 ${pageLabels}（共 ${files.length || 1} 处变更）`;
	const detail =
		bodyLines.length > 0
			? bodyLines.join("\n\n")
			: `自动同步自 Git 提交，主要涉及：${pageLabels}。`;

	newBlocks.push(
		[
			`## ${title}`,
			"",
			`- 日期：${date.trim()}`,
			`- 类型：${type}`,
			`- 页面：${pages.join(" / ")}`,
			`- 简述：${summary}`,
			"",
			detail,
			"",
			`Git Commit：${shortHash}`,
		].join("\n"),
	);
}

if (newBlocks.length === 0) {
	console.log("changelog: 没有发现新的有效 Git 提交需要同步。");
	process.exit(0);
}

const nextContent = `${headerPart}${newBlocks.join("\n\n")}\n\n${bodyPart}`;
fs.writeFileSync(LOG_PATH, nextContent, "utf8");
console.log(`changelog: 已同步 ${newBlocks.length} 条新提交到 src/content/spec/log.md`);

import { execFileSync } from "node:child_process";
import {
	type ChangelogEntry,
	type ChangelogType,
	PAGE_META,
} from "@/utils/changelog";

export interface RawGitCommit {
	hash: string;
	date: string;
	subject: string;
	body: string;
	files: string[];
}

const NOISE_SUBJECT_RE =
	/^(auto\s*deploy|merge\b|revert\b|wip\b|update\s+readme|chore\(release\))/i;

const CONVENTIONAL_RE =
	/^(feat|fix|style|refactor|perf|chore|docs|test|build|ci)(?:\(([^)]+)\))?!?:\s*(.+)$/i;

const PATH_PAGE_RULES: Array<[RegExp, string]> = [
	[
		/(?:^|\/)(?:pages\/index\.|home|HomeBlinds|PageLoader|WeatherWidget)/i,
		"home",
	],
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
	[
		/(?:^|\/)(?:Footer|Navbar|MainGridLayout|Layout|global\.css|siteConfig)/i,
		"site",
	],
];

export function isNoiseCommit(subject: string): boolean {
	const trimmed = subject.trim();
	if (!trimmed) return true;
	if (NOISE_SUBJECT_RE.test(trimmed)) return true;
	// 跳过过于简短的无意义提交（如单字或 1-3 字符的随手提交）
	if (trimmed.length <= 3) return true;
	return false;
}

export function parseCommitHeader(subject: string): {
	type: ChangelogType;
	scope: string;
	title: string;
} {
	const trimmed = subject.trim();
	const match = trimmed.match(CONVENTIONAL_RE);
	if (match) {
		const rawType = match[1].toLowerCase();
		const scope = (match[2] ?? "").trim().toLowerCase();
		const title = match[3].trim();
		let type: ChangelogType = "feat";
		if (rawType === "fix") type = "fix";
		else if (rawType === "style") type = "style";
		else if (rawType === "refactor" || rawType === "perf") type = "refactor";
		else if (
			rawType === "chore" ||
			rawType === "docs" ||
			rawType === "test" ||
			rawType === "build" ||
			rawType === "ci"
		) {
			type = "chore";
		}
		return { type, scope, title };
	}

	let type: ChangelogType = "feat";
	if (/bug|修复|fix/i.test(trimmed)) type = "fix";
	else if (/css|样式|美化|重设计|配色|排版|style/i.test(trimmed))
		type = "style";
	else if (/重构|优化|refactor|perf/i.test(trimmed)) type = "refactor";

	return { type, scope: "", title: trimmed };
}

export function inferPagesFromPaths(files: string[], scope = ""): string[] {
	const pages = new Set<string>();

	if (scope) {
		for (const part of scope.split(/[,/\s]+/)) {
			const key = part.trim().toLowerCase();
			if (key && key in PAGE_META) {
				pages.add(key);
			}
		}
	}

	for (const file of files) {
		for (const [pattern, pageKey] of PATH_PAGE_RULES) {
			if (pattern.test(file)) {
				pages.add(pageKey);
			}
		}
	}

	if (pages.size === 0) {
		pages.add("site");
	}

	return [...pages];
}

export function commitToChangelogEntry(commit: RawGitCommit): ChangelogEntry {
	const { type, scope, title } = parseCommitHeader(commit.subject);
	const pages = inferPagesFromPaths(commit.files, scope);
	const pageLabels = pages.map((p) => PAGE_META[p]?.label ?? p).join("、");
	const shortHash = commit.hash.slice(0, 7);

	const bodyLines = commit.body
		.split(/\r?\n/)
		.map((l) => l.trim())
		.filter(Boolean);

	const summary =
		bodyLines[0] ||
		`涉及 ${pageLabels}（自动同步自 Git 提交，共 ${commit.files.length || 1} 处变更）`;

	const detailParts: string[] = [];
	if (bodyLines.length > 0) {
		detailParts.push(bodyLines.join("\n\n"));
	} else {
		detailParts.push(`本次提交自动同步自 Git 历史，主要涉及：${pageLabels}。`);
	}

	const sampleFiles = commit.files.slice(0, 8);
	if (sampleFiles.length > 0) {
		const more =
			commit.files.length > sampleFiles.length
				? ` 等共 ${commit.files.length} 个文件`
				: "";
		detailParts.push(`变更文件：${sampleFiles.join("、")}${more}。`);
	}

	detailParts.push(`Git Commit：${shortHash}`);

	return {
		title,
		date: commit.date,
		summary,
		detail: detailParts.join("\n\n"),
		pages,
		type,
	};
}

export function parseGitLogOutput(raw: string): RawGitCommit[] {
	const RECORD_SEP = "\x1e";
	const FIELD_SEP = "\x1f";
	const commits: RawGitCommit[] = [];

	for (const record of raw.split(RECORD_SEP)) {
		const trimmed = record.trim();
		if (!trimmed) continue;

		const [hash = "", date = "", subject = "", bodyAndFiles = ""] =
			trimmed.split(FIELD_SEP);
		if (!hash || !subject) continue;

		// body 与 --name-only 输出之间以独立分隔标记区分
		const [body = "", filesBlock = ""] = bodyAndFiles.split("\x1d");
		const files = filesBlock
			.split(/\r?\n/)
			.map((f) => f.trim())
			.filter(Boolean);

		commits.push({
			hash: hash.trim(),
			date: date.trim(),
			subject: subject.trim(),
			body: body.trim(),
			files,
		});
	}

	return commits;
}

export function getGitChangelogEntries(options?: {
	sinceDate?: string;
	maxCount?: number;
	cwd?: string;
}): ChangelogEntry[] {
	const maxCount = options?.maxCount ?? 25;
	const sinceDate = options?.sinceDate?.trim() ?? "";

	try {
		const args = [
			"log",
			"-n",
			String(maxCount),
			"--no-merges",
			"--date=short",
			"--pretty=format:%x1e%H%x1f%ad%x1f%s%x1f%b%x1d",
			"--name-only",
		];

		const stdout = execFileSync("git", args, {
			cwd: options?.cwd ?? process.cwd(),
			encoding: "utf8",
			stdio: ["ignore", "pipe", "ignore"],
			maxBuffer: 2 * 1024 * 1024,
		});

		const commits = parseGitLogOutput(stdout);
		const entries: ChangelogEntry[] = [];

		for (const commit of commits) {
			if (sinceDate && commit.date <= sinceDate) continue;
			if (isNoiseCommit(commit.subject)) continue;
			entries.push(commitToChangelogEntry(commit));
		}

		return entries;
	} catch {
		return [];
	}
}

function normalizeKey(date: string, title: string): string {
	return `${date.trim()}::${title.trim().toLowerCase()}`;
}

export function mergeChangelogEntries(
	gitEntries: ChangelogEntry[],
	manualEntries: ChangelogEntry[],
): ChangelogEntry[] {
	const seenKeys = new Set<string>();
	const seenHashes = new Set<string>();

	for (const entry of manualEntries) {
		seenKeys.add(normalizeKey(entry.date, entry.title));
		const hashMatch = entry.detail.match(/Git Commit[:：]\s*([0-9a-f]{7,40})/i);
		if (hashMatch) {
			seenHashes.add(hashMatch[1].slice(0, 7).toLowerCase());
		}
	}

	const uniqueGit: ChangelogEntry[] = [];
	for (const entry of gitEntries) {
		const key = normalizeKey(entry.date, entry.title);
		const hashMatch = entry.detail.match(/Git Commit[:：]\s*([0-9a-f]{7,40})/i);
		const shortHash = hashMatch ? hashMatch[1].slice(0, 7).toLowerCase() : "";

		if (seenKeys.has(key)) continue;
		if (shortHash && seenHashes.has(shortHash)) continue;

		seenKeys.add(key);
		if (shortHash) seenHashes.add(shortHash);
		uniqueGit.push(entry);
	}

	return [...uniqueGit, ...manualEntries];
}

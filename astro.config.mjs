import sitemap from "@astrojs/sitemap";
import svelte from "@astrojs/svelte";
import tailwindcss from "@tailwindcss/vite";
import { setMaxListeners } from "node:events";
import { pluginCollapsibleSections } from "@expressive-code/plugin-collapsible-sections";
import { pluginLineNumbers } from "@expressive-code/plugin-line-numbers";
import swup from "@swup/astro";
import { defineConfig } from "astro/config";
import expressiveCode from "astro-expressive-code";
import icon from "astro-icon";
import rehypeAutolinkHeadings from "rehype-autolink-headings";
import rehypeComponents from "rehype-components"; /* Render the custom directive content */
import rehypeKatex from "rehype-katex";
import katex from "katex";
import "katex/dist/contrib/mhchem.mjs"; // 加载 mhchem 扩展
import rehypeSlug from "rehype-slug";
import rehypeCodeGroup from "rehype-code-group"; /* Tab 代码块 */
import remarkDirective from "remark-directive"; /* Handle directives */
import remarkMath from "remark-math";
import rehypeCallouts from "rehype-callouts";
import remarkSectionize from "remark-sectionize";
import {
	expressiveCodeConfig,
	mermaidConfig,
	plantumlConfig,
	siteConfig,
} from "./src/config";
import { i18n } from "./src/i18n/translation";
import I18nKey from "./src/i18n/i18nKey";
import { pluginLanguageBadge } from "expressive-code-language-badge"; /* Language Badge */
import { pluginCollapsible } from "expressive-code-collapsible"; /* Collapsible */
import { GithubCardComponent } from "./src/plugins/rehype-component-github-card.mjs";
import { rehypeDiagramPanZoom } from "./src/plugins/rehype-diagram-panzoom.mjs";
import { rehypeMermaid } from "./src/plugins/rehype-mermaid.mjs";
import { rehypePlantuml } from "./src/plugins/rehype-plantuml.mjs";
import { parseDirectiveNode } from "./src/plugins/remark-directive-rehype.js";
import { remarkExcerpt } from "./src/plugins/remark-excerpt.js";
import { remarkMdxDirectiveComponents } from "./src/plugins/remark-mdx-directive-components.js";
import { remarkMermaid } from "./src/plugins/remark-mermaid.js";
import { remarkPlantuml } from "./src/plugins/remark-plantuml.js";
import { remarkReadingTime } from "./src/plugins/remark-reading-time.mjs";
import { remarkWikiLink } from "./src/plugins/remark-wiki-link.js";
import mdx from "@astrojs/mdx";
import rehypeEmailProtection from "./src/plugins/rehype-email-protection.mjs";
import rehypeExternalLinks from "./src/plugins/rehype-external-links.mjs";
import rehypeFigure from "./src/plugins/rehype-figure.mjs";
import { remarkImageGrid } from "./src/plugins/remark-image-grid.js";
import {
	BANGUMI_COVER_PROXY_PREFIX,
	BANGUMI_IMAGE_ORIGIN,
	extractBangumiCoverPath,
} from "./src/utils/bangumi-image.ts";
import { unified } from "@astrojs/markdown-remark";

function bangumiCoverDevProxy(siteUrl) {
	const cooldownUntil = new Map();
	const COOLDOWN_MS = 5 * 60 * 1000;

	async function tryFetchImage(key, targetUrl, timeoutMs, headers = {}) {
		if ((cooldownUntil.get(key) ?? 0) > Date.now()) {
			return null;
		}
		const controller = new AbortController();
		const timer = setTimeout(() => controller.abort(), timeoutMs);
		try {
			const response = await fetch(targetUrl, {
				headers: {
					Accept: "image/avif,image/webp,image/apng,image/*,*/*;q=0.8",
					"User-Agent": "YuuOuRou-Blog-Dev-Cover-Proxy/1.0",
					...headers,
				},
				signal: controller.signal,
			});
			const contentType = response.headers.get("content-type") ?? "";
			if (response.ok && contentType.toLowerCase().startsWith("image/")) {
				return {
					contentType,
					buffer: Buffer.from(await response.arrayBuffer()),
				};
			}
			if (response.status === 404 && key === "direct") {
				return { notFound: true };
			}
			cooldownUntil.set(key, Date.now() + COOLDOWN_MS);
			return null;
		} catch {
			cooldownUntil.set(key, Date.now() + COOLDOWN_MS);
			return null;
		} finally {
			clearTimeout(timer);
		}
	}

	return {
		name: "bangumi-cover-dev-proxy",
		configureServer(server) {
			server.middlewares.use(async (req, res, next) => {
				const rawUrl = req.url ?? "";
				if (!rawUrl.startsWith(`${BANGUMI_COVER_PROXY_PREFIX}/`)) {
					next();
					return;
				}
				if (req.method !== "GET" && req.method !== "HEAD") {
					res.statusCode = 405;
					res.end("Method Not Allowed");
					return;
				}

				const pathname = rawUrl.split("?")[0] ?? "";
				const imagePath = extractBangumiCoverPath(pathname);
				if (!imagePath) {
					res.statusCode = 400;
					res.end("Invalid Bangumi cover path");
					return;
				}

				const directUrl = `${BANGUMI_IMAGE_ORIGIN}${imagePath}`;
				const prodWorkerUrl = new URL(
					`${BANGUMI_COVER_PROXY_PREFIX}${imagePath}`,
					siteUrl,
				).toString();
				const fallbackCdnUrl = `https://wsrv.nl/?url=${encodeURIComponent(directUrl)}`;

				const result =
					(await tryFetchImage("direct", directUrl, 2500, {
						Referer: "https://bgm.tv/",
					})) ??
					(await tryFetchImage("worker", prodWorkerUrl, 3500)) ??
					(await tryFetchImage("wsrv", fallbackCdnUrl, 6000));

				if (!result) {
					res.statusCode = 502;
					res.end("Bangumi cover unavailable");
					return;
				}
				if ("notFound" in result) {
					res.statusCode = 404;
					res.end("Not Found");
					return;
				}

				res.statusCode = 200;
				res.setHeader("Content-Type", result.contentType);
				res.setHeader("Cache-Control", "public, max-age=86400");
				res.setHeader("X-Content-Type-Options", "nosniff");
				res.end(req.method === "HEAD" ? undefined : result.buffer);
			});
		},
	};
}

if (process.env.NODE_ENV === "development") {
	setMaxListeners(20);
}

// https://astro.build/config
export default defineConfig({
	site: siteConfig.site_url,
	
	base: "/",
	trailingSlash: "always",

	// 图像优化配置
	image: {
		// 全局响应式布局
		layout: "constrained",
	},

	integrations: [
		swup({
			theme: false,
			animationClass: "transition-swup-",
			containers: [
				"#swup-container",
				"#left-sidebar-dynamic",
				"#right-sidebar-dynamic",
			],
			smoothScrolling: false,
			cache: true,
			preload: { hover: true, visible: true },
			loadOnIdle: false,
			accessibility: true,
			updateHead: true,
			updateBodyClass: false,
			globalInstance: true,
			resolveUrl: (url) => url,
			animateHistoryBrowsing: false,
			skipPopStateHandling: (event) => {
				return event.state?.url?.includes("#");
			},
		}),
		icon({
			// 不使用 include，让 astro-icon 自动从 Iconify 包加载图标
		}),
		expressiveCode({
			themes: [expressiveCodeConfig.darkTheme, expressiveCodeConfig.lightTheme],
			useDarkModeMediaQuery: false,
			themeCssSelector: (theme) => `[data-theme='${theme.name}']`,
			plugins: [
				// pluginLanguageBadge 配置 - 从expressiveCodeConfig读取设置
				...(expressiveCodeConfig.pluginLanguageBadge?.enable === true
					? [pluginLanguageBadge()]
					: []),
				pluginCollapsibleSections(),
				pluginLineNumbers(),
				// pluginCollapsible 配置 - 从expressiveCodeConfig读取设置，使用i18n文本
				...(expressiveCodeConfig.pluginCollapsible?.enable === true
					? [
							pluginCollapsible({
								lineThreshold:
									expressiveCodeConfig.pluginCollapsible.lineThreshold || 15,
								previewLines:
									expressiveCodeConfig.pluginCollapsible.previewLines || 8,
								defaultCollapsed:
									expressiveCodeConfig.pluginCollapsible.defaultCollapsed ??
									true,
								expandButtonText: i18n(I18nKey.codeCollapsibleShowMore),
								collapseButtonText: i18n(I18nKey.codeCollapsibleShowLess),
								expandedAnnouncement: i18n(I18nKey.codeCollapsibleExpanded),
								collapsedAnnouncement: i18n(I18nKey.codeCollapsibleCollapsed),
							}),
						]
					: []),
			],
			defaultProps: {
				wrap: false,
				overridesByLang: {
					shellsession: {
						showLineNumbers: false,
					},
				},
			},
			styleOverrides: {
				borderRadius: "0.75rem",
				codeFontSize: "0.875rem",
				codeFontFamily:
					"'JetBrains Mono Variable', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace",
				codeLineHeight: "1.5rem",
				frames: {},
				textMarkers: {
					delHue: 0,
					insHue: 180,
					markHue: 250,
				},
				languageBadge: {
					fontSize: "0.75rem",
					fontWeight: "bold",
					borderRadius: "0.25rem",
					opacity: "1",
					borderWidth: "0px",
					borderColor: "transparent",
				},
			},
			frames: {
				showCopyToClipboardButton: true,
			},
		}),
		svelte(),
		sitemap({
			customPages: [
				new URL("/wiki/index.json", siteConfig.site_url).toString(),
			],
			filter: (page) => {
				// 根据页面开关配置过滤sitemap
				const url = new URL(page);
				const pathname = url.pathname;

				if (pathname === "/friends/" && !siteConfig.pages.friends) {
					return false;
				}
				if (pathname === "/sponsor/" && !siteConfig.pages.sponsor) {
					return false;
				}
				if (pathname === "/guestbook/" && !siteConfig.pages.guestbook) {
					return false;
				}
				if (pathname === "/bangumi/" && !siteConfig.pages.bangumi) {
					return false;
				}
				if (pathname === "/gallery/" && !siteConfig.pages.gallery) {
					return false;
				}
				if (pathname === "/dynamic/" && !siteConfig.pages.dynamic) {
					return false;
				}

				return true;
			},
		}),
		mdx(),
	],
	markdown: {
		processor: unified({
			remarkPlugins: [
				remarkMath,
				remarkReadingTime,
				remarkWikiLink,
				remarkImageGrid,
				remarkExcerpt,
				remarkDirective,
				remarkSectionize,
				remarkMdxDirectiveComponents,
				parseDirectiveNode,
				remarkMermaid,
				[remarkPlantuml, plantumlConfig],
			],
			rehypePlugins: [
				[rehypeKatex, { katex }],
				[rehypeCallouts, { theme: siteConfig.rehypeCallouts.theme }],
				rehypeSlug,
				rehypeCodeGroup,
				[rehypeMermaid, mermaidConfig],
				rehypePlantuml,
				rehypeDiagramPanZoom,
				rehypeFigure,
				[rehypeExternalLinks, { siteUrl: siteConfig.site_url }],
				[rehypeEmailProtection, { method: "base64" }], // 邮箱保护插件，支持 'base64' 或 'rot13'
				[
					rehypeComponents,
					{
						components: {
							github: GithubCardComponent,
						},
					},
				],
				[
					rehypeAutolinkHeadings,
					{
						behavior: "append",
						properties: {
							className: ["anchor"],
						},
						content: {
							type: "element",
							tagName: "span",
							properties: {
								className: ["anchor-icon"],
								"data-pagefind-ignore": true,
							},
							children: [
								{
									type: "text",
									value: "#",
								},
							],
						},
					},
				],
			],
		}),
	},
	vite: {
		plugins: [tailwindcss(), bangumiCoverDevProxy(siteConfig.site_url)],
		server: {
			watch: {
				ignored: [
					"**/package/**",
					"**/Firefly-docs/**",
					"**/.pnpm-store/**",
					"**/.worktrees/**",
					"**/.wrangler/**",
					"**/.opensquilla-cache/**",
					"**/output/**",
				],
			},
			proxy: {
				"^/api/(?!bangumi-cover/|allPostMeta\\.json/?(?:$|\\?)|holidays\\.json/?(?:$|\\?))": {
					target: "http://localhost:8787",
					changeOrigin: true,
				},
			},
		},
		resolve: {
			alias: {
				"@rehype-callouts-theme": `rehype-callouts/theme/${siteConfig.rehypeCallouts.theme}`,
			},
		},
		build: {
			// 静态资源缓存策略（需在部署平台配置）：
			// /_astro/*  → Cache-Control: public, max-age=31536000, immutable（内容哈希，长期缓存）
			// /assets/*  → Cache-Control: public, max-age=31536000, immutable（静态资源，长期缓存）
			// /*.html    → Cache-Control: public, max-age=0, must-revalidate（HTML 文件，始终验证）
			// Cloudflare Pages: public/_headers 文件 | Vercel: vercel.json 的 headers 配置
			minify: "esbuild",
			esbuildOptions: {
				minify: true,
				// 移除 console.log 和 debugger
				drop: ["console", "debugger"],
			},
			rollupOptions: {
				output: {
					manualChunks(id) {
						if (id.includes("node_modules")) {
							if (id.includes("katex")) return "vendor-katex";
							if (id.includes("mermaid")) return "vendor-mermaid";
							if (id.includes("pixi") || id.includes("live2d")) return "vendor-live2d";
							if (id.includes("gsap")) return "vendor-gsap";
						}
						if (id.includes("Guestbook")) return "vendor-guestbook";
						if (id.includes("CalendarGrid")) return "vendor-calendar";
					},
				},
				onwarn(warning, warn) {
					// temporarily suppress this warning
					if (
						warning.message.includes("is dynamically imported by") &&
						warning.message.includes("but also statically imported by")
					) {
						return;
					}
					// gsap 在 Svelte 事件处理器中使用，Vite tree-shaking 误报
					if (
						warning.message.includes('"gsap"') &&
						warning.message.includes("but never used")
					) {
						return;
					}
					warn(warning);
				},
			},
			// 按页面拆分 CSS，避免全站下载未使用的页面样式（Swup updateHead 会按需切换）
			cssCodeSplit: true,
			cssMinify: "esbuild",
			assetsInlineLimit: 4096,
		},
	},
});

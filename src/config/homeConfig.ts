import type { HomeConfig } from "../types/config";

export const homeConfig: HomeConfig = {
	// 头像
	// 图片路径支持三种格式：
	// 1. public 目录（以 "/" 开头，不优化）："/assets/images/avatar.webp"
	// 2. src 目录（不以 "/" 开头，自动优化但会增加构建时间，推荐）："assets/images/avatar.webp"
	// 3. 远程 URL："https://example.com/avatar.jpg"
	avatar: "assets/images/avatar.webp",

	// 名字
	name: "幽幽子",

	// 首页展示名字（留空则使用 name）
	displayName: "幽幽子",

	// 职业/身份标签
	occupation: "[搬砖/打螺丝]",

	// 个人签名（支持多条，会循环打字+删除效果）
	bio: ["且视他人之疑目如盏盏鬼火，大胆地去走你的夜路"],

	hero: {
		contact: {
			platform: "B站",
			href: "https://space.bilibili.com/38595557",
			handle: "御坂17017",
		},
	},

	homeBlinds: {
		enabled: true,
		reveal: {
			backgroundImage: "/assets/images/home-blinds/act2/1-v2.webp",
			intro: {
				text: "最早写的是 {JAVA}，后来顺手折腾 {DOCKER}，搭后端总离不开 {SPRING} 和 {MYSQL}。2026 年 AI 发展飞快，为了不被甩在后面，现在也在深入 {PYTHON} 和 {AI AGENT} 的折腾之路。工具越攒越多，白玉楼的樱花也越开越热闹。",
				skills: {
					JAVA: { icon: "fa7-brands:java", color: "#e76f51" },
					DOCKER: { icon: "fa7-brands:docker", color: "#2496ed" },
					SPRING: { icon: "simple-icons:spring", color: "#5cb85c" },
					MYSQL: { icon: "material-symbols:database", color: "#00758f" },
					PYTHON: { icon: "fa7-brands:python", color: "#3776ab" },
					"AI AGENT": { icon: "andrsrxn:agent", color: "#ff5c93" },
				},
				also: { left: "以", right: "及" },
				aside: [
					{ text: "还在捣鼓东方主题动效", side: "top-left" },
					{ text: "半灵说今天也要多写两行", side: "bottom-left" },
					{ text: "欢迎来到白玉楼的幻想乡", side: "right" },
				],
			},
			timeline: [
				{
					label: "JAVA 全家桶",
					year: "2024 · Redis / Spring / MySQL / MongoDB",
				},
				{
					label: "全栈与博客",
					year: "2025 · Astro / Svelte / React / Docker",
				},
				{
					label: "AI 折腾记",
					year: "2026 · Python / AI Agent / RAG",
				},
			],
		},
		scenes: {
			scrollDistance: 5200,
			// 首幅与上一幕共用 reveal.backgroundImage，末幅的 image 同时用作结尾明信片。
			// 每幅可单独设置 burnCover（烧蚀前的图）和 sticker（贴图），省略对应字段即可移除效果。
			// 标题按换行符分行，日期可选。
			composite: {
				title: "Hello,\nworld.",
				sticker: "/assets/images/home-blinds/act4/youmu-wave-v1.webp",
				description: "敲下第一行代码，我在网上盖了间小屋。",
				alt: "黑发少女伏案回眸",
				date: "2026 / 05 / 07",
			},
			items: [
				{
					title: "Anybody\nhome?",
					description: "门牌挂好了。第一个敲门的，会是谁？",
					image: "/assets/images/home-blinds/act3/1.webp",
					burnCover: "/assets/images/home-blinds/act-cycle/1.webp",
					alt: "故障艺术风格的紫瞳少女伸出手",
					date: "2026 / 06 / 10",
				},
				{
					title: "Come\non in.",
					description: "窗边还有个位置，留给你。",
					image: "/assets/images/home-blinds/act3/2.webp",
					alt: "暖光书房里微笑望向镜头的蓝发少女",
					sticker: "/assets/images/home-blinds/act4/youmu-dango-v1.webp",
				},
				{
					title: "Be right\nback.",
					description: "说好只离开一会儿，窗台却落了灰。",
					image: "/assets/images/home-blinds/act3/3.webp",
					alt: "鼓起脸颊的蓝发Q版女仆少女",
					date: "2026 / 06 / 21",
				},
				{
					title: "Lights\non!",
					description: "八月的一个晚上，小屋又亮起了灯。",
					image: "/assets/images/home/hero-home.webp",
					burnCover: "/assets/images/home/hero-home1.webp",
					alt: "夜色里重新亮起灯火的主视觉插画",
					sticker: "/assets/images/home-blinds/act4/youmu-sword-v1.webp",
					date: "2026 / 08 / 18",
				},
				{
					title: "See you\ndown the\nroad.",
					description: "月亮升起来的时候，我朝你挥了挥手。",
					image: "/assets/images/home-blinds/act3/4.webp",
					sticker: "/assets/images/home-blinds/act4/youmu-hug-v1.webp",
					alt: "月光下背对镜头抬手道别的少女",
					date: "2026 / 09 / 01",
				},
				{
					title: "And away\nwe go.",
					description: "下一程，跟着鸽群去看看。",
					image: "/assets/images/home/hero-home2.webp",
					alt: "踏上新旅程的风景插画",
				},
			],
		},
	},

	portfolioShutter: {
		enabled: true,
		kicker: "The End",
		title: "愿你每一天 都闪闪发光",
		description: "岁岁常欢愉，万事皆胜意",
		scrollDistance: 3000,
		finalImage: {
			midgroundImage: "/assets/images/home-truncated/utl-back1.webp",
			backgroundVideo: "/assets/images/home-truncated/utl-back2.webm",
			foregroundImage: "https://image.hakugyokurou.fun/file/home/utl-1.webp",
			alt: "愿你每一天 都闪闪发光",
		},
		interlude: {
			foreground:
				"https://image.hakugyokurou.fun/file/home/1784988763410_b-1.webp",
			stripLeft:
				"https://image.hakugyokurou.fun/file/home/1784986445539_b-2.webp",
			stripRight:
				"https://image.hakugyokurou.fun/file/home/1784986447654_b-3.webp",
			copyLeft: "Pretty",
			copyRight: "Derby",
		},
		panels: [
			{
				title: "外部站点",
				english: "PROJECTS",
				description: "幽幽子主站 · 工具导航",
				image: "https://image.hakugyokurou.fun/file/home/home-truncated1.webp",
				alt: "外部站点",
				characterName: "大拓太阳神",
				color: "#3b82f6",
				frameA: "/assets/images/home-racecourse/helios-a.webp",
				frameB: "/assets/images/home-racecourse/helios-b.webp",
			},
			{
				title: "术业专攻",
				english: "SPECIALITIES",
				description: "AI学习 · 技术架构 · 踩坑记录",
				image: "https://image.hakugyokurou.fun/file/home/home-truncated2.webp",
				alt: "术业专攻",
				characterName: "杏目",
				color: "#60a5fa",
				frameA: "/assets/images/home-racecourse/almond-v2-a.webp",
				frameB: "/assets/images/home-racecourse/almond-v2-b.webp",
			},
			{
				title: "博客特色",
				english: "BLOG FEATURES",
				description: "RAG 知识检索 · 归档热力图 · 结构化知识库",
				image: "https://image.hakugyokurou.fun/file/home/home-truncated3.webp",
				alt: "博客特色",
				characterName: "东海帝王",
				color: "#ef4444",
				frameA: "/assets/images/home-racecourse/teio-a.webp",
				frameB: "/assets/images/home-racecourse/teio-b.webp",
			},
			{
				title: "站点技术",
				english: "STACK",
				description: "Astro · SSG静态生成 · 纯AI零手工",
				image: "https://image.hakugyokurou.fun/file/home/home-truncated4.webp",
				alt: "站点技术",
				characterName: "菱曙",
				color: "#0ea5e9",
				frameA: "/assets/images/home-racecourse/akebono-a.webp",
				frameB: "/assets/images/home-racecourse/akebono-b.webp",
			},
			{
				title: "相册收录",
				english: "PHOTO ALBUM",
				description: "AI 生图 · API 接入",
				image: "https://image.hakugyokurou.fun/file/home/home-truncated5.webp",
				alt: "相册收录",
				characterName: "待兼诗歌剧",
				color: "#1e40af",
				frameA: "/assets/images/home-racecourse/tannhauser-v2-a.webp",
				frameB: "/assets/images/home-racecourse/tannhauser-v2-b.webp",
			},
		],
	},

	// 首页技能图标
	skills: [
		{ name: "Astro", icon: "simple-icons:astro", group: "Frontend" },
		{ name: "Svelte", icon: "simple-icons:svelte", group: "Frontend" },
		{ name: "TypeScript", icon: "simple-icons:typescript", group: "Language" },
		{ name: "React", icon: "simple-icons:react", group: "Frontend" },
		{ name: "Tailwind", icon: "simple-icons:tailwindcss", group: "Style" },
		{ name: "Java", icon: "mdi:language-java", group: "Backend" },
		{ name: "Python", icon: "simple-icons:python", group: "Language" },
		{ name: "Spring", icon: "simple-icons:spring", group: "Backend" },
		{ name: "Redis", icon: "simple-icons:redis", group: "Storage" },
		{ name: "MySQL", icon: "simple-icons:mysql", group: "Storage" },
		{ name: "MongoDB", icon: "simple-icons:mongodb", group: "Storage" },
		{ name: "RabbitMQ", icon: "simple-icons:rabbitmq", group: "Backend" },
		{ name: "Docker", icon: "simple-icons:docker", group: "DevOps" },
		{ name: "Linux", icon: "simple-icons:linux", group: "DevOps" },
		{ name: "Nginx", icon: "simple-icons:nginx", group: "DevOps" },
	],

	// 链接配置
	// 已经预装的图标集：fa7-brands，fa7-regular，fa7-solid，material-symbols，simple-icons
	// 访问https://icones.js.org/ 获取图标代码，
	// 如果想使用尚未包含相应的图标集，则需要安装它
	// `pnpm add @iconify-json/<icon-set-name>`
	// showName: true 时显示图标和名称，false 时只显示图标
	links: [
		{
			name: "qq",
			icon: "fa7-brands:qq",
			url: "https://qm.qq.com/q/2R07cjGTZ0",
			showName: false,
		},
		{
			name: "B站",
			icon: "fa7-brands:bilibili",
			url: "https://space.bilibili.com/38595557",
			showName: false,
		},
		{
			name: "GitHub",
			icon: "fa7-brands:github",
			url: "https://github.com/MisakaMikato0/",
			showName: false,
		},
		{
			name: "RSS",
			icon: "fa7-solid:rss",
			url: "/rss/",
			showName: false,
		},
	],
};

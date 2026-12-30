import type I18nKey from "./i18nKey";
import { zh_CN } from "./languages/zh_CN";

export type Translation = {
	[K in I18nKey]: string;
};

// 站点固定使用简体中文（siteConfig.lang = "zh_CN"），仅打包简体中文词典以减小客户端 JS 体积；
// 其他语言文件保留在 src/i18n/languages/ 供契约测试与后续多语言切换复用。
const activeTranslation: Translation = zh_CN;

export function getTranslation(_lang: string): Translation {
	return activeTranslation;
}

export function i18n(key: I18nKey): string {
	return activeTranslation[key] || key;
}

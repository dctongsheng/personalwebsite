import { createFileRoute, redirect } from '@tanstack/react-router';
import { createServerFn } from '@tanstack/react-start';
import { getCookie, getRequestHeader } from '@tanstack/react-start/server';
import { buildAlternateLinks, localeFromPrefix } from '@/i18n/start-i18n';
import { LocaleProvider } from '@/i18n/LocaleProvider';
import { isBotUserAgent } from '../lib/bot';
import { defaultLocale, prefixOf, type Locale } from '../lib/locales';
import MainPage from '@/components/home/MainPage';
import { prefetchPageContent } from '@/data/pageContent';
import { siteJsonLd } from '@/seo/seoMeta';
import { seoMetaFor } from '@/seo/pageSeo';

// 首訪使用站台語系；讀者明確選過其他語言時才導向。
// 包在 createServerFn 裡,server-only 的 header API 才不會被打進 client bundle。
const detectLocale = createServerFn({ method: 'GET' }).handler((): Locale => {
  // 爬蟲停在正規首頁，各語言交給 hreflang 索引。
  if (isBotUserAgent(getRequestHeader('user-agent'))) return defaultLocale();
  const cookieRaw = getCookie('koim_locale');
  return (cookieRaw ? localeFromPrefix(cookieRaw) : null) ?? defaultLocale();
});

// 預設語言的首頁不帶前綴。
// `/` 不進 prerender(見 vite.config.start.ts 的 filter)→ 每次請求都在 server 跑 beforeLoad。
export const Route = createFileRoute('/')({
  head: () => ({
    meta: seoMetaFor('', defaultLocale(), '/'),
    scripts: [siteJsonLd(defaultLocale())],
    links: buildAlternateLinks('', defaultLocale()),
  }),
  beforeLoad: async () => {
    if (typeof window !== 'undefined') return; // 只在 server 初次請求偵測;client 端導覽回首頁不被導走
    const target = await detectLocale();
    if (target !== defaultLocale()) {
      throw redirect({ href: `/${prefixOf(target)}`, statusCode: 302 });
    }
  },
  // 土星的「關於」那條軌道寫著第一章的年份
  loader: ({ context }) => prefetchPageContent(context.queryClient, ''),
  component: () => (
    <LocaleProvider locale={defaultLocale()}>
      <MainPage />
    </LocaleProvider>
  ),
});

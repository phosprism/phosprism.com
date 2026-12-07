import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';
import { glob } from 'astro/loaders';

const news = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/news' }),
  schema: z.object({
    title: z.string(),
    date: z.coerce.date(),
    category: z.string(),
    description: z.string().optional(),
    slug: z
      .string()
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'slugは英小文字・数字・ハイフンで指定してください。')
      .optional(),
    image: z.string().optional(),
    showImage: z.boolean().default(false),
    redirectTo: z.string().url().optional(),
    // シェア用の短縮URL（scripts/shorten-news-urls.mjs が発行して書き込む）
    shortUrl: z.string().url().optional(),
  }),
});

// イベント参加情報。1イベント1ファイル（src/content/events/*.yml）。管理画面（cms/config.yml）からも追加できる。
// 終わったかどうかは日付から自動で決まる（src/utils/events.ts）
const events = defineCollection({
  loader: glob({ pattern: '**/*.{yml,yaml}', base: './src/content/events' }),
  schema: z.object({
    title: z.string(),
    // 開催日。複数日のイベントは初日
    date: z.coerce.date(),
    // 複数日のイベントの最終日。この日が過ぎるとFINISHEDになる
    endDate: z.coerce.date().optional(),
    venue: z.string(),
    city: z.string().optional(),
    // スペース番号（例: う05ab）。決まったら書く
    space: z.string().optional(),
    // イベントの公式サイトやお品書きのURL
    url: z.string().url().optional(),
  }),
});

export const collections = { news, events };

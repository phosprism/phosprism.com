import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';
import { glob } from 'astro/loaders';

// 管理画面は空の欄を '' で保存するので、空文字は「書いていない」として扱う
const optional = <T extends z.ZodTypeAny>(schema: T) =>
  z.preprocess((value) => (value === '' || value === null ? undefined : value), schema.optional());

const news = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/news' }),
  schema: z.object({
    title: z.string(),
    date: z.coerce.date(),
    category: z.string(),
    description: optional(z.string()),
    slug: optional(
      z
        .string()
        .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'slugは英小文字・数字・ハイフンで指定してください。'),
    ),
    image: optional(z.string()),
    showImage: z.boolean().default(false),
    redirectTo: optional(z.string().url()),
    // シェア用の短縮URL（scripts/shorten-news-urls.mjs が発行して書き込む）
    shortUrl: optional(z.string().url()),
    // 下書き。true のあいだは本番に出さない（src/utils/drafts.ts）
    draft: z.boolean().default(false),
  }),
});

// イベント参加情報。1イベント1ファイル（src/content/events/年/*.yml）。管理画面（cms/config.yml）からも追加できる。
// 終わったかどうかは日付から自動で決まる（src/utils/events.ts）
const events = defineCollection({
  loader: glob({ pattern: '**/*.{yml,yaml}', base: './src/content/events' }),
  schema: z.object({
    title: z.string(),
    // 開催日。複数日のイベントは初日
    date: z.coerce.date(),
    // 複数日のイベントの最終日。この日が過ぎるとFINISHEDになる
    endDate: optional(z.coerce.date()),
    venue: z.string(),
    city: optional(z.string()),
    // スペース番号（例: う05ab）。決まったら書く
    space: optional(z.string()),
    // イベントの公式サイトやお品書きのURL
    url: optional(z.string().url()),
    // 下書き。true のあいだは本番に出さない（src/utils/drafts.ts）
    draft: z.boolean().default(false),
  }),
});

export const collections = { news, events };

// 下書き（管理画面の「下書き」にチェックを付けた記事・イベント）の扱い。
// 本番には出さず、テスト環境だけ「DRAFT」の印を付けて表示する（公開前の確認用）。
// RSS とサイトマップには、テスト環境でも入れない。
export const showDrafts = import.meta.env.SITE === 'https://test.phosprism.com';

type Draftable = { data: { draft?: boolean } };

/** ページに出すかどうか（本番では下書きを外す） */
export const isVisible = (entry: Draftable) => showDrafts || !entry.data.draft;

/** 公開済みかどうか（RSS・サイトマップ用。下書きは常に外す） */
export const isPublished = (entry: Draftable) => !entry.data.draft;

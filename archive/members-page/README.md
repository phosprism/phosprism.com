# メンバーページのバックアップ

2026年12月13日にメンバーページ（`/members/` と各メンバーの個別ページ）を閉鎖したときのバックアップ。
`src/pages/` から、同じ階層のままここへ移した。ここにあるファイルはビルドされない。

- `src/pages/members.astro` … 一覧ページ
- `src/pages/members/[slug].astro` … 個別ページ
- メンバーのデータ `src/data/members.ts` と、スタイル（`src/styles/global.css` の `.member` 系・`.about-foot`）はそのまま残している。

## 閉鎖時に変えたところ

- メニュー（`src/layouts/SiteLayout.astro`）から MEMBERS を外し、番号を詰めた（各ページ見出しの番号も同じ）
- ABOUTページ末尾の「MEET THE MEMBERS →」を外した
- サイトマップ（`sitemap.astro`、`sitemap.xml.ts`）から外した
- `/members/` と各個別ページのURLを、`/about/` へ301で移すようにした（`src/data/legacyRedirects.ts`、`public/_redirects`）

## 戻すとき

1. 2つのファイルを `src/pages/` の同じ場所へ `git mv` で戻す
2. `legacyRedirects.ts` と `_redirects` から `/members/` の行を消す
3. メニュー、ABOUTのリンク、サイトマップを戻す（閉鎖したコミットを `git revert` するのが早い）

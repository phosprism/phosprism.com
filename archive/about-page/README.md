# ABOUTページのバックアップ

2026年12月13日時点の `src/pages/about.astro` の写し。ABOUTページ自体は公開したまま。ここにあるファイルはビルドされない。

- `src/pages/about.astro` … メンバーページ閉鎖後の状態（末尾の「MEET THE MEMBERS →」を外したあと）
- 画像は `public/assets/`、スタイルは `src/styles/global.css` の `.about-` 系にあり、どちらもこのバックアップには含めていない。

閉鎖前の末尾には次のリンクがあった（`archive/members-page/README.md` も参照）。

```astro
    <footer class="about-foot about-reveal">
      <a href="/members/">MEET THE MEMBERS <span>→</span></a>
    </footer>
```

## 戻すとき

`cp archive/about-page/src/pages/about.astro src/pages/about.astro`

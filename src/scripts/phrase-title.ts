// 見出しの改行（src/components/PhraseTitle.astro）の補助。
// 1つの文節が1行に収まらず中で折り返したときは、その文節を inline に戻し、
// 次の文節が同じ行に続けて入れるようにする（「閉鎖の」だけが1行になるのを防ぐ）。
const fit = (title: HTMLElement) => {
  const phrases = [...title.querySelectorAll<HTMLElement>('.phrase')];
  phrases.forEach((phrase) => phrase.classList.remove('phrase--flow'));
  const lineHeight = parseFloat(getComputedStyle(title).lineHeight);
  for (const phrase of phrases) {
    if (phrase.offsetHeight > lineHeight * 1.5) phrase.classList.add('phrase--flow');
  }
};

// 幅が変わったとき（画面の回転やリサイズ、一覧のページ送りで表示されたとき）に測り直す
const widths = new WeakMap<Element, number>();
const observer = new ResizeObserver((entries) => {
  for (const entry of entries) {
    const width = Math.round(entry.contentRect.width);
    if (width === 0 || widths.get(entry.target) === width) continue;
    widths.set(entry.target, width);
    fit(entry.target as HTMLElement);
  }
});
const titles = document.querySelectorAll<HTMLElement>('.phrase-title');
titles.forEach((title) => observer.observe(title));
document.fonts?.ready.then(() => titles.forEach(fit));

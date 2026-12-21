// 見出しの改行（src/components/PhraseTitle.astro）を決める。
// OGP画像（src/utils/ogp-images.ts の breakLines）と同じく、行数が少なく、行の長さがそろう改行位置を選ぶ。
// 文節の区切りで改行するのを基本にし、文節の中（英字｜カタカナ｜漢字の境目）で改行するのは、
// そのほうが行数が減るか、行の長さが大きくそろうときだけにする。

/** 文節の中で改行するときに足すコスト。文節の区切りで切れる分け方を少しだけ優先する */
const INNER_BREAK_COST = 0.1;

const layout = (title: HTMLElement) => {
  title.querySelectorAll('br.phrase-break').forEach((br) => br.remove());
  title.classList.remove('is-laid-out', 'is-nowrap');
  const pieces = [...title.querySelectorAll<HTMLElement>('.piece')];
  if (pieces.length < 2) return;

  const style = getComputedStyle(title);
  const available =
    title.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
  if (available <= 0) return;

  // 1行に並べた状態で、各かたまりの幅を測る
  title.classList.add('is-measuring');
  const titleLeft = title.getBoundingClientRect().left + title.clientLeft + parseFloat(style.paddingLeft);
  const offset = pieces[0].getBoundingClientRect().left - titleLeft; // DRAFT などの前置き
  const widths = pieces.map((piece) => piece.getBoundingClientRect().width);
  // 行末に来たときは、かたまりの最後の空白を幅に数えない
  const trailing = pieces.map((piece) => {
    const text = piece.firstChild;
    const content = piece.textContent ?? '';
    const trimmed = content.trimEnd().length;
    if (!(text instanceof Text) || trimmed === content.length) return 0;
    const range = document.createRange();
    range.setStart(text, trimmed);
    range.setEnd(text, content.length);
    return range.getBoundingClientRect().width;
  });
  title.classList.remove('is-measuring');

  const count = pieces.length;
  const breakCost = pieces.map((piece) => (piece.dataset.break === 'inner' ? INNER_BREAK_COST : 0));
  const lineWidth = (start: number, end: number) => {
    let width = start === 0 ? offset : 0;
    for (let index = start; index < end; index += 1) width += widths[index];
    return width - trailing[end - 1];
  };

  // best[i] = 先頭から i 個のかたまりを並べたときの最良の分け方
  const best: ({ cost: number; previous: number } | undefined)[] = [{ cost: 0, previous: -1 }];
  for (let end = 1; end <= count; end += 1) {
    for (let start = end - 1; start >= 0; start -= 1) {
      const width = lineWidth(start, end);
      const tooWide = width > available + 0.5;
      // 1つのかたまりだけで収まらないときは、その行だけはみ出しを許す
      if (tooWide && end - start > 1) break;
      const before = best[start];
      if (!before) continue;
      const slack = end === count || tooWide ? 0 : ((available - width) / available) ** 2;
      const cost = before.cost + 1 + slack + (start > 0 ? breakCost[start] : 0) + (tooWide ? 10 : 0);
      const current = best[end];
      if (!current || cost < current.cost) best[end] = { cost, previous: start };
    }
  }

  const breaks: number[] = [];
  let fits = true;
  for (let end = count; end > 0; ) {
    const start = best[end]!.previous;
    if (lineWidth(start, end) > available + 0.5) fits = false;
    if (start > 0) breaks.push(start);
    end = start;
  }
  for (const index of breaks) {
    const br = document.createElement('br');
    br.className = 'phrase-break';
    pieces[index].before(br);
  }
  title.classList.add('is-laid-out');
  // 決めた位置以外で改行されないようにする（はみ出す行があるときは折り返しを許す）
  if (fits) title.classList.add('is-nowrap');
};

// 幅が変わったとき（画面の回転やリサイズ、一覧のページ送りで表示されたとき）に決め直す
const widths = new WeakMap<Element, number>();
const observer = new ResizeObserver((entries) => {
  for (const entry of entries) {
    const width = Math.round(entry.contentRect.width);
    if (width === 0 || widths.get(entry.target) === width) continue;
    widths.set(entry.target, width);
    layout(entry.target as HTMLElement);
  }
});
const titles = document.querySelectorAll<HTMLElement>('.phrase-title');
titles.forEach((title) => observer.observe(title));
document.fonts?.ready.then(() => titles.forEach(layout));

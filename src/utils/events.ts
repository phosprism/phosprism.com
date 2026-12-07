import type { CollectionEntry } from 'astro:content';

type EventEntry = CollectionEntry<'events'>;

/** 日本時間の日付を YYYY-MM-DD で返す（イベントの日付は日本時間で扱う） */
export const toJstDateString = (date: Date) =>
  new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Tokyo' }).format(date);

/** イベントの最終日（YYYY-MM-DD）。この日の翌日からFINISHEDになる */
export const getEventEndDate = (entry: EventEntry) =>
  toJstDateString(entry.data.endDate ?? entry.data.date);

export const isEventFinished = (entry: EventEntry, today = toJstDateString(new Date())) =>
  getEventEndDate(entry) < today;

/** 5/4、複数日なら 5/4 と –5/5 に分けて返す */
export const formatEventDate = (entry: EventEntry) => {
  const short = (date: Date) => {
    const [, month, day] = toJstDateString(date).split('-');
    return `${Number(month)}/${Number(day)}`;
  };
  const start = short(entry.data.date);
  const end = entry.data.endDate ? short(entry.data.endDate) : undefined;
  return { start, end: end && end !== start ? end : undefined };
};

/** 年ごとにまとめる。新しい年が先、年の中は日付の早い順 */
export const groupEventsByYear = (entries: EventEntry[]) => {
  const sorted = [...entries].sort((a, b) => a.data.date.getTime() - b.data.date.getTime());
  const years = new Map<number, EventEntry[]>();
  for (const entry of sorted) {
    const year = Number(toJstDateString(entry.data.date).slice(0, 4));
    years.set(year, [...(years.get(year) ?? []), entry]);
  }
  return [...years.entries()].sort(([a], [b]) => b - a);
};

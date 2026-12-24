/**
 * 图鉴数据结构（CollectionBook）：鱼/瓶子/星尘/贝壳四类已解锁集合、
 * 进度统计与序列化。纯数据，供 src/ui 图鉴界面读取。
 */

/** 图鉴类别。 */
export type BookCategory = 'fish' | 'bottle' | 'stardust' | 'shell';

/** 单条图鉴条目。 */
export interface BookEntry {
  id: string;
  name: string;
  /** 可选：附带的数值（如鱼的大小、星尘序号）。 */
  meta?: Record<string, string | number>;
}

/** 图鉴存档形状（可 JSON 序列化）。 */
export interface CollectionBookSave {
  fish: string[];
  bottle: string[];
  stardust: string[];
  shell: string[];
}

export interface CollectionBookHandle {
  /** 解锁一条条目（重复解锁幂等）。 */
  unlock: (category: BookCategory, entry: BookEntry) => void;
  /** 是否已解锁。 */
  has: (category: BookCategory, id: string) => boolean;
  /** 某类已解锁 id 列表。 */
  list: (category: BookCategory) => string[];
  /** 某类已解锁条目的完整数据。 */
  entries: (category: BookCategory) => BookEntry[];
  /** 各类计数。 */
  counts: () => Record<BookCategory, number>;
  /** 总进度（四类合计）。 */
  totalCount: () => number;
  /** 序列化。 */
  serialize: () => CollectionBookSave;
  /** 反序列化（按 id 恢复；条目名称等元数据由数据层重新供给时用 unlock）。 */
  deserialize: (save: CollectionBookSave, resolver: (category: BookCategory, id: string) => BookEntry) => void;
}

export function createCollectionBook(): CollectionBookHandle {
  // 用 Map 存 id -> BookEntry，保证名称/元数据保留
  const books: Record<BookCategory, Map<string, BookEntry>> = {
    fish: new Map(),
    bottle: new Map(),
    stardust: new Map(),
    shell: new Map(),
  };

  function unlock(category: BookCategory, entry: BookEntry): void {
    books[category].set(entry.id, entry);
  }

  function has(category: BookCategory, id: string): boolean {
    return books[category].has(id);
  }

  function list(category: BookCategory): string[] {
    return [...books[category].keys()];
  }

  function entries(category: BookCategory): BookEntry[] {
    return [...books[category].values()];
  }

  function counts(): Record<BookCategory, number> {
    return {
      fish: books.fish.size,
      bottle: books.bottle.size,
      stardust: books.stardust.size,
      shell: books.shell.size,
    };
  }

  function totalCount(): number {
    return (
      books.fish.size +
      books.bottle.size +
      books.stardust.size +
      books.shell.size
    );
  }

  function serialize(): CollectionBookSave {
    return {
      fish: [...books.fish.keys()],
      bottle: [...books.bottle.keys()],
      stardust: [...books.stardust.keys()],
      shell: [...books.shell.keys()],
    };
  }

  function deserialize(
    save: CollectionBookSave,
    resolver: (category: BookCategory, id: string) => BookEntry,
  ): void {
    for (const cat of ['fish', 'bottle', 'stardust', 'shell'] as BookCategory[]) {
      books[cat].clear();
      for (const id of save[cat] ?? []) {
        books[cat].set(id, resolver(cat, id));
      }
    }
  }

  return {
    unlock,
    has,
    list,
    entries,
    counts,
    totalCount,
    serialize,
    deserialize,
  };
}

import Link from 'next/link';
import { TABLE_PAGE_SIZE, pageCount, pageItems, pageRange } from './pagerRules';

/**
 * The one pager, under every long table (rulebook: components, "Pagination").
 *
 *   Showing 51-100 of 312 rows      First  Prev  1 ... 4 5 6 ... 12  Next  Last   Go to page [ 5 ] of 12  Go
 *
 * - The range on the left answers "have I seen all of it", which a page number
 *   alone does not.
 * - On a time-ordered log (`order="time"`, newest first) the ends read
 *   Newest / Newer / Older / Oldest, because First and Last say nothing about
 *   direction there.
 * - Links and a plain GET form, not client state: a page is a URL, so it can be
 *   bookmarked, survives a refresh and works before any script has loaded.
 * - `params` carries every other query key so paging one table keeps the sort,
 *   the filters and any second table on the page where they were.
 *
 * For a Vite or plain React app, swap `Link` for an `<a>` and keep the rest.
 */
export function Pager({
  page, total, path, param = 'page', params = {}, pageSize = TABLE_PAGE_SIZE,
  noun = 'rows', order = 'rank', anchor,
}: {
  page: number;
  /** Rows in the whole result, not on this page. */
  total: number;
  /** The page's path, for example `/windows/my-pc/sync`. */
  path: string;
  /** The query key this pager writes. Two tables on one page need two keys. */
  param?: string;
  /** The other current query params, preserved on every link. */
  params?: Record<string, string | undefined>;
  pageSize?: number;
  noun?: string;
  /** `time` for newest-first logs; `rank` for everything else. */
  order?: 'rank' | 'time';
  /** Element id to land on, so a navigation does not jump back to the top. */
  anchor?: string;
}) {
  const count = pageCount(total, pageSize);
  const { from, to } = pageRange(page, total, pageSize);
  const words = order === 'time'
    ? { first: 'Newest', prev: 'Newer', next: 'Older', last: 'Oldest' }
    : { first: 'First', prev: 'Prev', next: 'Next', last: 'Last' };

  const href = (p: number) => {
    const q = new URLSearchParams(
      Object.entries(params).filter(([k, v]) => v !== undefined && k !== param) as [string, string][],
    );
    if (p > 1) q.set(param, String(p));
    const s = q.toString();
    return `${path}${s ? `?${s}` : ''}${anchor ? `#${anchor}` : ''}`;
  };

  // A step that cannot be taken is a <span>, not a dead link: pointer-events
  // stops the mouse only, and a keyboard user could still "press" it.
  const step = (target: number, label: string, disabled: boolean, title: string) =>
    disabled ? (
      <span className="chip" data-disabled="true" aria-hidden>{label}</span>
    ) : (
      <Link href={href(target)} className="chip" title={title}>{label}</Link>
    );

  return (
    <div className="pager">
      <p className="pager-range tabular">
        {total === 0
          ? `No ${noun}`
          : `Showing ${from.toLocaleString()}-${to.toLocaleString()} of ${total.toLocaleString()} ${noun}`}
      </p>

      {count > 1 && (
        <nav className="pager-nav" aria-label={`${noun} pages`}>
          {step(1, words.first, page === 1, 'First page')}
          {step(page - 1, words.prev, page === 1, 'Previous page')}
          <span className="pager-pages">
            {pageItems(page, count).map((item, i) =>
              item === 'gap' ? (
                <span key={`gap-${i}`} className="pager-gap" aria-hidden>&hellip;</span>
              ) : (
                <Link
                  key={item}
                  href={href(item)}
                  className="chip pager-number"
                  data-active={item === page}
                  aria-current={item === page ? 'page' : undefined}
                  aria-label={`Page ${item}`}
                >
                  {item}
                </Link>
              ),
            )}
          </span>
          {step(page + 1, words.next, page === count, 'Next page')}
          {step(count, words.last, page === count, 'Last page')}

          <form action={path} method="get" className="pager-jump">
            {Object.entries(params).map(([k, v]) =>
              v !== undefined && k !== param ? <input key={k} type="hidden" name={k} value={v} /> : null,
            )}
            <label htmlFor={`${param}-jump`}>Go to page</label>
            <input
              id={`${param}-jump`}
              name={param}
              type="number"
              min={1}
              max={count}
              defaultValue={page}
              className="pager-input tabular"
              aria-label={`Page number, 1 to ${count}`}
            />
            <span className="pager-of">of {count}</span>
            <button type="submit" className="chip chip--small">Go</button>
          </form>
        </nav>
      )}
    </div>
  );
}

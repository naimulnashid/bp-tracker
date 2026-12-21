/**
 * Loading skeleton helpers (rulebook: components, "Skeleton"; ui, "States").
 *
 * A skeleton's job is that NOTHING MOVES when the data lands. So a page's
 * skeleton is the page's own markup: the real classes and grids, and the real
 * headings and fixed sentences wrapped in <SkText>, which lays them out and
 * wraps them exactly as on the page but paints them as shimmer bars. Only
 * what depends on the data is a stand-in: a figure, a legend's names, a row
 * count, sized to what the page usually shows.
 *
 * Do not size a section with one measured number: it is wrong at every width
 * but the one it was measured at. Update a skeleton in the same commit as its
 * page.
 */

/** Put one at the top of every skeleton, so a screen reader hears that the page is loading. */
export function SkStatus() {
  return <span className="sr-only" role="status">Loading</span>;
}

/** Real text, laid out as itself, painted as one shimmer bar per line. */
export function SkText({ children }: { children: React.ReactNode }) {
  return <span className="skeleton sk-text" aria-hidden>{children}</span>;
}

/** Real markup kept for its size (a paragraph, a list), shown as one shimmering block. */
export function SkMask({ children }: { children: React.ReactNode }) {
  return <div className="sk-mask" aria-hidden>{children}</div>;
}

/**
 * A plain block, for what has no text to stand on: a chart at its fixed
 * height, a logo, a figure whose digits are not known yet.
 */
export function Skeleton({
  height, width = '100%', round = false,
}: {
  height: number | string;
  width?: number | string;
  /** A circle or pill (an avatar, a chip). */
  round?: boolean;
}) {
  return <span className="skeleton sk-block" data-round={round} style={{ height, width }} aria-hidden />;
}

/**
 * A table's skeleton: the real `<table className="table">` with its real
 * header words and the usual number of rows, so the header and every row are
 * the height the real ones will be.
 *
 * `sample` is one typical row's cell texts: the bars take their widths from
 * it. Give the longest usual name, not the shortest.
 */
export function SkeletonTable({
  headers, sample, rows, numeric = [],
}: {
  headers: string[];
  sample: string[];
  /** The usual row count: the page size for a paged table. */
  rows: number;
  /** Indexes of the right-aligned columns. */
  numeric?: number[];
}) {
  // The first column is the name: it fills and truncates, as in the real table.
  const cls = (i: number) => (numeric.includes(i) ? 'num' : i === 0 ? 'cell-fill' : undefined);
  return (
    <table className="table" aria-hidden>
      <thead>
        <tr>
          {headers.map((h, i) => (
            // The sort control's own box, arrow slot included, so the header row is the real height.
            <th key={h} className={cls(i)}>
              <span className="th-sort"><SkText>{h}</SkText><span className="th-arrow" /></span>
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {Array.from({ length: rows }, (_, r) => (
          <tr key={r}>{sample.map((s, i) => <td key={i} className={cls(i)}><SkText>{s}</SkText></td>)}</tr>
        ))}
      </tbody>
    </table>
  );
}

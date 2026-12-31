import { addressOf, sourceHref, whereText } from "@/components/figures";
import { PageLink } from "@/components/page-link";
import type { Chart, Line, Point } from "@/lib/compare";
import type { FiguresResult } from "@/lib/engine";
import { figuresHref, readFigureQuery } from "@/lib/figure-query";
import { shortText } from "@/lib/format";

/** One small chart for each country, with the same axes. Every point leads to its source. */
export function OverTime({
  chart,
  names,
  measure,
  unit,
  found,
  isCut,
}: {
  chart: Chart;
  names: Map<string, string>;
  measure: string;
  unit: string;
  found: FiguresResult;
  /** Not all figures were loaded, so nothing can be called missing. */
  isCut: boolean;
}) {
  return (
    <div className="charts">
      {chart.lines.map((line) => (
        <section key={line.code} aria-label={names.get(line.code) ?? line.code}>
          <h3>{names.get(line.code) ?? line.code}</h3>
          {line.points.length > 0 ? (
            <Plot line={line} chart={chart} unit={unit} found={found} />
          ) : (
            <p className="soft">{emptyText(line, isCut)}</p>
          )}
          {line.long > 0 && <p className="soft">{countText(line.long, isCut)} for more than a year, and not in the chart.</p>}
          {line.other > 0 && <p className="soft">{countText(line.other, isCut)} in another unit, and not in the chart.</p>}
          <p>
            <PageLink href={figuresHref(readFigureQuery({ measure, place: line.code }))}>
              All figures<span className="hidden"> for {names.get(line.code) ?? line.code}</span>
            </PageLink>
          </p>
        </section>
      ))}
    </div>
  );
}

function emptyText({ long, other }: Line, isCut: boolean): string {
  if (long + other > 0) return isCut ? "Nothing that was loaded fits in a chart." : "Nothing that fits in a chart.";
  return isCut ? "Not all figures could be loaded, and none for a year was among them." : "No figure to show for a year.";
}

function countText(count: number, isCut: boolean): string {
  if (isCut) return "Some figures are";
  return count === 1 ? "One figure is" : `${count} figures are`;
}

function Plot({ line, chart, unit, found }: { line: Line; chart: Chart; unit: string; found: FiguresResult }) {
  return (
    <div className="plot">
      <span className="axis">{chart.top ? shortText(chart.top) : 0}</span>
      {/* The space around the drawing keeps the points at its edges whole. */}
      <svg width="100%" height="140" role="group" aria-label="Figures by year">
        <line x1="0" x2="100%" y1={`${chart.zero}%`} y2={`${chart.zero}%`} className="grid" />
        {chart.top && <line x1="0" x2="100%" y1="0" y2="0" className="grid" />}
        {line.joins.map(([from, to]) => (
          <line key={to.figure.id} x1={`${from.x}%`} y1={`${from.y}%`} x2={`${to.x}%`} y2={`${to.y}%`} className="join" />
        ))}
        {line.points.map((point) => (
          <Dot key={point.figure.id} point={point} unit={unit} found={found} />
        ))}
      </svg>
      {chart.bottom && <span className="axis">{shortText(chart.bottom)}</span>}
      <svg width="100%" height="18" className="axis">
        {[...new Set([chart.firstYear, chart.lastYear])].map((year) => (
          // Under the middle of the year, where its figures are.
          <text key={year} x={`${((year - chart.firstYear + 0.5) / (chart.lastYear - chart.firstYear + 1)) * 100}%`} y="13">
            {year}
          </text>
        ))}
      </svg>
    </div>
  );
}

function Dot({ point: { figure, x, y }, unit, found: { documents } }: { point: Point; unit: string; found: FiguresResult }) {
  const address = addressOf(figure.document_uuid, documents);
  if (!address) return null;
  const place = whereText(figure).toLowerCase();
  const text =
    `${figure.period}: ${shortText(figure.value)}${unit === "1" ? "" : ` ${unit}`}` +
    `, ${documents[figure.document_uuid]!.title}${place && `, ${place}`}`;
  return (
    <a href={sourceHref(address, figure.page)} aria-label={text}>
      <title>{text}</title>
      <circle cx={`${x}%`} cy={`${y}%`} r="12" className="reach" />
      <circle cx={`${x}%`} cy={`${y}%`} r="5" className="dot" />
    </a>
  );
}

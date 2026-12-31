import { type Step, STEPS, stepsOf } from "@/lib/compare";
import { shortText } from "@/lib/format";
import type { Row } from "@/lib/overview";
import world from "@/lib/world.json";

/** The newest figure of each country. The table on the same page has every value and its source. */
export function WorldMap({
  title,
  unit,
  rows,
  isCut,
}: {
  title: string;
  unit: string;
  rows: Row[];
  /** Not all figures were loaded, so nothing can be called missing. */
  isCut: boolean;
}) {
  const steps = stepsOf(rows, unit);
  const known = new Map(rows.map((row) => [row.code, row]));
  const colours = new Map(steps.flatMap((step, index) => step.codes.map((code) => [code, colour(index, steps)])));
  const [land, shown] = [[], []] as [string[], typeof world.shapes];
  for (const one of world.shapes) {
    if (one.code !== null && known.has(one.code)) shown.push(one);
    else land.push(one.path);
  }
  const drawn = new Set(shown.map((one) => one.code));
  const small = rows.filter((row) => !drawn.has(row.code));
  const isOtherUnit = rows.some((row) => !row.isDisputed && !colours.has(row.code));
  const isDisputed = rows.some((row) => row.isDisputed);
  return (
    <figure className="map">
      <svg viewBox={`-4 -4 ${world.width + 8} ${world.height + 8}`} role="img" aria-label={`World map: ${title}`}>
        <defs>
          <Stripes id="stripes" />
        </defs>
        <path d={land.join("")} className="land" />
        {shown.map(({ code, path }) => {
          const row = known.get(code!)!;
          return (
            <path key={code} d={path} className={row.isDisputed ? undefined : (colours.get(row.code) ?? "land")} fill={row.isDisputed ? "url(#stripes)" : undefined}>
              <title>{`${row.name}: ${row.bars.map((one) => `${shortText(one.figure.value)}${one.figure.unit === unit ? "" : ` ${one.figure.unit}`} (${one.figure.period})`).join(", ")}`}</title>
            </path>
          );
        })}
      </svg>
      <figcaption>
        <ul className="legend">
          {steps.map((step, index) => (
            <li key={step.from}>
              <Swatch className={colour(index, steps)} />
              {step.from === step.to ? shortText(step.from) : `${shortText(step.from)} to ${shortText(step.to)}`}
            </li>
          ))}
          {isDisputed && (
            <li>
              <Swatch fill="url(#stripes)" />
              Sources disagree
            </li>
          )}
          <li>
            <Swatch className="land" />
            {isCut ? "No figure loaded" : isOtherUnit ? "No public figure, or one in another unit" : "No public figure"}
          </li>
        </ul>
        {small.length > 0 && <p>Not on the map: {small.map((row) => row.name).join(", ")}.</p>}
        <p>Borders from Natural Earth, simplified. They are no statement about any territory.</p>
      </figcaption>
    </figure>
  );
}

/** With few steps the darker ones, which stand out from the land without a figure. */
const colour = (index: number, steps: Step[]) => `step-${STEPS - steps.length + index + 1}`;

function Swatch(look: { className?: string; fill?: string }) {
  return (
    <svg width="16" height="16" aria-hidden="true">
      <rect width="16" height="16" rx="2" {...look} />
    </svg>
  );
}

function Stripes({ id }: { id: string }) {
  return (
    <pattern id={id} width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <rect width="8" height="8" className="stripe-back" />
      <rect width="4" height="8" className="stripe" />
    </pattern>
  );
}

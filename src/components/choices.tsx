import { numberText } from "@/lib/format";

const SHOWN = 8;

export interface Choice {
  key: string | number;
  label: string;
  /** Null if the engine did not say. */
  count: number | null;
  isChosen: boolean;
}

/** One filter of a form, as boxes to tick. It needs no script. */
export function Choices({
  name,
  title,
  unit,
  values,
}: {
  name: string;
  title: string;
  /** What is counted, for one and for more. */
  unit: [string, string];
  values: Choice[];
}) {
  if (values.length === 0) return null;
  const first = values.slice(0, SHOWN);
  const rest = values.slice(SHOWN);
  const boxes = (some: Choice[]) =>
    some.map((value) => (
      <label key={value.key} className="choice">
        <input type="checkbox" name={name} value={value.key} defaultChecked={value.isChosen} />
        <span>{value.label}</span>
        {value.count !== null && (
          <span className="count">
            {numberText(value.count)}
            <span className="hidden"> {value.count === 1 ? unit[0] : unit[1]}</span>
          </span>
        )}
      </label>
    ));
  return (
    <fieldset>
      <legend>{title}</legend>
      {boxes(first)}
      {rest.length > 0 && (
        <details open={rest.some((value) => value.isChosen)}>
          <summary>
            {rest.length} more<span className="hidden"> in {title}</span>
          </summary>
          {boxes(rest)}
        </details>
      )}
    </fieldset>
  );
}

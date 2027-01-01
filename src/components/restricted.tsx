import type { FiguresResult } from "@/lib/engine";

export function Restricted() {
  return <span className="restricted">Restricted</span>;
}

/** For pages with many figures, where not every value can carry the word. */
export function RestrictedNote({ documents }: Pick<FiguresResult, "documents">) {
  const count = Object.values(documents).filter((one) => one.is_restricted).length;
  return count === 0 ? null : (
    <p className="warning">
      This page also uses {count === 1 ? "a restricted document" : `${count} restricted documents`}. Others may see
      less here, so check the sources before you pass anything on.
    </p>
  );
}

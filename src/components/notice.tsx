import type { ReactNode } from "react";

export function Notice({ title, isPage, children }: { title: string; isPage?: boolean; children: ReactNode }) {
  return (
    <div className="notice">
      {isPage ? <h1>{title}</h1> : <h2>{title}</h2>}
      {children}
    </div>
  );
}

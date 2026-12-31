"use client";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <div className="notice">
      <h1>Something went wrong</h1>
      <p>It is our mistake, not yours.</p>
      <button type="button" onClick={reset}>
        Try again
      </button>
    </div>
  );
}

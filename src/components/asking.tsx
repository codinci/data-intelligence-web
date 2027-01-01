"use client";

import { type ReactNode, useEffect, useState } from "react";

/** The field and its button. Says that the answer is on its way, which takes a model many seconds. */
export function Asking({ children }: { children: ReactNode }) {
  const [isSent, setIsSent] = useState(false);
  useEffect(() => {
    // With "back", a browser can show the page as it was left.
    const reset = () => setIsSent(false);
    window.addEventListener("pageshow", reset);
    return () => window.removeEventListener("pageshow", reset);
  }, []);
  return (
    <>
      <div>
        {children}
        <button
          type="submit"
          onClick={(event) => {
            // Not disabled before the browser has sent the form, or it would not send it.
            const form = event.currentTarget.form;
            if (form?.checkValidity()) setTimeout(() => setIsSent(true));
          }}
          disabled={isSent}
        >
          Ask
        </button>
      </div>
      <p role="status" className="soft">
        {isSent && (
          <>
            Reading the reports. This can take a minute.
            <span className="busy" />
          </>
        )}
      </p>
    </>
  );
}

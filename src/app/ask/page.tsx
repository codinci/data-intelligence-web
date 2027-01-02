import type { Metadata } from "next";

import { Scope } from "@/components/account";
import { Asking } from "@/components/asking";
import { sourceHref } from "@/components/figures";
import { Notice } from "@/components/notice";
import { PageLink } from "@/components/page-link";
import { Restricted } from "@/components/restricted";
import { type Answer, type AnswerSource, askQuestion } from "@/lib/engine";
import { placeText } from "@/lib/format";
import { MAX_QUESTION, MIN_QUESTION, type Params, readQuestion, readSearch, searchHref } from "@/lib/query";

// An answer costs a model many seconds, so no search engine should ask for one.
export const metadata: Metadata = { title: "Ask", robots: { index: false, follow: false } };

export default async function AskPage({ searchParams }: { searchParams: Promise<Params> }) {
  const { question, isShort } = readQuestion(await searchParams);
  const answer = question && !isShort ?await askQuestion(question) : undefined;
  return (
    <div className="answer">
      <h1>Ask the reports</h1>
      <p className="intro">
        A language model on this server looks for the sentence that answers your question, in the passages that fit
        it best. You get the words of the report, and not those of the model.
      </p>
      <Scope />
      <form action="/ask" method="get" className="ask" key={question}>
        <label htmlFor="q">Your question</label>
        <Asking>
          <input
            id="q"
            name="q"
            type="text"
            defaultValue={question}
            minLength={MIN_QUESTION}
            maxLength={MAX_QUESTION}
            required
            autoComplete="off"
            aria-invalid={isShort || undefined}
            aria-describedby={isShort ? "short" : undefined}
          />
        </Asking>
        {isShort && (
          <p id="short" role="alert" className="warning">
            A question needs at least {MIN_QUESTION} characters.
          </p>
        )}
      </form>
      {answer === undefined ? <Hints /> : <Outcome question={question} answer={answer} />}
    </div>
  );
}

function Hints() {
  return (
    <section aria-labelledby="hints">
      <h2 id="hints">What works best</h2>
      <p className="soft">
        One question about one fact, with the place and the year, such as “What was the forest area of Ireland in
        2022?”
      </p>
    </section>
  );
}

function Outcome({ question, answer }: { question: string; answer: Answer | "busy" | null }) {
  const search = <PageLink href={searchHref({ ...readSearch({}), q: question })}>Search for these words</PageLink>;
  if (answer === "busy") {
    return (
      <Notice title="Somebody else’s question is being answered">
        <p>The model answers one question at a time. Ask again in a minute.</p>
      </Notice>
    );
  }
  if (answer === null) {
    return (
      <Notice title="There are no answers at the moment">
        <p>The model does not reply, or a document changed while it was reading. Try again in a minute.</p>
        <p>{search}</p>
      </Notice>
    );
  }
  if (answer.status !== "answered") {
    return (
      <>
        <Notice title={answer.status === "insufficient" ? "The reports do not seem to say" : "No answer that holds"}>
          <p>
            {answer.status === "insufficient"
              ? "The model found no answer in the passages that fit your question best. Another part of a report may still have one."
              : "What the model chose does not fit the passages that it read, so it is not shown."}
          </p>
          <p>{search}</p>
        </Notice>
        {answer.sources.length > 0 && <Read answer={answer} />}
      </>
    );
  }
  return (
    <>
      <section aria-labelledby="answer">
        <h2 id="answer">What the reports say</h2>
        {answer.statements.map((statement, index) => {
          const source = answer.sources[statement.source];
          return (
            source && (
              <div key={index}>
                <ul className="passages" aria-label="Source">
                  <li>
                    <Place source={source} />
                    <div>
                      <blockquote className={source.row_start === null ? "quote" : "quote rows"}>
                        {statement.quote}
                      </blockquote>
                      <Document source={source} />
                    </div>
                  </li>
                </ul>
              </div>
            )
          );
        })}
        <p className="warning">
          A model ({answer.model}) chose this, and can be wrong. Check that it answers your question.
        </p>
      </section>
      <Read answer={answer} />
    </>
  );
}

function Read({ answer }: { answer: Answer }) {
  return (
    <section aria-labelledby="read">
      <h2 id="read">What the model read</h2>
      <ul className="passages">
        {answer.sources.map((source, index) => (
          <li key={index}>
            <Place source={source} />
            <Document source={source} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function addressOf(source: AnswerSource): string {
  return `/documents/${source.bundle}/${source.document_uuid}`;
}

function Place({ source }: { source: AnswerSource }) {
  // All of them, because a number of the answer can be in any.
  const heading = source.headings.join(" › ");
  return (
    <p className="place">
      <a href={sourceHref(addressOf(source), source.page)}>{placeText(source) || "The file"}</a>
      {heading && <span>{heading}</span>}
    </p>
  );
}

function Document({ source }: { source: AnswerSource }) {
  return (
    <div>
      <p>
        <PageLink href={addressOf(source)}>{source.title}</PageLink>{" "}
        {source.is_restricted && <Restricted />}
      </p>
      {source.is_doubtful && <p className="warning">Read by machine with some doubt, and not checked yet.</p>}
    </div>
  );
}

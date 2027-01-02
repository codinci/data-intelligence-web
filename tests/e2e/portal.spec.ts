import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

const REPORT = "/documents/research_report/7f1c0000-0000-4000-8000-000000000001";
const results = (page: Page) => page.getByRole("article");

test.describe("every view", () => {
  for (const [name, address] of Object.entries({
    "all documents": "/",
    results: "/?q=tree&country=KE",
    "no results": "/?q=nothing",
    "no answer": "/?q=down",
    document: REPORT,
    figures: "/figures",
    "no figures": "/figures?from=1998",
    "figures that do not load": "/figures?from=1999",
    overview: "/overview",
    "overview that does not load": "/overview?domain=down",
    comparison: "/compare?measure=test.trees.number&country=KE&country=UG&country=TZ",
    "comparison without figures": "/compare?measure=test.trees.none",
    "comparison that does not load": "/compare?measure=test.trees.down",
    "document that does not load": REPORT.replace(/1$/, "3"),
    question: "/ask",
    answer: "/ask?q=How+many+trees",
    "no answer in the reports": "/ask?q=something+unknown",
    "answer that does not hold": "/ask?q=something+invented",
    "model away": "/ask?q=down",
    "model busy": "/ask?q=busy",
    "question too short": "/ask?q=++a",
    "signed out": "/session?out",
    "signing in failed": "/session?failed",
    "not found": "/documents/dataset/7f1c0000-0000-4000-8000-000000000009",
  })) {
    for (const colorScheme of ["light", "dark"] as const) {
      test(`${name}, ${colorScheme}: accessible, no scrolling sideways, no errors`, async ({ page }) => {
        const problems: string[] = [];
        page.on("pageerror", (error) => problems.push(error.message));
        page.on("console", (message) => {
          // The browser reports the 404 of the page itself.
          if (message.type() === "error" && !message.text().includes("status of 404")) problems.push(message.text());
        });
        await page.emulateMedia({ colorScheme });
        await page.goto(address);
        await expect(page.getByRole("heading").first()).toBeVisible();
        for (const width of [1280, 320]) {
          await page.setViewportSize({ width, height: 800 });
          const { violations } = await new AxeBuilder({ page }).analyze();
          expect(violations.map((one) => `${one.id}: ${one.nodes.map((node) => node.html).join()}`)).toEqual([]);
          const inner = await page.evaluate(() => document.documentElement.scrollWidth);
          expect(inner).toBeLessThanOrEqual(width);
        }
        expect(problems).toEqual([]);
      });
    }
  }
});

test("search, filter and open a document with the keyboard alone", async ({ page }) => {
  await page.goto("/");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Skip to the content" })).toBeFocused();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("searchbox")).toBeFocused();
  await page.keyboard.type("tree");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL("/?q=tree");
  await expect(results(page)).toHaveCount(3);

  await page.getByRole("checkbox", { name: /^Uganda/ }).focus();
  await page.keyboard.press("Space");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL("/?q=tree&country=UG");
  await expect(results(page)).toHaveCount(1);

  await page.getByRole("link", { name: "Remove Uganda" }).focus();
  await page.keyboard.press("Enter");
  await expect(results(page)).toHaveCount(3);
  // The box has to follow the address.
  await expect(page.getByRole("checkbox", { name: /^Uganda/ })).not.toBeChecked();

  await page.getByRole("link", { name: "Made-up report on trees" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Made-up report on trees");
});

test.describe("without scripts", () => {
  test.use({ javaScriptEnabled: false });

  test("everything still works", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("searchbox").fill("tree");
    await page.getByRole("checkbox", { name: /^Uganda/ }).check();
    await page.getByRole("button", { name: "Apply filters" }).click();
    await expect(page).toHaveURL("/?q=tree&country=UG");
    await page.getByRole("link", { name: "Made-up table" }).waitFor();
    await page.goto(REPORT);
    await expect(page.getByRole("link", { name: /Open the file/ })).toBeVisible();
    await page.goto("/ask");
    await page.getByLabel("Your question").fill("How many trees?");
    await page.getByRole("button", { name: "Ask" }).click();
    await expect(page.getByText("In all, <b>1,234</b> trees stand here.")).toBeVisible();
  });
});

test("a passage says where it stands, and stays text", async ({ page }) => {
  await page.goto("/?q=tree");
  const passages = results(page).first().getByRole("listitem");
  await expect(passages.nth(0)).toContainText("Page 9");
  await expect(passages.nth(0)).toContainText("Results");
  await expect(passages.nth(0).locator("mark")).toHaveText("tree");
  await expect(passages.nth(1)).toContainText("Rows 1–3");
  await expect(passages.nth(1)).toContainText("<script>document.title='broken'</script> | tree | <b>1</b>");
  await expect(page).toHaveTitle("“tree” – NuruIQ");
});

test("an answer shows the quote, and where it stands", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Ask", exact: true }).click();
  await page.getByLabel("Your question").fill("How many trees are there?");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL("/ask?q=How+many+trees+are+there%3F");
  await expect(page.getByLabel("Your question")).toHaveValue("How many trees are there?");
  await expect(page.getByText("In all, <b>1,234</b> trees stand here.")).toBeVisible();
  const source = page.getByRole("list", { name: "Source" }).first();
  // A document could hold anything, so it stays text.
  await expect(source).toContainText("In all, <b>1,234</b> trees stand here.");
  await expect(source).toContainText("Page 9");
  await expect(source).toContainText("2022 › Results");
  await expect(page.getByText("A model (made-up:1b) chose this")).toBeVisible();
  await expect(source.getByRole("link", { name: "Page 9" })).toHaveAttribute("href", `${REPORT}/source?page=9`);
  await source.getByRole("link", { name: "Made-up report on trees" }).click();
  await expect(page).toHaveURL(REPORT);
});

test("while the model reads, the page says so", async ({ page }) => {
  await page.goto("/ask");
  // With 204, a browser stays where it is, as it does until an answer comes.
  await page.route("**/ask?q=*", (route) => route.fulfill({ status: 204 }));
  const button = page.getByRole("button", { name: "Ask" });
  await button.click();
  // Without a question, nothing is sent.
  await expect(button).toBeEnabled();
  await page.getByLabel("Your question").fill("How many trees are there?");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("status")).toContainText("Reading the reports");
  await expect(button).toBeDisabled();
});

test("a question that is too short is not swallowed", async ({ page }) => {
  await page.goto("/ask");
  await page.getByLabel("Your question").fill("  a");
  await page.keyboard.press("Enter");
  await expect(page.getByText("at least 3 characters")).toBeVisible();
  await expect(page.getByLabel("Your question")).toHaveValue("a");
});

test("without an answer, the page says why and leads to the search", async ({ page }) => {
  await page.goto("/ask?q=something+unknown");
  await expect(page.getByRole("heading", { name: "The reports do not seem to say" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "What the model read" })).toBeVisible();
  await page.goto("/ask?q=something+invented");
  await expect(page.getByText("so it is not shown")).toBeVisible();
  await page.goto("/ask?q=busy");
  await expect(page.getByText("one question at a time")).toBeVisible();
  await page.goto("/ask?q=down");
  await page.getByRole("link", { name: "Search for these words" }).click();
  await expect(page).toHaveURL("/?q=down");
});

test("what is uncertain is said", async ({ page }) => {
  await page.goto("/");
  await expect(results(page).nth(1)).toContainText("not checked yet");
  await expect(results(page).nth(1)).toContainText("Only the beginning");
  await expect(results(page).nth(1)).toContainText("4 countries");
  await expect(results(page).first()).not.toContainText("not checked yet");
});

test("choices that the engine did not count or take are not given a number or dropped in silence", async ({ page }) => {
  await page.goto("/?country=XX");
  await expect(page.getByRole("checkbox", { name: "XX", exact: true })).toBeChecked();
  const years = Array.from({ length: 51 }, (_, i) => `year=${1970 + i}`).join("&");
  await page.goto(`/?${years}`);
  await expect(page.getByText("Only the first 50 were used")).toBeVisible();
});

test("pages of results", async ({ page }) => {
  await page.goto("/?q=many&sort=newest");
  await page.getByRole("link", { name: "Next" }).click();
  await expect(page).toHaveURL("/?q=many&sort=newest&page=2");
  await page.getByRole("link", { name: "Next" }).click();
  await expect(page.getByText("Page 3 of 3")).toBeVisible();
  await expect(page.getByRole("link", { name: "Next" })).toHaveCount(0);
  await page.goto("/?q=many&page=9");
  await expect(page.getByText(/^Page 9/)).toHaveCount(0);
  await page.getByRole("link", { name: "Go to the first page" }).click();
  await expect(page).toHaveURL("/?q=many");
});

test("figures lead to the page they stand on", async ({ page, request }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Figures" }).click();
  const [numbers, height] = [page.getByRole("table").nth(0), page.getByRole("table").nth(1)];
  await expect(numbers).toContainText("Number of trees");
  const first = numbers.getByRole("row").nth(1);
  await expect(first).toContainText("1,234,567.50 trees");
  await expect(first).toContainText("<b>1,234,567.50</b>");
  await expect(first).toContainText("read by machine");
  await expect(first).toContainText("Another document says −3 trees: Made-up table, row 4");
  await expect(numbers.getByRole("row").nth(2)).toContainText("checked by a person");
  await expect(height.getByRole("row").nth(1)).toContainText("Kenya the document’s country");
  await expect(height.getByRole("row").nth(2)).toContainText("Place not stated");
  await expect(height).toContainText("Period not stated");

  const source = await first.getByRole("link", { name: "Page 9" }).getAttribute("href");
  const answer = await request.get(source!, { maxRedirects: 0 });
  expect(answer.status()).toBe(307);
  expect(answer.headers().location).toBe("http://127.0.0.1:4100/system/files/trees.pdf#page=9");
  // A document that is not public leads to its own page, which says so.
  const hidden = await request.get("/documents/dataset/7f1c0000-0000-4000-8000-000000000008/source?page=1");
  expect(hidden.status()).toBe(404);

  await first.getByRole("link", { name: "Made-up report on trees" }).click();
  await expect(page).toHaveURL(REPORT);
  await expect(page.getByRole("table").first()).toContainText("1,234,567.50 trees");
});

test("figures are filtered, and every page has an address", async ({ page }) => {
  await page.goto("/figures");
  await page.getByRole("checkbox", { name: /^Uganda/ }).check();
  await page.getByRole("textbox", { name: "To" }).fill("2010");
  await page.getByRole("textbox", { name: "From" }).fill("2020");
  await page.getByRole("button", { name: "Apply filters" }).click();
  await expect(page.getByRole("table")).toHaveCount(1);
  await expect(page.getByRole("link", { name: "Remove From 2010" })).toBeVisible();
  await page.getByRole("link", { name: "Remove Uganda" }).click();
  await expect(page).toHaveURL("/figures?from=2010&to=2020");
  await expect(page.getByRole("table")).toHaveCount(2);

  await page.goto("/figures?to=2001");
  await page.getByRole("link", { name: "Next" }).click();
  await expect(page.getByText("Page 2 of 3")).toBeVisible();
  await page.goto("/figures?to=2001&page=9");
  await expect(page.getByText("There are fewer pages than that")).toBeVisible();
});

test("the overview compares countries, and hides no contradiction", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Overview" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Trees and shrubs");
  const rows = page.getByRole("table").getByRole("row");
  await expect(rows.nth(1)).toContainText("Kenya");
  await expect(rows.nth(1)).toContainText("Sources disagree");
  await expect(rows.nth(1)).toContainText("1,234,568");
  await expect(rows.nth(1)).toContainText("read by machine");
  await expect(rows.nth(2)).toContainText("900,000");
  await expect(rows.nth(4)).toContainText("−3");
  await expect(rows.nth(2).getByRole("link", { name: "2022, row 5" })).toHaveAttribute(
    "href",
    "/documents/dataset/7f1c0000-0000-4000-8000-000000000002/source",
  );
  await expect(page.getByText("Shrubs: Number of shrubs")).toBeVisible();

  await page.getByRole("link", { name: "Kenya" }).click();
  await expect(page).toHaveURL("/figures?measure=test.trees.number&place=KE");
  await page.goto("/overview");
  await page.getByRole("link", { name: "Heights" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Heights");
  await expect(page.getByRole("link", { name: "Without an overview" })).toHaveCount(0);

  // What was not loaded may still exist.
  await page.goto("/overview?domain=large");
  await expect(page.getByText("There are 5,001 of these figures")).toBeVisible();
  await expect(page.getByRole("heading", { name: "No figure loaded" })).toBeVisible();
  await expect(page.getByText("No figure to show")).toHaveCount(0);
  await page.goto("/overview?domain=down");
  await expect(page.getByRole("link", { name: "Try again" })).toHaveAttribute("href", "/overview?domain=down");
});

test("countries are compared on a map and over time", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Compare" }).click();
  const map = page.getByRole("img", { name: "World map: Number of trees" });
  await expect(map).toBeVisible();
  await expect(map.locator("path", { hasText: "Uganda: −3 (2022)" })).toHaveClass("step-4");
  // The map does not choose between two sources.
  await expect(map.locator("path", { hasText: "Kenya: 1,234,568 (2022), 900,000 (2022)" })).not.toHaveClass(/step/);
  await expect(page.getByRole("listitem").filter({ hasText: "Sources disagree" })).toBeVisible();

  await page.getByRole("checkbox", { name: "Uganda" }).check();
  await page.getByRole("button", { name: /^Compare the chosen/ }).click();
  await expect(page).toHaveURL("/compare?measure=test.trees.number&country=UG");
  await expect(page.getByRole("checkbox", { name: "Uganda" })).toBeChecked();
  const point = page.getByRole("region", { name: "Uganda" }).getByRole("link", { name: /^2022/ });
  await expect(point).toHaveAccessibleName("2022: −3 trees, Made-up table, row 4");
  await expect(point).toHaveAttribute("href", "/documents/dataset/7f1c0000-0000-4000-8000-000000000002/source");

  await page.goto("/compare?measure=test.trees.number&country=UG&country=TZ");
  await expect(page.getByRole("region", { name: "Tanzania" })).toContainText("No figure to show for a year.");
  // What was not loaded may still exist.
  await page.goto("/compare?measure=test.trees.number&country=UG&country=ML");
  await expect(page.getByRole("region", { name: "Mali" })).toContainText("Not all figures could be loaded");
  await page.goto("/compare?measure=test.trees.number&country=UG&country=RW");
  await expect(page.getByText("No figure to show, or one in another unit")).toBeVisible();
  const rwanda = page.getByRole("region", { name: "Rwanda" });
  await expect(rwanda).toContainText("Nothing that was loaded fits in a chart.");
  await expect(rwanda).toContainText("Some figures are in another unit");
  await page.goto("/compare?measure=test.trees.number&country=UG&country=TZ");

  await page.getByRole("combobox", { name: "Measure" }).selectOption({ label: "Trees: Height" });
  await page.getByRole("button", { name: "Show" }).click();
  await expect(page).toHaveURL("/compare?measure=test.trees.height&country=UG");
  await expect(page.getByRole("img", { name: "World map: Height" })).toBeVisible();
  await expect(page.getByText("No figure to show for a year")).toBeVisible();
});

test("figures can be taken into a spreadsheet, which runs nothing", async ({ page, request }) => {
  await page.goto("/figures?place=UG");
  const address = await page.getByRole("link", { name: "Download as CSV" }).getAttribute("href");
  const answer = await request.get(address!);
  expect(answer.headers()["content-type"]).toBe("text/csv; charset=utf-8");
  const lines = (await answer.text()).trim().split("\r\n");
  expect(lines).toHaveLength(2);
  expect(lines[1]).toContain("Trees,Number of trees,-3,trees,Uganda,UG,2022,");
  expect(lines[1]).toContain(
    "Made-up table,http://127.0.0.1:3000/documents/dataset/7f1c0000-0000-4000-8000-000000000002,public,,,4,'=1+1,person,",
  );
  expect((await request.get("/figures.csv?from=1999")).status()).toBe(503);
  const many = Array.from({ length: 51 }, (_, i) => `measure=a.b.c${i}`).join("&");
  expect((await request.get(`/figures.csv?${many}`)).status()).toBe(400);
});

test("a document leads to its file and its source", async ({ page }) => {
  await page.goto(REPORT);
  await expect(page.getByRole("link", { name: /Open the file/ })).toHaveAttribute(
    "href",
    "http://127.0.0.1:4100/system/files/trees.pdf",
  );
  await expect(page.getByRole("link", { name: "Where it was published" })).toHaveAttribute(
    "href",
    "https://example.org/trees",
  );
  await expect(page.getByText("With <b>two</b> paragraphs.")).toBeVisible();
});

test("restricted and unknown documents get the same answer", async ({ request }) => {
  const [first, second] = await Promise.all(
    ["dataset/7f1c0000-0000-4000-8000-000000000008", "nothing/x"].map((path) => request.get(`/documents/${path}`)),
  );
  expect([first!.status(), second!.status()]).toEqual([404, 404]);
  expect(await first!.text()).toContain("or you may not see it");
});

test("the key stays on the server", async ({ page }) => {
  const seen: string[] = [];
  page.on("response", async (response) => seen.push(await response.text().catch(() => "")));
  await page.goto("/?q=tree", { waitUntil: "networkidle" });
  expect(seen.length).toBeGreaterThan(3);
  for (const text of seen) {
    expect(text).not.toContain("a-secret-only-for-tests");
    expect(text).not.toContain("PORTAL_SECRET");
  }
});

test("only scripts of our own run", async ({ request }) => {
  const policy = (await request.get("/")).headers()["content-security-policy"];
  expect(policy).toMatch(/script-src 'self' 'nonce-[^']+' 'strict-dynamic';/);
  expect(policy).not.toContain("unsafe");
});

test.describe("signed in", () => {
  // One after another, because they share who comes next.
  test.describe.configure({ mode: "serial" });
  const CMS = "http://127.0.0.1:4100";
  const MINE = REPORT.replace(/1$/, "4");
  const signIn = async (page: Page, name: string, address = "/") => {
    await page.request.get(`${CMS}/next?name=${name}`);
    await page.goto(address);
    await page.getByRole("banner").getByRole("link", { name: "Sign in" }).click();
  };

  test("people see what they may, and are told what is restricted", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByText("Restricted")).toHaveCount(0);
    await signIn(page, "ada", "/?q=tree&sort=newest");
    // Back where they were.
    await expect(page).toHaveURL("/?q=tree&sort=newest");
    await expect(page.getByRole("banner")).toContainText("Ada");
    await expect(page.getByText("your own restricted ones")).toBeVisible();
    await expect(results(page)).toHaveCount(4);
    await expect(results(page).first()).toContainText("Restricted");
    await expect(results(page).nth(1)).not.toContainText("Restricted");

    await results(page).first().getByRole("link").click();
    await expect(page).toHaveURL(MINE);
    await expect(page.getByText("Restricted", { exact: true }).first()).toBeVisible();
    // Its file needs the session of the CMS too.
    await expect(page.getByRole("link", { name: "sign in there" })).toHaveAttribute("href", /\/user\/login$/);
    await page.goto("/figures?place=TZ");
    await expect(page.getByRole("table")).toContainText("42 trees");
    await expect(page.getByRole("table").getByText("Restricted", { exact: true })).toBeVisible();
    await expect(page.getByText("This page also uses a restricted document")).toBeVisible();
    for (const address of ["/overview", "/compare?measure=test.trees.number&country=TZ"]) {
      await page.goto(address);
      await expect(page.getByText("This page also uses a restricted document")).toBeVisible();
    }
    await page.goto("/ask?q=How+many+trees");
    await expect(page.getByRole("list", { name: "Source" }).last()).toContainText("Restricted");
    const table = await (await page.request.get("/figures.csv?place=TZ")).text();
    expect(table).toContain(`${MINE},restricted,`);
    // Published ones only, also of one's own.
    expect((await page.request.get(REPORT.replace(/1$/, "6"))).status()).toBe(404);
  });

  test("every view stays accessible", async ({ page }) => {
    await signIn(page, "ada");
    for (const address of ["/", MINE, "/figures", "/ask?q=How+many+trees", "/session"]) {
      await page.goto(address);
      for (const width of [1280, 320]) {
        await page.setViewportSize({ width, height: 800 });
        const { violations } = await new AxeBuilder({ page }).analyze();
        expect(violations.map((one) => one.id)).toEqual([]);
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      }
    }
  });

  test("a reviewer sees all, and nobody's page is kept", async ({ page }) => {
    await signIn(page, "eve");
    await expect(page.getByText("all restricted ones")).toBeVisible();
    await expect(results(page)).toHaveCount(5);
    for (const address of ["/", "/figures", "/figures.csv", MINE]) {
      const answer = await page.request.get(address);
      expect(answer.headers()["cache-control"]).toContain("no-store");
      expect(await answer.text()).not.toMatch(/token-|pass-all/);
    }
    const [cookie] = await page.context().cookies();
    expect(cookie).toMatchObject({ httpOnly: true, sameSite: "Lax", name: "nuruiq-session" });
    expect(await page.context().cookies()).toHaveLength(1);
  });

  test("signing out ends the token", async ({ page, request }) => {
    await signIn(page, "ada");
    const [cookie] = await page.context().cookies();
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("You are signed out of the portal");
    await expect(page.getByRole("link", { name: "sign out of the CMS" })).toHaveAttribute("href", `${CMS}/user/logout`);
    expect(await page.context().cookies()).toHaveLength(0);
    await page.goto("/");
    await expect(results(page)).toHaveCount(3);
    expect((await page.request.get(MINE)).status()).toBe(404);
    // Also for somebody who has a copy of it.
    const old = await request.get("/", { headers: { Cookie: `nuruiq-session=${cookie!.value}` } });
    expect(old.url()).toContain("/session?to=%2F");
  });

  test("a session that has ended does not look as if things were gone", async ({ page }) => {
    await signIn(page, "ada");
    await page.request.get(`${CMS}/end-all`);
    // Also while going from page to page.
    await page.getByRole("link", { name: "Figures" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("You are not signed in any more");
    await page.getByRole("link", { name: "Sign in again" }).click();
    await expect(page).toHaveURL("/figures");
    await expect(page.getByRole("banner")).toContainText("Ada");
    await page.request.get(`${CMS}/end-all`);
    for (const address of ["/figures.csv", `${MINE}/source`, "/overview", MINE]) {
      const answer = await page.request.get(address);
      expect(answer.url()).toContain(`/session?to=${encodeURIComponent(address)}`);
    }
    await page.goto("/");
    await page.getByRole("main").getByRole("button", { name: "Sign out" }).click();
    await page.goto("/");
    await expect(results(page)).toHaveCount(3);
  });

  test("if the account cannot be checked, the portal says so", async ({ page }) => {
    await signIn(page, "down", "/figures");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Your account cannot be checked at the moment");
    await expect(page.getByRole("link", { name: "Try again" })).toHaveAttribute("href", "/figures");
  });

  test("a code that this browser did not ask for is refused", async ({ page, request }) => {
    for (const address of ["/signed-in", "/signed-in?code=x&state=y", "/signed-in?code=x&state=", "/signed-in?error=access_denied"]) {
      const answer = await request.get(address);
      expect(answer.url()).toContain("/session?failed");
      expect(await answer.text()).toContain("Signing in did not work");
    }
    // The right state with the code of somebody else.
    await page.request.get("/sign-in", { maxRedirects: 0 });
    const [started] = await page.context().cookies();
    const { state } = JSON.parse(decodeURIComponent(started!.value)) as { state: string };
    const other = await request.get("/sign-in", { maxRedirects: 0 });
    const theirs = await request.get(other.headers().location!, { maxRedirects: 0 });
    const code = new URL(theirs.headers().location!).searchParams.get("code");
    const answer = await page.request.get(`/signed-in?code=${code}&state=${state}`);
    expect(answer.url()).toContain("/session?failed");
  });

  test("signing in leads back only into the portal", async ({ page }) => {
    await page.request.get(`${CMS}/next?name=ada`);
    for (const to of ["//other.example", "/\\other.example", "https://other.example", "/.//other.example", "javascript:alert(1)"]) {
      await page.goto(`/sign-in?to=${encodeURIComponent(to)}`);
      await expect(page).toHaveURL("http://127.0.0.1:3000/");
    }
  });

  test("it works without scripts", async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false, baseURL: "http://127.0.0.1:3000" });
    const page = await context.newPage();
    await signIn(page, "ada", "/figures?place=TZ");
    await expect(page).toHaveURL("/figures?place=TZ");
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page.getByText("You are signed out")).toBeVisible();
    await context.close();
  });
});

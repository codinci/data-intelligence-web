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
    "document that does not load": REPORT.replace(/1$/, "3"),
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

test("a document leads to its file and its source", async ({ page }) => {
  await page.goto(REPORT);
  await expect(page.getByRole("link", { name: /Open the file/ })).toHaveAttribute(
    "href",
    "http://cms.example.org/system/files/trees.pdf",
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
  expect(await first!.text()).toContain("or it is not public");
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

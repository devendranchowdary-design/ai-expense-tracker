import test from "node:test";
import assert from "node:assert/strict";
import {
  computeBudgetStatus,
  computeSummary,
  createExpense,
  deleteExpense,
  filterExpenses,
  inferCategoryLocally,
  updateExpense,
} from "../src/core/expenses.js";
import {
  buildGeminiEndpoint,
  extractGeminiText,
  generateSpendingInsights,
  suggestExpenseCategory,
} from "../src/core/gemini.js";

test("CRUD operations create, read/filter, update, and delete expenses", () => {
  let list = [];
  list = createExpense(
    list,
    { title: "Coffee", amount: 5.25, category: "Food & Dining", date: "2026-12-01", notes: "Morning latte" },
    "id_1"
  );
  list = createExpense(
    list,
    { title: "Metro Ticket", amount: 18.0, category: "Transport", date: "2026-12-03" },
    "id_2"
  );
  assert.equal(list.length, 2);

  // Read / filter
  const foodOnly = filterExpenses(list, { category: "Food & Dining" });
  assert.equal(foodOnly.length, 1);
  assert.equal(foodOnly[0].title, "Coffee");

  const sortedAsc = filterExpenses(list, { sort: "amount-asc" });
  assert.deepEqual(sortedAsc.map((e) => e.id), ["id_1", "id_2"]);

  // Update
  list = updateExpense(list, "id_1", { amount: 6.5, notes: "Latte + bagel" });
  assert.equal(list.find((e) => e.id === "id_1").amount, 6.5);
  assert.equal(list.find((e) => e.id === "id_1").notes, "Latte + bagel");

  // Delete
  list = deleteExpense(list, "id_2");
  assert.equal(list.length, 1);
  assert.equal(list[0].id, "id_1");
});

test("computeSummary aggregates total, average, and category shares", () => {
  const summary = computeSummary([
    { title: "A", amount: 30, category: "Food & Dining", date: "2026-12-01" },
    { title: "B", amount: 70, category: "Education", date: "2026-12-02" },
  ]);
  assert.equal(summary.total, 100);
  assert.equal(summary.count, 2);
  assert.equal(summary.average, 50);
  assert.equal(summary.topCategory, "Education");
  assert.equal(summary.categories[0].share, 70);
});

test("inferCategoryLocally provides offline keyword fallback", () => {
  assert.equal(inferCategoryLocally("Campus Pizza"), "Food & Dining");
  assert.equal(inferCategoryLocally("Uber Ride"), "Transport");
  assert.equal(inferCategoryLocally("Random Item"), "Other");
});

test("Gemini helpers format requests and parse responses safely", async () => {
  assert.match(buildGeminiEndpoint("gemini-2.5-flash"), /models\/gemini-2\.5-flash:generateContent$/);
  assert.equal(extractGeminiText({ candidates: [{ content: { parts: [{ text: "Transport" }] } }] }), "Transport");

  const mockFetch = async () => ({
    ok: true,
    json: async () => ({
      candidates: [{ content: { parts: [{ text: "Education" }] } }],
    }),
  });

  const suggested = await suggestExpenseCategory({
    apiKey: "test-key",
    title: "Algorithms Textbook",
    fetchImpl: mockFetch,
  });
  assert.equal(suggested, "Education");

  const insights = await generateSpendingInsights({
    apiKey: "test-key",
    expenses: [{ date: "2026-12-01", title: "Book", category: "Education", amount: 40 }],
    fetchImpl: async () => ({
      ok: true,
      json: async () => ({ candidates: [{ content: { parts: [{ text: "- Education is your top category." }] } }] }),
    }),
  });
  assert.match(insights, /Education/);
});

test("computeBudgetStatus tracks remaining budget and overspend flag", () => {
  const expenses = [
    { title: "Rent", amount: 400, category: "Housing & Utilities", date: "2026-12-01" },
    { title: "Books", amount: 150, category: "Education", date: "2026-12-02" },
  ];
  const under = computeBudgetStatus(expenses, 600);
  assert.equal(under.spent, 550);
  assert.equal(under.remaining, 50);
  assert.equal(under.overBudget, false);

  const over = computeBudgetStatus(expenses, 500);
  assert.equal(over.remaining, -50);
  assert.equal(over.overBudget, true);
});

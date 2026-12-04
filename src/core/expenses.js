export const CATEGORIES = Object.freeze([
  "Food & Dining",
  "Transport",
  "Housing & Utilities",
  "Shopping",
  "Education",
  "Health",
  "Entertainment",
  "Other",
]);

const CATEGORY_KEYWORDS = {
  "Food & Dining": ["coffee", "cafe", "lunch", "dinner", "breakfast", "grocery", "groceries", "restaurant", "pizza", "food", "snack"],
  Transport: ["uber", "lyft", "bus", "metro", "train", "fuel", "gas", "petrol", "flight", "parking", "taxi"],
  "Housing & Utilities": ["rent", "electric", "electricity", "water", "internet", "wifi", "bill", "utility"],
  Shopping: ["amazon", "clothes", "shoes", "shirt", "electronics", "store", "mall"],
  Education: ["book", "books", "tuition", "course", "notebook", "exam", "library", "lab"],
  Health: ["pharmacy", "medicine", "doctor", "gym", "clinic", "dental"],
  Entertainment: ["movie", "netflix", "spotify", "concert", "game", "ticket"],
};

/**
 * Validate and normalize an expense payload before creating or updating.
 * @param {{title: string, amount: number|string, category: string, date: string, notes?: string}} input
 */
export function validateExpenseInput(input) {
  const title = String(input?.title ?? "").trim();
  const amount = Number(input?.amount);
  const category = CATEGORIES.includes(input?.category) ? input.category : "Other";
  const date = String(input?.date ?? "").trim();
  const notes = String(input?.notes ?? "").trim();

  if (!title) {
    throw new Error("Title is required.");
  }
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error("Amount must be greater than zero.");
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw new Error("Date must be in YYYY-MM-DD format.");
  }

  return {
    title,
    amount: Math.round(amount * 100) / 100,
    category,
    date,
    notes,
  };
}

/**
 * Create a new expense item and prepend it to the list (Create).
 * @param {Array} expenses
 * @param {object} input
 * @param {string} [id]
 */
export function createExpense(expenses, input, id) {
  const clean = validateExpenseInput(input);
  const record = {
    id: id || `exp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    ...clean,
    createdAt: new Date().toISOString(),
  };
  return [record, ...expenses];
}

/**
 * Update an existing expense by ID (Update).
 * @param {Array} expenses
 * @param {string} id
 * @param {object} patch
 */
export function updateExpense(expenses, id, patch) {
  const index = expenses.findIndex((item) => item.id === id);
  if (index === -1) {
    throw new Error(`Expense "${id}" not found.`);
  }
  const clean = validateExpenseInput({ ...expenses[index], ...patch });
  const updated = {
    ...expenses[index],
    ...clean,
    updatedAt: new Date().toISOString(),
  };
  return expenses.map((item) => (item.id === id ? updated : item));
}

/**
 * Remove an expense by ID (Delete).
 * @param {Array} expenses
 * @param {string} id
 */
export function deleteExpense(expenses, id) {
  const exists = expenses.some((item) => item.id === id);
  if (!exists) {
    throw new Error(`Expense "${id}" not found.`);
  }
  return expenses.filter((item) => item.id !== id);
}

/**
 * Filter and sort expenses by query text, category, and sort order (Read).
 * @param {Array} expenses
 * @param {{query?: string, category?: string, sort?: string}} filters
 */
export function filterExpenses(expenses, filters = {}) {
  const query = String(filters.query ?? "").trim().toLowerCase();
  const category = String(filters.category ?? "ALL");
  const sort = String(filters.sort ?? "date-desc");

  const filtered = expenses.filter((item) => {
    const matchesCategory = category === "ALL" || item.category === category;
    const matchesQuery =
      !query ||
      item.title.toLowerCase().includes(query) ||
      (item.notes || "").toLowerCase().includes(query) ||
      item.category.toLowerCase().includes(query);
    return matchesCategory && matchesQuery;
  });

  return [...filtered].sort((a, b) => {
    switch (sort) {
      case "date-asc":
        return a.date.localeCompare(b.date);
      case "amount-desc":
        return b.amount - a.amount;
      case "amount-asc":
        return a.amount - b.amount;
      case "date-desc":
      default:
        return b.date.localeCompare(a.date);
    }
  });
}

/**
 * Compute aggregate metrics and category totals.
 * @param {Array} expenses
 */
export function computeSummary(expenses) {
  let total = 0;
  const byCategory = new Map();

  for (const item of expenses) {
    const amount = Number(item.amount) || 0;
    total += amount;
    byCategory.set(item.category, (byCategory.get(item.category) ?? 0) + amount);
  }

  const count = expenses.length;
  const average = count > 0 ? total / count : 0;
  const categories = [...byCategory.entries()]
    .map(([category, amount]) => ({
      category,
      amount: Math.round(amount * 100) / 100,
      share: total > 0 ? Math.round((amount / total) * 100) : 0,
    }))
    .sort((a, b) => b.amount - a.amount);

  return {
    total: Math.round(total * 100) / 100,
    count,
    average: Math.round(average * 100) / 100,
    topCategory: categories[0]?.category ?? "—",
    categories,
  };
}

/**
 * Local keyword fallback for categorization when no Gemini API key is configured.
 * @param {string} title
 * @param {string} [notes]
 * @returns {string}
 */
export function inferCategoryLocally(title, notes = "") {
  const text = `${title} ${notes}`.toLowerCase();
  for (const [category, words] of Object.entries(CATEGORY_KEYWORDS)) {
    if (words.some((word) => text.includes(word))) {
      return category;
    }
  }
  return "Other";
}

/**
 * Sample expenses for one-click demo exploration.
 * @returns {Array}
 */
export function getDemoExpenses() {
  return [
    {
      id: "demo_1",
      title: "Textbooks & Lab Manual",
      amount: 64.5,
      category: "Education",
      date: "2026-12-01",
      notes: "Data Structures semester pack",
    },
    {
      id: "demo_2",
      title: "Campus Coffee & Sandwich",
      amount: 11.75,
      category: "Food & Dining",
      date: "2026-12-02",
      notes: "Quick lunch before lab",
    },
    {
      id: "demo_3",
      title: "Monthly Metro Pass",
      amount: 42.0,
      category: "Transport",
      date: "2026-12-03",
      notes: "Commuter student pass",
    },
    {
      id: "demo_4",
      title: "Fiber Internet Bill",
      amount: 49.99,
      category: "Housing & Utilities",
      date: "2026-12-04",
      notes: "Shared apartment utility",
    },
  ];
}

/**
 * Evaluate current spending against a positive monthly budget limit.
 * @param {Array} expenses
 * @param {number} monthlyLimit
 * @returns {{limit: number, spent: number, remaining: number, percentUsed: number, overBudget: boolean}}
 */
export function computeBudgetStatus(expenses, monthlyLimit) {
  const limit = Number(monthlyLimit);
  if (!Number.isFinite(limit) || limit <= 0) {
    throw new Error("Monthly budget limit must be a positive number.");
  }
  const { total } = computeSummary(expenses);
  const remaining = Math.round((limit - total) * 100) / 100;
  const percentUsed = Math.round((total / limit) * 1000) / 10;
  return {
    limit: Math.round(limit * 100) / 100,
    spent: total,
    remaining,
    percentUsed,
    overBudget: total > limit,
  };
}

import {
  CATEGORIES,
  computeSummary,
  createExpense,
  deleteExpense,
  filterExpenses,
  getDemoExpenses,
  inferCategoryLocally,
  updateExpense,
} from "./core/expenses.js";
import {
  DEFAULT_GEMINI_MODEL,
  generateSpendingInsights,
  suggestExpenseCategory,
} from "./core/gemini.js";

const STORAGE_KEYS = {
  expenses: "expense-tracker-items-v1",
  apiKey: "expense-tracker-gemini-key",
  model: "expense-tracker-gemini-model",
  theme: "expense-tracker-theme",
};

const state = {
  expenses: loadExpenses(),
  pendingDeleteId: null,
};

function safeStorageGet(key, fallback = "") {
  try {
    return localStorage.getItem(key) ?? fallback;
  } catch {
    return fallback;
  }
}

function safeStorageSet(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Ignore storage write errors in restricted contexts
  }
}

function safeStorageRemove(key) {
  try {
    localStorage.removeItem(key);
  } catch {
    // Ignore storage removal errors
  }
}

function loadExpenses() {
  try {
    const raw = safeStorageGet(STORAGE_KEYS.expenses, "[]");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function persistExpenses() {
  safeStorageSet(STORAGE_KEYS.expenses, JSON.stringify(state.expenses));
}

function formatCurrency(value) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(Number(value) || 0);
}

function todayIsoDate() {
  return new Date().toISOString().slice(0, 10);
}

// DOM Elements
const expenseForm = document.getElementById("expense-form");
const titleInput = document.getElementById("expense-title");
const amountInput = document.getElementById("expense-amount");
const dateInput = document.getElementById("expense-date");
const categorySelect = document.getElementById("expense-category");
const notesInput = document.getElementById("expense-notes");

const filterForm = document.getElementById("filter-form");
const filterQuery = document.getElementById("filter-query");
const filterCategory = document.getElementById("filter-category");
const filterSort = document.getElementById("filter-sort");
const resetFiltersBtn = document.getElementById("reset-filters-btn");

const expensesTbody = document.getElementById("expenses-tbody");
const emptyState = document.getElementById("empty-state");
const tableWrapper = document.querySelector(".table-wrapper");
const ledgerCountLabel = document.getElementById("ledger-count-label");

const kpiTotal = document.getElementById("kpi-total");
const kpiCount = document.getElementById("kpi-count");
const kpiAverage = document.getElementById("kpi-average");
const kpiTopCategory = document.getElementById("kpi-top-category");
const categoryBreakdown = document.getElementById("category-breakdown");

const aiCategorizeBtn = document.getElementById("ai-categorize-btn");
const aiInsightsBtn = document.getElementById("ai-insights-btn");
const aiInsightsBox = document.getElementById("ai-insights-box");
const loadDemoBtn = document.getElementById("load-demo-btn");
const exportCsvBtn = document.getElementById("export-csv-btn");
const openSettingsBtn = document.getElementById("open-settings-btn");

const editDialog = document.getElementById("edit-dialog");
const editForm = document.getElementById("edit-form");
const editIdInput = document.getElementById("edit-id");
const editTitleInput = document.getElementById("edit-title");
const editAmountInput = document.getElementById("edit-amount");
const editDateInput = document.getElementById("edit-date");
const editCategorySelect = document.getElementById("edit-category");
const editNotesInput = document.getElementById("edit-notes");

const deleteDialog = document.getElementById("delete-dialog");
const deleteDialogDesc = document.getElementById("delete-dialog-desc");

const settingsDialog = document.getElementById("settings-dialog");
const settingsForm = document.getElementById("settings-form");
const geminiApiKeyInput = document.getElementById("gemini-api-key");
const geminiModelSelect = document.getElementById("gemini-model");
const clearKeyBtn = document.getElementById("clear-key-btn");
const systemThemeLabel = document.getElementById("system-theme-label");

const statusAnnouncer = document.getElementById("status-announcer");

function announce(message) {
  statusAnnouncer.textContent = "";
  setTimeout(() => {
    statusAnnouncer.textContent = message;
  }, 50);
}

function populateCategorySelects() {
  const selects = [categorySelect, editCategorySelect];
  for (const select of selects) {
    select.textContent = "";
    for (const cat of CATEGORIES) {
      const option = document.createElement("option");
      option.value = cat;
      option.textContent = cat;
      select.append(option);
    }
  }

  filterCategory.textContent = "";
  const allOption = document.createElement("option");
  allOption.value = "ALL";
  allOption.textContent = "All categories";
  filterCategory.append(allOption);
  for (const cat of CATEGORIES) {
    const option = document.createElement("option");
    option.value = cat;
    option.textContent = cat;
    filterCategory.append(option);
  }
}

function renderSummary() {
  const summary = computeSummary(state.expenses);
  kpiTotal.textContent = formatCurrency(summary.total);
  kpiCount.textContent = String(summary.count);
  kpiAverage.textContent = formatCurrency(summary.average);
  kpiTopCategory.textContent = summary.topCategory;

  categoryBreakdown.textContent = "";
  if (summary.categories.length === 0) {
    const li = document.createElement("li");
    li.className = "muted-text";
    li.textContent = "No expenses recorded yet.";
    categoryBreakdown.append(li);
    return;
  }

  for (const entry of summary.categories) {
    const li = document.createElement("li");
    li.className = "breakdown-item";

    const meta = document.createElement("div");
    meta.className = "breakdown-meta";

    const nameSpan = document.createElement("span");
    nameSpan.textContent = entry.category;

    const amountSpan = document.createElement("span");
    amountSpan.textContent = `${formatCurrency(entry.amount)} (${entry.share}%)`;

    meta.append(nameSpan, amountSpan);

    const track = document.createElement("div");
    track.className = "breakdown-track";
    const fill = document.createElement("div");
    fill.className = "breakdown-fill";
    fill.style.width = `${entry.share}%`;
    track.append(fill);

    li.append(meta, track);
    categoryBreakdown.append(li);
  }
}

function renderTable() {
  const filtered = filterExpenses(state.expenses, {
    query: filterQuery.value,
    category: filterCategory.value,
    sort: filterSort.value,
  });

  expensesTbody.textContent = "";
  ledgerCountLabel.textContent = `${filtered.length} item${filtered.length === 1 ? "" : "s"} shown`;
  emptyState.hidden = filtered.length > 0;
  tableWrapper.hidden = filtered.length === 0;

  for (const item of filtered) {
    const tr = document.createElement("tr");

    const titleTh = document.createElement("th");
    titleTh.scope = "row";
    titleTh.textContent = item.title;

    const catTd = document.createElement("td");
    const badge = document.createElement("span");
    badge.className = "badge";
    badge.textContent = item.category;
    catTd.append(badge);

    const dateTd = document.createElement("td");
    dateTd.textContent = item.date;

    const amountTd = document.createElement("td");
    amountTd.textContent = formatCurrency(item.amount);

    const notesTd = document.createElement("td");
    notesTd.textContent = item.notes || "—";

    const actionsTd = document.createElement("td");
    const actionRow = document.createElement("div");
    actionRow.className = "row-actions";

    const editBtn = document.createElement("button");
    editBtn.type = "button";
    editBtn.className = "btn btn-secondary btn-sm";
    editBtn.textContent = "Edit";
    editBtn.addEventListener("click", () => openEditModal(item));

    const deleteBtn = document.createElement("button");
    deleteBtn.type = "button";
    deleteBtn.className = "btn btn-danger btn-sm";
    deleteBtn.textContent = "Delete";
    deleteBtn.addEventListener("click", () => openDeleteModal(item));

    actionRow.append(editBtn, deleteBtn);
    actionsTd.append(actionRow);

    tr.append(titleTh, catTd, dateTd, amountTd, notesTd, actionsTd);
    expensesTbody.append(tr);
  }
}

function renderAll() {
  renderSummary();
  renderTable();
}

function openEditModal(item) {
  editIdInput.value = item.id;
  editTitleInput.value = item.title;
  editAmountInput.value = String(item.amount);
  editDateInput.value = item.date;
  editCategorySelect.value = item.category;
  editNotesInput.value = item.notes || "";
  editDialog.showModal();
}

function openDeleteModal(item) {
  state.pendingDeleteId = item.id;
  deleteDialogDesc.textContent = `Delete "${item.title}" (${formatCurrency(item.amount)})? This action cannot be undone.`;
  deleteDialog.showModal();
}

function syncValidationAria(root = document) {
  const linkError = (el, shown) => {
    const errorId = el.dataset.error;
    if (!errorId) return;
    const ids = (el.getAttribute("aria-describedby") || "")
      .split(/\s+/)
      .filter((id) => id && id !== errorId);
    if (shown) ids.push(errorId);
    if (ids.length) el.setAttribute("aria-describedby", ids.join(" "));
    else el.removeAttribute("aria-describedby");
  };

  const syncEl = (el) => {
    if (!el.matches?.("input, select, textarea")) return;
    const supportsUserInvalid = CSS.supports("selector(:user-invalid)");
    const invalid = supportsUserInvalid ? el.matches(":user-invalid") : el.classList.contains("user-invalid-fallback");
    el.setAttribute("aria-invalid", invalid ? "true" : "false");
    linkError(el, invalid);
  };

  root.querySelectorAll("input, select, textarea").forEach(syncEl);
  root.addEventListener("blur", (e) => {
    if (!CSS.supports("selector(:user-invalid)") && e.target.checkValidity) {
      e.target.classList.toggle("user-invalid-fallback", !e.target.validity.valid);
    }
    syncEl(e.target);
  }, true);
  root.addEventListener("input", (e) => {
    if (!CSS.supports("selector(:user-invalid)") && e.target.checkValidity && e.target.classList.contains("user-invalid-fallback")) {
      e.target.classList.toggle("user-invalid-fallback", !e.target.validity.valid);
    }
    syncEl(e.target);
  });
  root.addEventListener("invalid", (e) => {
    if (!CSS.supports("selector(:user-invalid)")) {
      e.target.classList.add("user-invalid-fallback");
    }
    syncEl(e.target);
  }, true);
}

// Safari closedby fallback per Modern Web Guidance
function initDialogFallbacks() {
  for (const dialog of document.querySelectorAll("dialog")) {
    dialog.addEventListener("close", () => {
      if (dialog === deleteDialog && dialog.returnValue === "delete" && state.pendingDeleteId) {
        state.expenses = deleteExpense(state.expenses, state.pendingDeleteId);
        persistExpenses();
        renderAll();
        announce("Expense deleted.");
      }
      state.pendingDeleteId = null;
      dialog.returnValue = "";
    });

    if (!("closedBy" in HTMLDialogElement.prototype) && dialog.getAttribute("closedby") === "any") {
      let pressedOutside = false;
      const outside = (e) => {
        const r = dialog.getBoundingClientRect();
        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      };
      dialog.addEventListener("pointerdown", (e) => {
        pressedOutside = outside(e);
      });
      dialog.addEventListener("pointerup", (e) => {
        if (pressedOutside && outside(e)) {
          dialog.close("cancel");
        }
      });
    }
  }
}

function applyTheme(choice) {
  const meta = document.querySelector('meta[name="color-scheme"]');
  if (choice === "light" || choice === "dark") {
    safeStorageSet(STORAGE_KEYS.theme, choice);
    meta.content = choice;
  } else {
    safeStorageRemove(STORAGE_KEYS.theme);
    meta.content = "light dark";
  }
}

function updateSystemThemeLabel() {
  const current = window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  systemThemeLabel.textContent = `System (Currently ${current})`;
}

// Event Listeners
expenseForm.addEventListener("submit", (e) => {
  e.preventDefault();
  if (!expenseForm.checkValidity()) {
    const firstInvalid = expenseForm.querySelector(":invalid");
    if (firstInvalid) firstInvalid.focus();
    return;
  }

  state.expenses = createExpense(state.expenses, {
    title: titleInput.value,
    amount: amountInput.value,
    category: categorySelect.value,
    date: dateInput.value,
    notes: notesInput.value,
  });
  persistExpenses();
  renderAll();
  expenseForm.reset();
  dateInput.value = todayIsoDate();
  announce("Expense added.");
});

editForm.addEventListener("submit", (e) => {
  const submitter = e.submitter;
  if (submitter && submitter.value === "cancel") {
    return;
  }
  if (!editForm.checkValidity()) {
    e.preventDefault();
    const firstInvalid = editForm.querySelector(":invalid");
    if (firstInvalid) firstInvalid.focus();
    return;
  }

  state.expenses = updateExpense(state.expenses, editIdInput.value, {
    title: editTitleInput.value,
    amount: editAmountInput.value,
    category: editCategorySelect.value,
    date: editDateInput.value,
    notes: editNotesInput.value,
  });
  persistExpenses();
  renderAll();
  announce("Expense updated.");
});

filterForm.addEventListener("input", renderTable);
filterForm.addEventListener("change", renderTable);
resetFiltersBtn.addEventListener("click", () => {
  filterForm.reset();
  renderTable();
});

aiCategorizeBtn.addEventListener("click", async () => {
  const title = titleInput.value.trim();
  if (!title) {
    titleInput.focus();
    announce("Enter a title before auto-categorizing.");
    return;
  }

  const apiKey = safeStorageGet(STORAGE_KEYS.apiKey, "");
  const model = safeStorageGet(STORAGE_KEYS.model, DEFAULT_GEMINI_MODEL);
  if (!apiKey) {
    categorySelect.value = inferCategoryLocally(title, notesInput.value);
    announce(`Offline keyword match selected ${categorySelect.value}. Add a Gemini API key in Settings for AI classification.`);
    return;
  }

  aiCategorizeBtn.disabled = true;
  aiCategorizeBtn.textContent = "Classifying...";
  try {
    const suggested = await suggestExpenseCategory({
      apiKey,
      model,
      title,
      notes: notesInput.value,
    });
    categorySelect.value = suggested;
    announce(`Gemini suggested category ${suggested}.`);
  } catch (err) {
    categorySelect.value = inferCategoryLocally(title, notesInput.value);
    aiInsightsBox.textContent = `Gemini error (${err.message}). Used local keyword fallback: ${categorySelect.value}.`;
  } finally {
    aiCategorizeBtn.disabled = false;
    aiCategorizeBtn.textContent = "Auto-Categorize";
  }
});

aiInsightsBtn.addEventListener("click", async () => {
  const apiKey = safeStorageGet(STORAGE_KEYS.apiKey, "");
  const model = safeStorageGet(STORAGE_KEYS.model, DEFAULT_GEMINI_MODEL);

  if (!apiKey) {
    const summary = computeSummary(state.expenses);
    if (summary.count === 0) {
      aiInsightsBox.textContent = "Add some expenses first, and set your Google AI Studio Gemini API key in Settings for AI insights.";
    } else {
      aiInsightsBox.textContent =
        `Offline Summary: You recorded ${summary.count} expenses totaling ${formatCurrency(summary.total)}. ` +
        `Top category: ${summary.topCategory}. Add your Google AI Studio Gemini API key in Settings for personalized AI advice.`;
    }
    return;
  }

  aiInsightsBtn.disabled = true;
  aiInsightsBtn.textContent = "Analyzing...";
  try {
    const insights = await generateSpendingInsights({
      apiKey,
      model,
      expenses: state.expenses,
    });
    aiInsightsBox.textContent = insights;
  } catch (err) {
    aiInsightsBox.textContent = `Could not fetch Gemini insights: ${err.message}`;
  } finally {
    aiInsightsBtn.disabled = false;
    aiInsightsBtn.textContent = "Analyze with Gemini";
  }
});

loadDemoBtn.addEventListener("click", () => {
  state.expenses = getDemoExpenses();
  persistExpenses();
  renderAll();
  announce("Demo expenses loaded.");
});

exportCsvBtn.addEventListener("click", () => {
  if (state.expenses.length === 0) {
    announce("No expenses to export.");
    return;
  }
  const escapeCsv = (v) => `"${String(v ?? "").replaceAll('"', '""')}"`;
  const rows = [
    ["Title", "Category", "Date", "Amount", "Notes"].join(","),
    ...state.expenses.map((e) =>
      [escapeCsv(e.title), escapeCsv(e.category), escapeCsv(e.date), e.amount, escapeCsv(e.notes)].join(",")
    ),
  ];
  const blob = new Blob([rows.join("\n")], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `expenses-${todayIsoDate()}.csv`;
  a.click();
  URL.revokeObjectURL(url);
});

openSettingsBtn.addEventListener("click", () => {
  geminiApiKeyInput.value = safeStorageGet(STORAGE_KEYS.apiKey, "");
  geminiModelSelect.value = safeStorageGet(STORAGE_KEYS.model, DEFAULT_GEMINI_MODEL);
  const savedTheme = safeStorageGet(STORAGE_KEYS.theme, "system");
  const radio = settingsForm.querySelector(`input[name="theme"][value="${savedTheme}"]`);
  if (radio) radio.checked = true;
  updateSystemThemeLabel();
  settingsDialog.showModal();
});

clearKeyBtn.addEventListener("click", () => {
  safeStorageRemove(STORAGE_KEYS.apiKey);
  geminiApiKeyInput.value = "";
  announce("Gemini API key cleared.");
});

settingsForm.addEventListener("submit", (e) => {
  if (e.submitter && e.submitter.value === "cancel") return;
  const key = geminiApiKeyInput.value.trim();
  if (key) safeStorageSet(STORAGE_KEYS.apiKey, key);
  else safeStorageRemove(STORAGE_KEYS.apiKey);

  safeStorageSet(STORAGE_KEYS.model, geminiModelSelect.value);
  const selectedTheme = settingsForm.querySelector('input[name="theme"]:checked')?.value || "system";
  applyTheme(selectedTheme);
  announce("Settings saved.");
});

const colorMedia = window.matchMedia("(prefers-color-scheme: dark)");
colorMedia.addEventListener("change", updateSystemThemeLabel);
window.addEventListener("storage", (e) => {
  if (e.key === STORAGE_KEYS.theme) {
    document.querySelector('meta[name="color-scheme"]').content = e.newValue || "light dark";
  }
});

// Initialize App
populateCategorySelects();
dateInput.value = todayIsoDate();
syncValidationAria();
initDialogFallbacks();
updateSystemThemeLabel();
renderAll();

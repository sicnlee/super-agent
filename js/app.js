/**
 * 轻待办 — UI controller.
 *
 * The app is a classic script so that opening index.html directly from disk
 * works (ES modules are blocked by the file:// origin policy). All persistence
 * happens in localStorage; the data helpers live in store.js.
 */
(function () {
  "use strict";

  var Store = window.TodoStore;
  if (!Store) {
    window.console.error("TodoStore is unavailable; the todo app cannot start.");
    return;
  }

  var THEME_COLORS = {
    dawn: "#f4f1fb",
    midnight: "#0a0c14",
    forest: "#eff7f0",
    ocean: "#eef5fb",
    sakura: "#fdf0f4",
    sunset: "#fdf1e7",
    mint: "#eefaf5",
    galaxy: "#0d0a1a",
  };

  var EMPTY_STATES = {
    all: {
      title: "还没有待办",
      hint: "在上方输入框写下第一件事吧",
    },
    active: {
      title: "没有进行中的待办",
      hint: "都完成了，休息一下",
    },
    completed: {
      title: "还没有已完成的事项",
      hint: "完成一条待办后会出现在这里",
    },
  };

  var CHECK_ICON =
    '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M5 12.5l4.2 4.2L19 7.5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var TRASH_ICON =
    '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var EMPTY_ICON =
    '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="4" y="4" width="16" height="17" rx="3" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M9 4.5V3.6A1.6 1.6 0 0 1 10.6 2h2.8A1.6 1.6 0 0 1 15 3.6v.9" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><path d="M8.5 11h7M8.5 14.5h4.5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>';
  var DUE_ICON =
    '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="3.5" y="5" width="17" height="15.5" rx="3" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M8 3v4M16 3v4M3.5 9.5h17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';

  var elements = {
    root: document.documentElement,
    themePicker: document.getElementById("theme-picker"),
    themeColor: document.querySelector('meta[name="theme-color"]'),
    composer: document.getElementById("composer"),
    input: document.getElementById("new-todo"),
    dateLabel: document.querySelector(".date-label"),
    dateInput: document.getElementById("due-date"),
    dateState: document.getElementById("date-state"),
    clearDate: document.getElementById("clear-due-date"),
    filters: document.getElementById("filters"),
    list: document.getElementById("todo-list"),
    remaining: document.getElementById("remaining-count"),
    progress: document.getElementById("progress"),
    progressFill: document.getElementById("progress-fill"),
    clear: document.getElementById("clear-completed"),
  };

  var state = loadState();
  var filter = "all";
  var freshId = null;
  var invalidTimer = null;

  function loadState() {
    try {
      return Store.parseState(window.localStorage.getItem(Store.STORAGE_KEY)) || Store.normalizeState(null);
    } catch (error) {
      return Store.normalizeState(null);
    }
  }

  function persist() {
    try {
      window.localStorage.setItem(Store.STORAGE_KEY, Store.serializeState(state));
    } catch (error) {
      /* Storage can be unavailable in private mode; the app still works in memory. */
    }
  }

  function parseISODate(value) {
    var parts = value.split("-");
    return new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  }

  function formatDateShort(date) {
    var now = new Date();
    var prefix = date.getFullYear() === now.getFullYear() ? "" : date.getFullYear() + "年";
    return prefix + (date.getMonth() + 1) + "月" + date.getDate() + "日";
  }

  function formatDueDate(value) {
    var date = parseISODate(value);
    var today = new Date();
    today.setHours(0, 0, 0, 0);

    var target = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    var diff = Math.round((target.getTime() - today.getTime()) / 86400000);
    var full =
      date.getFullYear() + "年" + (date.getMonth() + 1) + "月" + date.getDate() + "日";
    var short;

    if (diff === 0) {
      short = "今天";
    } else if (diff === 1) {
      short = "明天";
    } else if (diff === -1) {
      short = "昨天";
    } else {
      short = formatDateShort(date);
    }

    return {
      label: diff < 0 ? "已逾期 · " + short : short,
      short: short,
      full: full,
      state: diff < 0 ? "overdue" : diff === 0 ? "today" : diff === 1 ? "tomorrow" : "future",
    };
  }

  function setDateFieldValue(value) {
    var normalized = Store.normalizeDueDate(value);
    var hasDate = Boolean(normalized);
    var due = hasDate ? formatDueDate(normalized) : null;

    elements.dateInput.value = normalized || "";
    elements.dateInput.classList.toggle("has-date", hasDate);
    elements.dateInput.title = due ? "截止日期：" + due.full : "选择截止日期";
    elements.clearDate.hidden = !hasDate;

    var stateText = "";
    var overdue = false;
    if (due) {
      if (due.state === "overdue") {
        stateText = "已逾期";
        overdue = true;
      } else if (due.state === "today") {
        stateText = "今天";
      } else if (due.state === "tomorrow") {
        stateText = "明天";
      }
    }

    elements.dateState.textContent = stateText;
    elements.dateState.classList.toggle("is-overdue", overdue);
  }

  function openDatePicker() {
    if (typeof elements.dateInput.showPicker === "function") {
      try {
        elements.dateInput.showPicker();
        return;
      } catch (error) {
        /* Fall through to focusing the native control. */
      }
    }
    elements.dateInput.focus();
  }

  function applyTheme() {
    var theme = state.theme;
    elements.root.setAttribute("data-theme", theme);

    var buttons = elements.themePicker.querySelectorAll("[data-theme-option]");
    Array.prototype.forEach.call(buttons, function (button) {
      var isActive = button.getAttribute("data-theme-option") === theme;
      button.setAttribute("aria-checked", String(isActive));
      button.setAttribute("tabindex", isActive ? "0" : "-1");
    });

    if (elements.themeColor) {
      elements.themeColor.setAttribute("content", THEME_COLORS[theme] || THEME_COLORS[Store.DEFAULT_THEME]);
    }
  }

  function renderFilters() {
    var buttons = elements.filters.querySelectorAll("[data-filter]");
    Array.prototype.forEach.call(buttons, function (button) {
      button.setAttribute("aria-pressed", String(button.getAttribute("data-filter") === filter));
    });
  }

  function createEmptyState() {
    var copy = EMPTY_STATES[filter] || EMPTY_STATES.all;
    var item = document.createElement("li");
    item.className = "empty";

    var icon = document.createElement("span");
    icon.className = "empty-icon";
    icon.innerHTML = EMPTY_ICON;

    var title = document.createElement("p");
    title.className = "empty-title";
    title.textContent = copy.title;

    var hint = document.createElement("p");
    hint.className = "empty-hint";
    hint.textContent = copy.hint;

    item.append(icon, title, hint);
    return item;
  }

  function createTodoItem(todo) {
    var item = document.createElement("li");
    item.className = "todo-item";
    if (todo.done) item.classList.add("is-done");
    if (todo.id === freshId) item.classList.add("is-new");
    item.dataset.id = todo.id;

    var label = document.createElement("label");
    label.className = "todo-check";

    var checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = todo.done;

    var checkmark = document.createElement("span");
    checkmark.className = "checkmark";
    checkmark.setAttribute("aria-hidden", "true");
    checkmark.innerHTML = CHECK_ICON;

    var text = document.createElement("span");
    text.className = "todo-text";
    text.textContent = todo.text;

    var body = document.createElement("span");
    body.className = "todo-body";
    body.append(text);

    if (todo.dueDate) {
      var due = formatDueDate(todo.dueDate);
      var dueBadge = document.createElement("span");
      dueBadge.className = "todo-due";
      dueBadge.dataset.state = todo.done ? "done" : due.state;
      dueBadge.title = "截止日期：" + due.full;
      dueBadge.innerHTML = DUE_ICON;

      var dueText = document.createElement("span");
      dueText.textContent = todo.done ? due.short : due.label;
      dueBadge.append(dueText);
      body.append(dueBadge);
    }

    label.append(checkbox, checkmark, body);

    var remove = document.createElement("button");
    remove.type = "button";
    remove.className = "todo-delete";
    remove.dataset.action = "delete";
    remove.setAttribute("aria-label", "删除待办：" + todo.text);
    remove.innerHTML = TRASH_ICON;

    item.append(label, remove);
    return item;
  }

  function renderList() {
    var visible = Store.filterTodos(state.todos, filter);
    var fragment = document.createDocumentFragment();

    if (visible.length === 0) {
      fragment.append(createEmptyState());
    } else {
      visible.forEach(function (todo) {
        fragment.append(createTodoItem(todo));
      });
    }

    elements.list.replaceChildren(fragment);
    freshId = null;
  }

  function renderMeta() {
    var remaining = Store.remainingCount(state.todos);
    var completed = Store.completedCount(state.todos);
    var total = state.todos.length;
    var percent = total === 0 ? 0 : Math.round((completed / total) * 100);

    elements.remaining.textContent = String(remaining);
    elements.clear.disabled = completed === 0;
    elements.progress.setAttribute("aria-valuenow", String(percent));
    elements.progressFill.style.width = percent + "%";
  }

  function render() {
    applyTheme();
    renderFilters();
    renderList();
    renderMeta();
  }

  function findItem(id) {
    var items = elements.list.querySelectorAll(".todo-item");
    for (var i = 0; i < items.length; i += 1) {
      if (items[i].dataset.id === id) return items[i];
    }
    return null;
  }

  function selectTheme(theme) {
    if (Store.THEMES.indexOf(theme) === -1 || theme === state.theme) return;
    state = Object.assign({}, state, { theme: theme });
    persist();
    applyTheme();
  }

  function flashInvalid() {
    elements.composer.classList.remove("is-invalid");
    // Force a reflow so the animation restarts on repeated empty submits.
    void elements.composer.offsetWidth;
    elements.composer.classList.add("is-invalid");

    window.clearTimeout(invalidTimer);
    invalidTimer = window.setTimeout(function () {
      elements.composer.classList.remove("is-invalid");
    }, 500);
  }

  elements.composer.addEventListener("submit", function (event) {
    event.preventDefault();

    var value = elements.input.value;
    var nextTodos = Store.addTodo(state.todos, value, {
      now: Date.now(),
      dueDate: elements.dateInput.value,
    });

    if (nextTodos === state.todos) {
      flashInvalid();
      elements.input.focus();
      return;
    }

    if (filter === "completed") filter = "all";

    state = Object.assign({}, state, { todos: nextTodos });
    freshId = nextTodos[nextTodos.length - 1].id;
    elements.input.value = "";
    setDateFieldValue("");
    persist();
    render();
    elements.input.focus();
  });

  elements.input.addEventListener("input", function () {
    elements.composer.classList.remove("is-invalid");
  });

  elements.dateInput.addEventListener("change", function () {
    setDateFieldValue(elements.dateInput.value);
  });

  elements.dateInput.addEventListener("input", function () {
    setDateFieldValue(elements.dateInput.value);
  });

  elements.dateInput.addEventListener("click", function () {
    if (typeof elements.dateInput.showPicker === "function") {
      try {
        elements.dateInput.showPicker();
      } catch (error) {
        /* The native control still handles the click as a fallback. */
      }
    }
  });

  elements.dateLabel.addEventListener("click", function (event) {
    if (typeof elements.dateInput.showPicker === "function") {
      event.preventDefault();
      openDatePicker();
    } else {
      elements.dateInput.focus();
    }
  });

  elements.clearDate.addEventListener("click", function () {
    setDateFieldValue("");
    elements.input.focus();
  });

  elements.list.addEventListener("change", function (event) {
    var target = event.target;
    if (!target || target.type !== "checkbox") return;

    var item = target.closest(".todo-item");
    if (!item) return;

    var id = item.dataset.id;
    state = Object.assign({}, state, { todos: Store.toggleTodo(state.todos, id) });
    persist();
    render();

    var updated = findItem(id);
    if (updated) {
      updated.querySelector('input[type="checkbox"]').focus();
    } else {
      elements.input.focus();
    }
  });

  elements.list.addEventListener("click", function (event) {
    var button = event.target.closest("[data-action='delete']");
    if (!button) return;

    var item = button.closest(".todo-item");
    if (!item) return;

    var visibleIds = Store.filterTodos(state.todos, filter).map(function (todo) {
      return todo.id;
    });
    var index = visibleIds.indexOf(item.dataset.id);

    state = Object.assign({}, state, { todos: Store.removeTodo(state.todos, item.dataset.id) });
    persist();
    render();

    var nextId = visibleIds[index + 1] || visibleIds[index - 1];
    var nextItem = nextId ? findItem(nextId) : null;

    if (nextItem) {
      nextItem.querySelector(".todo-delete").focus();
    } else {
      elements.input.focus();
    }
  });

  elements.filters.addEventListener("click", function (event) {
    var button = event.target.closest("[data-filter]");
    if (!button) return;

    var nextFilter = button.getAttribute("data-filter");
    if (Store.FILTERS.indexOf(nextFilter) === -1 || nextFilter === filter) return;

    filter = nextFilter;
    renderFilters();
    renderList();
  });

  elements.themePicker.addEventListener("click", function (event) {
    var button = event.target.closest("[data-theme-option]");
    if (button) selectTheme(button.getAttribute("data-theme-option"));
  });

  elements.themePicker.addEventListener("keydown", function (event) {
    var buttons = Array.prototype.slice.call(
      elements.themePicker.querySelectorAll("[data-theme-option]")
    );
    var index = buttons.indexOf(document.activeElement);
    if (index === -1) return;

    var nextIndex;

    switch (event.key) {
      case "ArrowRight":
      case "ArrowDown":
        nextIndex = (index + 1) % buttons.length;
        break;
      case "ArrowLeft":
      case "ArrowUp":
        nextIndex = (index - 1 + buttons.length) % buttons.length;
        break;
      case "Home":
        nextIndex = 0;
        break;
      case "End":
        nextIndex = buttons.length - 1;
        break;
      default:
        return;
    }

    event.preventDefault();
    var nextButton = buttons[nextIndex];
    selectTheme(nextButton.getAttribute("data-theme-option"));
    nextButton.focus();
  });

  elements.clear.addEventListener("click", function () {
    state = Object.assign({}, state, { todos: Store.clearCompleted(state.todos) });
    persist();
    render();
    elements.input.focus();
  });

  window.addEventListener("storage", function (event) {
    if (event.key !== Store.STORAGE_KEY) return;
    state = Store.parseState(event.newValue) || Store.normalizeState(null);
    render();
  });

  setDateFieldValue(elements.dateInput.value);
  render();
})();

/**
 * 轻待办 — data layer.
 *
 * Kept free of DOM APIs so it can run in the browser and under Node's test
 * runner. The UMD wrapper exposes `window.TodoStore` to classic scripts (which
 * keep the site working when `index.html` is opened directly from disk) and
 * `module.exports` to the tests.
 */
(function (root, factory) {
  "use strict";

  var api = factory();

  if (typeof module === "object" && module.exports) {
    module.exports = api;
  } else {
    root.TodoStore = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var STORAGE_KEY = "qingdaiban:v1";
  var STATE_VERSION = 1;
  var MAX_TEXT_LENGTH = 200;
  var THEMES = Object.freeze([
    "dawn",
    "midnight",
    "forest",
    "ocean",
    "sakura",
    "sunset",
    "mint",
    "galaxy",
  ]);
  var DEFAULT_THEME = "dawn";
  var FILTERS = Object.freeze(["all", "active", "completed"]);

  function createId() {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
      return crypto.randomUUID();
    }
    return "todo-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 10);
  }

  function normalizeText(value) {
    if (typeof value !== "string") return "";
    return value.trim().slice(0, MAX_TEXT_LENGTH);
  }

  function normalizeDueDate(value) {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;

    var year = Number(value.slice(0, 4));
    var month = Number(value.slice(5, 7));
    var day = Number(value.slice(8, 10));

    if (month < 1 || month > 12 || day < 1 || day > 31) return null;

    var date = new Date(year, month - 1, day);
    if (
      date.getFullYear() !== year ||
      date.getMonth() !== month - 1 ||
      date.getDate() !== day
    ) {
      return null;
    }

    return value;
  }

  function createTodo(text, options) {
    var settings = options || {};
    var value = normalizeText(text);
    if (!value) return null;

    return {
      id: typeof settings.id === "string" && settings.id ? settings.id : createId(),
      text: value,
      done: false,
      dueDate: normalizeDueDate(settings.dueDate),
      createdAt: Number.isFinite(settings.now) ? settings.now : Date.now(),
    };
  }

  function addTodo(todos, text, options) {
    var todo = createTodo(text, options);
    if (!todo) return todos;
    return todos.concat(todo);
  }

  function toggleTodo(todos, id) {
    return todos.map(function (todo) {
      return todo.id === id ? Object.assign({}, todo, { done: !todo.done }) : todo;
    });
  }

  function removeTodo(todos, id) {
    return todos.filter(function (todo) {
      return todo.id !== id;
    });
  }

  function clearCompleted(todos) {
    return todos.filter(function (todo) {
      return !todo.done;
    });
  }

  function filterTodos(todos, filter) {
    if (filter === "active") {
      return todos.filter(function (todo) {
        return !todo.done;
      });
    }
    if (filter === "completed") {
      return todos.filter(function (todo) {
        return todo.done;
      });
    }
    return todos.slice();
  }

  function remainingCount(todos) {
    return todos.reduce(function (count, todo) {
      return todo.done ? count : count + 1;
    }, 0);
  }

  function completedCount(todos) {
    return todos.length - remainingCount(todos);
  }

  function normalizeState(raw) {
    var source = raw && typeof raw === "object" ? raw : {};
    var theme = THEMES.indexOf(source.theme) !== -1 ? source.theme : DEFAULT_THEME;
    var seen = Object.create(null);
    var todos = [];

    if (Array.isArray(source.todos)) {
      source.todos.forEach(function (item) {
        if (!item || typeof item !== "object") return;

        var text = normalizeText(item.text);
        if (!text) return;

        var id =
          typeof item.id === "string" && item.id && !seen[item.id] ? item.id : createId();
        seen[id] = true;

        todos.push({
          id: id,
          text: text,
          done: item.done === true,
          dueDate: normalizeDueDate(item.dueDate),
          createdAt: Number.isFinite(item.createdAt) ? item.createdAt : Date.now(),
        });
      });
    }

    return { version: STATE_VERSION, theme: theme, todos: todos };
  }

  function parseState(serialized) {
    if (typeof serialized !== "string" || serialized === "") return null;
    try {
      return normalizeState(JSON.parse(serialized));
    } catch (error) {
      return null;
    }
  }

  function serializeState(state) {
    var normalized = normalizeState(state);
    return JSON.stringify({
      version: normalized.version,
      theme: normalized.theme,
      todos: normalized.todos,
    });
  }

  return {
    STORAGE_KEY: STORAGE_KEY,
    STATE_VERSION: STATE_VERSION,
    MAX_TEXT_LENGTH: MAX_TEXT_LENGTH,
    THEMES: THEMES,
    DEFAULT_THEME: DEFAULT_THEME,
    FILTERS: FILTERS,
    createId: createId,
    normalizeText: normalizeText,
    normalizeDueDate: normalizeDueDate,
    createTodo: createTodo,
    addTodo: addTodo,
    toggleTodo: toggleTodo,
    removeTodo: removeTodo,
    clearCompleted: clearCompleted,
    filterTodos: filterTodos,
    remainingCount: remainingCount,
    completedCount: completedCount,
    normalizeState: normalizeState,
    parseState: parseState,
    serializeState: serializeState,
  };
});

"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const Store = require("../js/store.js");

test("there are exactly eight unique themes", function () {
  assert.equal(Store.THEMES.length, 8);
  assert.equal(new Set(Store.THEMES).size, 8);
  assert.ok(Store.THEMES.includes(Store.DEFAULT_THEME));
  assert.deepEqual(Store.THEMES.slice(-3), ["sunset", "mint", "galaxy"]);
});

test("createTodo trims text and applies safe defaults", function () {
  const todo = Store.createTodo("  写周报  ", { id: "t1", now: 123 });

  assert.deepEqual(todo, {
    id: "t1",
    text: "写周报",
    done: false,
    dueDate: null,
    createdAt: 123,
  });
});

test("createTodo stores a valid due date", function () {
  const todo = Store.createTodo("交方案", { dueDate: "2026-12-20" });
  assert.equal(todo.dueDate, "2026-12-20");
});

test("normalizeDueDate rejects impossible and malformed dates", function () {
  assert.equal(Store.normalizeDueDate("2026-12-20"), "2026-12-20");
  assert.equal(Store.normalizeDueDate("2026-02-29"), null);
  assert.equal(Store.normalizeDueDate("2026-02-30"), null);
  assert.equal(Store.normalizeDueDate("2026-13-01"), null);
  assert.equal(Store.normalizeDueDate("2026-1-1"), null);
  assert.equal(Store.normalizeDueDate("not-a-date"), null);
  assert.equal(Store.normalizeDueDate(""), null);
  assert.equal(Store.normalizeDueDate(null), null);
});

test("createTodo rejects blank and non-string input", function () {
  assert.equal(Store.createTodo(""), null);
  assert.equal(Store.createTodo("   "), null);
  assert.equal(Store.createTodo(null), null);
  assert.equal(Store.createTodo(42), null);
});

test("createTodo caps very long text", function () {
  const todo = Store.createTodo("a".repeat(500));
  assert.equal(todo.text.length, Store.MAX_TEXT_LENGTH);
});

test("addTodo appends without mutating the input array", function () {
  const original = [Store.createTodo("a", { id: "a", now: 1 })];
  const next = Store.addTodo(original, "  b  ", { id: "b", now: 2 });

  assert.equal(original.length, 1);
  assert.equal(next.length, 2);
  assert.equal(next[1].text, "b");
});

test("addTodo returns the same array when the text is blank", function () {
  const original = [];
  assert.equal(Store.addTodo(original, "   "), original);
});

test("toggleTodo flips only the matching item", function () {
  const todos = [
    { id: "a", text: "A", done: false, createdAt: 1 },
    { id: "b", text: "B", done: true, createdAt: 2 },
  ];

  const next = Store.toggleTodo(todos, "a");

  assert.equal(next[0].done, true);
  assert.equal(next[1].done, true);
  assert.equal(todos[0].done, false, "the original array must stay untouched");
});

test("toggleTodo keeps unknown ids unchanged", function () {
  const todos = [{ id: "a", text: "A", done: false, createdAt: 1 }];
  assert.deepEqual(Store.toggleTodo(todos, "missing"), todos);
});

test("removeTodo deletes one item", function () {
  const todos = [
    { id: "a", text: "A", done: false, createdAt: 1 },
    { id: "b", text: "B", done: false, createdAt: 2 },
  ];

  assert.deepEqual(
    Store.removeTodo(todos, "a").map(function (todo) {
      return todo.id;
    }),
    ["b"]
  );
});

test("clearCompleted removes only done items", function () {
  const todos = [
    { id: "a", text: "A", done: true, createdAt: 1 },
    { id: "b", text: "B", done: false, createdAt: 2 },
    { id: "c", text: "C", done: true, createdAt: 3 },
  ];

  assert.deepEqual(
    Store.clearCompleted(todos).map(function (todo) {
      return todo.id;
    }),
    ["b"]
  );
});

test("filterTodos supports all three filters", function () {
  const todos = [
    { id: "a", text: "A", done: false, createdAt: 1 },
    { id: "b", text: "B", done: true, createdAt: 2 },
  ];

  assert.deepEqual(
    Store.filterTodos(todos, "all").map(function (todo) {
      return todo.id;
    }),
    ["a", "b"]
  );
  assert.deepEqual(
    Store.filterTodos(todos, "active").map(function (todo) {
      return todo.id;
    }),
    ["a"]
  );
  assert.deepEqual(
    Store.filterTodos(todos, "completed").map(function (todo) {
      return todo.id;
    }),
    ["b"]
  );
  assert.deepEqual(
    Store.filterTodos(todos, "unknown").map(function (todo) {
      return todo.id;
    }),
    ["a", "b"]
  );
});

test("remainingCount and completedCount agree", function () {
  const todos = [
    { id: "a", text: "A", done: false, createdAt: 1 },
    { id: "b", text: "B", done: true, createdAt: 2 },
    { id: "c", text: "C", done: false, createdAt: 3 },
  ];

  assert.equal(Store.remainingCount(todos), 2);
  assert.equal(Store.completedCount(todos), 1);
  assert.equal(Store.remainingCount([]), 0);
  assert.equal(Store.completedCount([]), 0);
});

test("normalizeState falls back to a clean default state", function () {
  assert.deepEqual(Store.normalizeState(null), {
    version: Store.STATE_VERSION,
    theme: Store.DEFAULT_THEME,
    todos: [],
  });
});

test("normalizeState repairs malformed stored data", function () {
  const normalized = Store.normalizeState({
    version: 99,
    theme: "not-a-theme",
    todos: [
      { id: "keep", text: "  保留  ", done: true, createdAt: 10, dueDate: "2026-12-20" },
      { id: "keep", text: "重复 id", done: "yes", createdAt: "bad", dueDate: "2026-02-30" },
      { text: "缺少 id" },
      { id: "blank", text: "   " },
      null,
      "string",
    ],
  });

  assert.equal(normalized.version, Store.STATE_VERSION);
  assert.equal(normalized.theme, Store.DEFAULT_THEME);
  assert.equal(normalized.todos.length, 3);
  assert.equal(normalized.todos[0].id, "keep");
  assert.equal(normalized.todos[0].text, "保留");
  assert.equal(normalized.todos[0].done, true);
  assert.equal(normalized.todos[0].dueDate, "2026-12-20");
  assert.equal(normalized.todos[1].done, false);
  assert.equal(normalized.todos[1].dueDate, null);
  assert.notEqual(normalized.todos[1].id, "keep");
  assert.equal(normalized.todos[2].done, false);
  assert.equal(normalized.todos[2].dueDate, null);
  assert.ok(normalized.todos[2].id);
});

test("parseState handles empty, corrupt and valid payloads", function () {
  assert.equal(Store.parseState(""), null);
  assert.equal(Store.parseState("{not json"), null);
  assert.equal(Store.parseState(null), null);

  const parsed = Store.parseState(
    JSON.stringify({
      theme: "ocean",
      todos: [{ id: "1", text: "游泳", done: false, dueDate: "2026-12-24", createdAt: 5 }],
    })
  );

  assert.equal(parsed.theme, "ocean");
  assert.equal(parsed.todos[0].text, "游泳");
  assert.equal(parsed.todos[0].dueDate, "2026-12-24");
});

test("serializeState round-trips through parseState", function () {
  const state = {
    theme: "sakura",
    todos: [{ id: "1", text: "看花", done: true, dueDate: "2026-03-28", createdAt: 5 }],
  };

  const parsed = Store.parseState(Store.serializeState(state));

  assert.equal(parsed.theme, "sakura");
  assert.deepEqual(parsed.todos, state.todos);
  assert.equal(JSON.parse(Store.serializeState(state)).version, Store.STATE_VERSION);
});

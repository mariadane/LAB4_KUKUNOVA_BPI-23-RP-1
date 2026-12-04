"use strict";

const KEYS = { books: "readingList.books", filter: "readingList.filter", draft: "readingList.draft" };
const filters = ["all", "unread", "read"];
const form = document.querySelector("#book-form");
const input = document.querySelector("#title");
const error = document.querySelector("#input-error");
const list = document.querySelector("#book-list");
const empty = document.querySelector("#empty");
const counter = document.querySelector("#counter");
const warnings = document.querySelector("#warnings");
const filterButtons = document.querySelectorAll("[data-filter]");
const shownWarnings = new Set();

function warn(message) {
  if (shownWarnings.has(message)) return;
  shownWarnings.add(message);
  const p = document.createElement("p");
  p.textContent = message;
  warnings.append(p);
  warnings.hidden = false;
}

function validBooks(value) {
  if (!Array.isArray(value)) return false;
  const ids = new Set();
  return value.every(book => {
    if (!book || typeof book !== "object" || Array.isArray(book) ||
        typeof book.id !== "string" || !book.id.trim() || ids.has(book.id) ||
        typeof book.title !== "string" || !book.title.trim() || book.title !== book.title.trim() ||
        !["unread", "read"].includes(book.status)) return false;
    ids.add(book.id);
    return true;
  });
}

function loadBooks() {
  try {
    const raw = localStorage.getItem(KEYS.books);
    if (raw === null) return [];
    const parsed = JSON.parse(raw);
    if (!validBooks(parsed)) throw new Error("Invalid book data");
    return parsed;
  } catch (e) {
    warn("Не удалось прочитать список: данные повреждены или хранилище недоступно. Открыт пустой список. После добавления записи приложение попробует сохранить новый список.");
    return [];
  }
}

function loadFilter() {
  try {
    const value = localStorage.getItem(KEYS.filter);
    if (value === null) return "all";
    if (filters.includes(value)) return value;
    warn("Сохранённый фильтр некорректен. Выбран режим «Все».");
  } catch (e) {
    warn("Не удалось прочитать фильтр. Выбран режим «Все».");
  }
  return "all";
}

let books = loadBooks();
let activeFilter = loadFilter();

function saveBooks() {
  try {
    localStorage.setItem(KEYS.books, JSON.stringify(books));
  } catch (e) {
    warn("Не удалось сохранить список. Изменения доступны в памяти до перезагрузки страницы.");
  }
}

function saveFilter() {
  try {
    localStorage.setItem(KEYS.filter, activeFilter);
  } catch (e) {
    warn("Не удалось сохранить фильтр. Он сохранится только до перезагрузки страницы.");
  }
}

function restoreDraft() {
  try {
    input.value = sessionStorage.getItem(KEYS.draft) ?? "";
  } catch (e) {
    warn("Не удалось восстановить черновик: sessionStorage недоступен.");
  }
}

function saveDraft() {
  try {
    if (input.value === "") sessionStorage.removeItem(KEYS.draft);
    else sessionStorage.setItem(KEYS.draft, input.value);
  } catch (e) {
    warn("Не удалось сохранить черновик. После перезагрузки его восстановление не гарантируется.");
  }
}

function clearDraft() {
  try {
    sessionStorage.removeItem(KEYS.draft);
  } catch (e) {
    warn("Не удалось удалить сохранённый черновик. При перезагрузке старый текст может восстановиться.");
  }
}

function createId() {
  let id;
  do {
    id = globalThis.crypto?.randomUUID ? globalThis.crypto.randomUUID() :
      Date.now().toString(36) + "-" + Math.random().toString(36).slice(2);
  } while (books.some(book => book.id === id));
  return id;
}

function render() {
  list.replaceChildren();
  const visible = books.filter(book => activeFilter === "all" || book.status === activeFilter);
  filterButtons.forEach(button => {
    const selected = button.dataset.filter === activeFilter;
    button.classList.toggle("active", selected);
    button.setAttribute("aria-pressed", String(selected));
  });
  counter.textContent = `Всего: ${books.length} · Прочитано: ${books.filter(book => book.status === "read").length} · Показано: ${visible.length}`;
  empty.hidden = visible.length > 0;
  empty.textContent = activeFilter === "all" ? "Список пуст. Добавьте первую книгу." :
    activeFilter === "read" ? "Пока нет прочитанных книг." : "Нет книг к прочтению.";

  visible.forEach(book => {
    const li = document.createElement("li");
    li.className = "book";
    li.classList.toggle("read", book.status === "read");
    const label = document.createElement("label");
    label.className = "book-label";
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = book.status === "read";
    checkbox.setAttribute("aria-label", `Прочитано: ${book.title}`);
    checkbox.addEventListener("change", () => {
      book.status = checkbox.checked ? "read" : "unread";
      saveBooks();
      render();
    });
    const title = document.createElement("span");
    title.className = "book-title";
    title.textContent = book.title;
    label.append(checkbox, title);
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "delete";
    remove.textContent = "Удалить";
    remove.setAttribute("aria-label", `Удалить книгу: ${book.title}`);
    remove.addEventListener("click", () => {
      books = books.filter(item => item.id !== book.id);
      saveBooks();
      render();
    });
    li.append(label, remove);
    list.append(li);
  });
}

form.addEventListener("submit", event => {
  event.preventDefault();
  const title = input.value.trim();
  if (!title) {
    error.textContent = "Введите название: строка не должна быть пустой или состоять из пробелов.";
    input.setAttribute("aria-invalid", "true");
    input.focus();
    return;
  }
  books.push({ id: createId(), title, status: "unread" });
  saveBooks();
  input.value = "";
  clearDraft();
  error.textContent = "";
  input.removeAttribute("aria-invalid");
  render();
  input.focus();
});

input.addEventListener("input", () => {
  error.textContent = "";
  input.removeAttribute("aria-invalid");
  saveDraft();
});

filterButtons.forEach(button => button.addEventListener("click", () => {
  activeFilter = button.dataset.filter;
  saveFilter();
  render();
}));

restoreDraft();
saveFilter();
render();

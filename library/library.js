const get = id => document.getElementById(id);
const readers = [
  { id: "2", name: "alice", role: "Undergraduate", days: 14, limit: 5 },
  { id: "3", name: "ben", role: "Postgraduate", days: 30, limit: 10 },
  { id: "4", name: "chen", role: "Teaching staff", days: 60, limit: 10 },
];
const key = "knowbook.circulation.v2";
let state;
let books;
let copies;
let mine = false;
let view = "self";
const reader = () => readers[get("reader").selectedIndex];
const date = time => new Date(time).toLocaleDateString("en-GB");
const input = id => get(id).value.trim().toLowerCase();
const message = text => get("message").textContent = text;
const active = code => state.loans.find(loan => loan.code === code && !loan.returned);
const status = loan => loan.returned ? "Returned" : loan.due < Date.now() ? "Overdue" : "Borrowed";
const currentLoans = name => state.loans.filter(loan => loan.name === name && !loan.returned);
const available = copy => copy.status === "available" && !active(copy.code);
const matches = (book, query) => [book.title, book.author, book.isbn].some(value => value.toLowerCase().includes(query));

function plusDays(time, days) {
  const result = new Date(time);
  result.setDate(result.getDate() + days);
  return result.getTime();
}

function initialState() {
  const loans = [];
  const holds = [];
  const previous = JSON.parse(localStorage.getItem("knowbook.loans") || "{}");
  for (const book of books) {
    const record = previous[book.isbn];
    if (record?.hold) holds.push({ name: "alice", isbn: book.isbn });
    if (!record?.due) continue;
    const copy = book.copies.find(item => item.status === "available") ?? book.copies[0];
    loans.push({ ...record, name: "alice", code: copy.code, borrowed: plusDays(record.due, record.renewed ? -28 : -14) });
  }
  return { loans, holds };
}

function save(text) {
  localStorage.setItem(key, JSON.stringify(state));
  render();
  message(text);
}

function borrow(person, copy) {
  if (!person) return message("Reader not found. Use a demo username or ID.");
  if (!copy) return message("No copy found with that barcode.");
  if (!available(copy)) return message("This copy is unavailable.");
  const loans = currentLoans(person.name);
  if (loans.some(loan => status(loan) === "Overdue")) return message("Return overdue items first.");
  const titles = new Set(loans.map(loan => copies.get(loan.code).book.isbn));
  if (!titles.has(copy.book.isbn) && titles.size >= person.limit) return message("Borrowing limit reached.");
  const borrowed = Date.now();
  const due = plusDays(borrowed, person.days);
  state.loans.unshift({ name: person.name, code: copy.code, borrowed, due });
  state.holds = state.holds.filter(hold => hold.name !== person.name || hold.isbn !== copy.book.isbn);
  save(person.name + " borrowed " + copy.book.title + " · " + copy.code + " · Due " + date(due));
}

function giveBack(loan) {
  if (loan.returned) return;
  loan.returned = Date.now();
  save(loan.code + " returned by " + loan.name + " · " + date(loan.returned));
}

function renew(loan) {
  if (status(loan) !== "Borrowed" || loan.renewed) return message("This loan cannot be renewed.");
  if (state.holds.some(hold => hold.isbn === copies.get(loan.code).book.isbn)) {
    return message("Another reader has reserved this title.");
  }
  loan.renewed = true;
  loan.due = plusDays(loan.due, reader().days);
  save(loan.code + " renewed until " + date(loan.due));
}

function element(tag, value) {
  const item = document.createElement(tag);
  item.textContent = value;
  return item;
}

function button(label, action, disabled = false) {
  const item = element("button", label);
  item.disabled = disabled;
  item.onclick = action;
  return item;
}

function table(id, headings, rows) {
  if (!rows.length) return get(id).replaceChildren(element("p", "No matching records."));
  const grid = document.createElement("table");
  const header = grid.createTHead().insertRow();
  for (const heading of headings) header.append(element("th", heading));
  const body = grid.createTBody();
  for (const values of rows) {
    const row = body.insertRow();
    for (const value of values) row.insertCell().append(...[value].flat());
  }
  get(id).replaceChildren(grid);
}

function loanActions(loan) {
  const actions = [button("Return", () => giveBack(loan))];
  if (!loan.renewed && status(loan) === "Borrowed") actions.push(button("Renew", () => renew(loan)));
  return actions;
}

function renderSelf() {
  const person = reader();
  const loans = currentLoans(person.name);
  const titleCount = new Set(loans.map(loan => copies.get(loan.code).book.isbn)).size;
  get("limits").textContent = person.days + " days per loan · " + titleCount + " / " + person.limit + " titles borrowed";
  const query = input("query");
  const found = [...copies.values()].filter(copy => matches(copy.book, query) || copy.code.toLowerCase().includes(query));
  table("copies", ["Book", "Author", "Barcode", "Location", "Status", "Action"], found.map(copy => [
    copy.book.title, copy.book.author, copy.code, active(copy.code) ? "On loan" : copy.location,
    active(copy.code) ? "borrowed" : copy.status, button("Borrow", () => borrow(person, copy), !available(copy)),
  ]));
  const fields = loan => [copies.get(loan.code).book.title, loan.code, date(loan.borrowed), date(loan.due)];
  const labels = ["Book", "Barcode", "Borrowed", "Due date"];
  table("active", [...labels, "Status", "Action"], loans.map(loan => [...fields(loan), status(loan), loanActions(loan)]));
  table("returns", [...labels, "Returned"], state.loans.filter(loan => loan.name === person.name && loan.returned)
    .map(loan => [...fields(loan), date(loan.returned)]));
}

function renderDesk() {
  const records = state.loans.filter(loan => {
    const person = readers.find(item => item.name === loan.name);
    const copy = copies.get(loan.code);
    return (person.name.includes(input("who")) || person.id === input("who"))
      && (matches(copy.book, input("what")) || loan.code.toLowerCase().includes(input("what")))
      && (!get("status").value || get("status").value === status(loan));
  });
  table("records", ["Reader", "Book", "Barcode", "Borrowed", "Due date", "Returned", "Status", "Action"],
    records.map(loan => [loan.name, copies.get(loan.code).book.title, loan.code, date(loan.borrowed), date(loan.due),
      loan.returned ? date(loan.returned) : "—", status(loan),
      loan.returned ? "—" : button("Return for reader", () => giveBack(loan))]));
}

function renderCatalogue() {
  const person = reader();
  const loans = currentLoans(person.name);
  const holds = state.holds.filter(hold => hold.name === person.name);
  const results = [];
  for (const book of books) {
    const borrowed = loans.filter(loan => copies.get(loan.code).book === book);
    const hold = holds.find(item => item.isbn === book.isbn);
    const free = book.copies.filter(available);
    if (mine && !borrowed.length && !hold) continue;
    if (!matches(book, input("search"))) continue;
    if (get("category").value && get("category").value !== book.category) continue;
    if (input("stock") && Boolean(free.length) !== (input("stock") === "yes")) continue;
    const article = document.createElement("article");
    const cover = new Image();
    cover.alt = "";
    cover.loading = "lazy";
    cover.src = "covers/" + book.isbn + ".jpg";
    article.append(cover, element("h2", book.title), element("p", book.author),
      element("p", book.category + " · " + book.isbn), element("p", free.length + " available"));
    for (const loan of borrowed) {
      const row = document.createElement("div");
      row.className = "row";
      row.append(...loanActions(loan));
      article.append(element("p", loan.code + " · Due " + date(loan.due)), row);
    }
    if (hold) article.append(button("Cancel hold", () => {
      state.holds.splice(state.holds.indexOf(hold), 1);
      save("Hold cancelled.");
    }));
    if (!borrowed.length && free.length) {
      article.append(button("Borrow", () => borrow(person, free[0])));
    } else if (!borrowed.length && !hold) {
      article.append(button("Reserve", () => {
        state.holds.push({ name: person.name, isbn: book.isbn });
        save("Reserved " + book.title);
      }));
    }
    results.push(article);
  }
  get("shelf").setAttribute("aria-pressed", String(mine));
  get("shelf").textContent = mine ? "Back to catalogue" : "My loans & holds (" + (loans.length + holds.length) + ")";
  get("count").textContent = results.length + " titles";
  get("books").replaceChildren(...results);
}

function render() {
  for (const tab of document.querySelectorAll("[data-view]")) {
    const selected = tab.dataset.view === view;
    tab.setAttribute("aria-pressed", String(selected));
    get(tab.dataset.view).hidden = !selected;
  }
  get("reader").hidden = view === "desk";
  if (view === "self") renderSelf();
  if (view === "desk") renderDesk();
  if (view === "catalogue") renderCatalogue();
}

function clear(ids) {
  for (const id of ids) get(id).value = "";
  render();
}

try {
  books = await (await fetch("./books.json?v=copies")).json();
  copies = new Map();
  for (const book of books) {
    for (const copy of book.copies) {
      copy.book = book;
      copies.set(copy.code, copy);
    }
  }
  for (const person of readers) {
    get("reader").add(new Option(person.name + " · " + person.role, person.name));
    get("readers").append(new Option(person.role, person.name));
  }
  get("accounts").textContent = readers.map(person => person.name + " (ID " + person.id + ")").join(" · ");
  for (const category of [...new Set(books.map(book => book.category))].sort()) {
    get("category").add(new Option(category, category));
  }
  state = JSON.parse(localStorage.getItem(key)) ?? initialState();
  for (const tab of document.querySelectorAll("[data-view]")) {
    tab.onclick = () => {
      view = tab.dataset.view;
      message("");
      render();
    };
  }
  get("reader").onchange = () => {
    message("");
    render();
  };
  get("lookup").onsubmit = event => {
    event.preventDefault();
    message("");
    renderSelf();
  };
  get("assist").onsubmit = event => {
    event.preventDefault();
    const person = readers.find(item => [item.name, item.id].includes(input("user")));
    borrow(person, copies.get(input("barcode").toUpperCase()));
  };
  const filters = ["search", "category", "stock"];
  const recordFilters = ["who", "what", "status"];
  for (const id of [...filters, ...recordFilters]) get(id).oninput = render;
  get("clear-records").onclick = () => clear(recordFilters);
  get("clear").onclick = () => clear(filters);
  get("shelf").onclick = () => {
    mine = !mine;
    clear(filters);
  };
  window.addEventListener("storage", event => {
    if (event.key === key && event.newValue) {
      state = JSON.parse(event.newValue);
      render();
    }
  });
  render();
  message("");
} catch (error) {
  console.error(error);
  message("Could not load the catalogue. Please refresh.");
}

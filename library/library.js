const get = id => document.getElementById(id);
const loans = JSON.parse(localStorage.getItem("knowbook.loans") || "{}");
let mine = false;
let books = [];

function element(tag, value) {
  const item = document.createElement(tag);
  item.textContent = value;
  return item;
}

function change(book, action) {
  const current = loans[book.isbn];
  if (action === "Borrow") {
    const due = new Date();
    due.setDate(due.getDate() + 14);
    loans[book.isbn] = { due: due.getTime() };
  } else if (action === "Renew") {
    const due = new Date(current.due);
    due.setDate(due.getDate() + 14);
    current.due = due.getTime();
    current.renewed = true;
  } else if (action === "Reserve") {
    loans[book.isbn] = { hold: true };
  } else {
    delete loans[book.isbn];
  }
  localStorage.setItem("knowbook.loans", JSON.stringify(loans));
  render();
}

function card(book) {
  const record = loans[book.isbn];
  const article = document.createElement("article");
  const cover = new Image();
  cover.alt = "";
  cover.loading = "lazy";
  cover.src = "covers/" + book.isbn + ".jpg";
  const status = record?.due ? "Due " + new Date(record.due).toLocaleDateString("en-GB")
    : record?.hold ? "Reserved" : book.available ? book.available + " available" : "On loan";
  const stock = element("p", status);
  stock.className = "stock";
  article.append(cover, element("h2", book.title), element("p", book.author),
    element("p", book.category + " · " + book.isbn), stock);
  const actions = document.createElement("div");
  actions.className = "row";
  const labels = record?.due ? ["Return"] : record?.hold ? ["Cancel hold"] : [book.available ? "Borrow" : "Reserve"];
  if (record?.due && !record.renewed) labels.push("Renew");
  for (const label of labels) {
    const button = element("button", label);
    if (!record) button.className = "primary";
    button.onclick = () => change(book, label);
    actions.append(button);
  }
  article.append(actions);
  return article;
}

function render() {
  const query = get("search").value.trim().toLowerCase();
  const category = get("category").value;
  const stock = get("stock").value;
  const results = books.filter(book => {
    const record = loans[book.isbn];
    const available = book.available - Number(Boolean(record?.due)) > 0;
    return (!mine || record) && (!category || book.category === category)
      && (!stock || available === (stock === "yes"))
      && [book.title, book.author, book.isbn].some(value => value.toLowerCase().includes(query));
  });
  get("shelf").setAttribute("aria-pressed", String(mine));
  get("shelf").textContent = mine ? "Back to catalogue" : "My loans & holds (" + Object.keys(loans).length + ")";
  get("count").textContent = results.length + (mine ? " loans and holds" : " titles");
  get("books").replaceChildren(...results.map(card));
}

function resetFilters() {
  for (const id of ["search", "category", "stock"]) get(id).value = "";
  render();
}

try {
  books = await (await fetch("./books.json")).json();
  for (const category of [...new Set(books.map(book => book.category))].sort()) {
    get("category").add(new Option(category, category));
  }
  for (const id of ["search", "category", "stock"]) get(id).oninput = render;
  get("clear").onclick = resetFilters;
  get("shelf").onclick = () => {
    mine = !mine;
    resetFilters();
  };
  render();
} catch {
  get("count").textContent = "Could not load the catalogue. Please refresh.";
}

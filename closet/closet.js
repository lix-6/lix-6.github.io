const get = id => document.getElementById(id);
const templates = [
  { image: "t_shirt", name: "T-shirt", type: "Tops", warmth: 1, tag: "Exercise" },
  { image: "shirt", name: "Shirt", type: "Tops", warmth: 2, tag: "Work" },
  { image: "sweater", name: "Sweater", type: "Tops", warmth: 4, tag: "Class" },
  { image: "jeans", name: "Jeans", type: "Bottoms", warmth: 3, tag: "Any" },
  { image: "coat", name: "Coat", type: "Outerwear", warmth: 5, tag: "Outdoors" },
  { image: "sneakers", name: "Sneakers", type: "Shoes", warmth: 2, tag: "Any" },
];
const categories = ["Tops", "Bottoms", "Outerwear", "Shoes"];
const occasions = ["Class", "Work", "Exercise", "Outdoors"];
const storageKey = "smartcloset.wardrobe";
const wardrobe = JSON.parse(localStorage.getItem(storageKey)) ?? templates.slice();
let editing;
for (const type of categories) {
  get("category").add(new Option(type));
  get("type").add(new Option(type));
}
for (const occasion of occasions) {
  get("tag").add(new Option(occasion));
  get("occasion").add(new Option(occasion));
}
for (const item of templates) get("template").add(new Option(item.name, item.image));
for (let i = 1; i <= 5; i++) get("warmth").add(new Option(i + " / 5", i));

function photo(item) {
  const img = new Image();
  img.src = item.image + ".webp";
  img.alt = "";
  return img;
}

function suggest() {
  const temp = Number(get("weather").value);
  const occasion = get("occasion").value;
  const target = temp < 15 ? 5 : temp > 28 ? 1 : 2;
  const needCoat = temp < 15 || (occasion === "Outdoors" && temp < 25);
  const missing = [];
  const outfit = get("outfit");
  outfit.replaceChildren();
  function score(item) {
    return Math.abs(item.warmth - target) - (item.tag === occasion ? 1.5 : 0);
  }
  for (const type of categories) {
    if (type === "Outerwear" && !needCoat) continue;
    const best = wardrobe.filter(item => item.type === type).sort((a, b) => score(a) - score(b))[0];
    if (!best) {
      missing.push(type);
      continue;
    }
    const figure = document.createElement("figure");
    const caption = document.createElement("figcaption");
    caption.textContent = best.name;
    figure.append(photo(best), caption);
    outfit.append(figure);
  }
  get("reason").textContent = occasion + " · " + temp + "°C · Target warmth " + target + "/5."
    + (missing.length ? " Missing items · " + missing.join(", ") : "");
}

function fill(item) {
  get("template").value = item.image;
  for (const key of ["name", "type", "warmth", "tag"]) get(key).value = item[key];
}

function edit(index) {
  editing = index;
  get("editor-title").textContent = index === undefined ? "Add item" : "Edit item";
  fill(wardrobe[index] ?? templates[0]);
  get("editor").showModal();
}

function save() {
  localStorage.setItem(storageKey, JSON.stringify(wardrobe));
  render();
}

function render() {
  const grid = get("items");
  grid.replaceChildren();
  wardrobe.forEach((item, index) => {
    if (get("category").value && get("category").value !== item.type) return;
    const article = document.createElement("article");
    const title = document.createElement("h2");
    title.textContent = item.name;
    const info = document.createElement("p");
    info.textContent = item.type + " · " + item.tag + " · Warmth " + item.warmth + "/5";
    const actions = document.createElement("div");
    actions.className = "row";
    const change = document.createElement("button");
    change.textContent = "Edit";
    change.onclick = () => edit(index);
    const remove = document.createElement("button");
    remove.textContent = "Delete";
    remove.onclick = () => {
      if (!confirm("Remove " + item.name + " from your wardrobe?")) return;
      wardrobe.splice(index, 1);
      save();
    };
    actions.append(change, remove);
    article.append(photo(item), title, info, actions);
    grid.append(article);
  });
  get("empty").hidden = grid.childElementCount > 0;
  if (!get("suggestion").hidden) suggest();
}

get("template").onchange = () => fill(templates[get("template").selectedIndex]);
get("item-form").onsubmit = event => {
  event.preventDefault();
  wardrobe[editing ?? wardrobe.length] = {
    image: get("template").value, name: get("name").value.trim(),
    type: get("type").value, warmth: Number(get("warmth").value), tag: get("tag").value,
  };
  get("category").value = "";
  save();
  get("editor").close();
};
get("add").onclick = () => edit();
get("cancel").onclick = () => get("editor").close();
get("category").onchange = render;
function showSuggestion(show) {
  get("suggestion").hidden = !show;
  get("recommend").setAttribute("aria-pressed", String(show));
  get("recommend").textContent = show ? "Hide outfit" : "Suggest an outfit";
  if (show) suggest();
}
get("recommend").onclick = () => showSuggestion(get("suggestion").hidden);
get("weather").onchange = get("occasion").onchange = () => showSuggestion(true);
render();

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
let draft;
let photoVersion = 0;
const colours = { t_shirt: "White", shirt: "White", sweater: "Beige", jeans: "Blue", coat: "Beige", sneakers: "White" };
const tags = item => item.tags ?? (item.tag === "Any" ? [] : [item.tag]);
for (const type of categories) {
  get("category").add(new Option(type));
  get("type").add(new Option(type));
}
for (const occasion of occasions) {
  const label = document.createElement("label");
  const checkbox = document.createElement("input");
  checkbox.type = "checkbox";
  checkbox.value = occasion;
  label.append(checkbox, occasion);
  get("tags").append(label);
  get("occasion").add(new Option(occasion));
}
for (const item of templates) {
  const button = document.createElement("button");
  button.type = "button";
  button.dataset.image = item.image;
  button.append(photo(item), item.name);
  button.onclick = () => fill(item);
  get("templates").append(button);
}
for (let i = 1; i <= 5; i++) get("warmth").add(new Option(i + " / 5", i));

function photo(item) {
  const img = new Image();
  img.src = item.photo || item.image + ".webp";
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
    return Math.abs(item.warmth - target) - (tags(item).includes(occasion) ? 1.5 : 0);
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

function showPhoto() {
  get("preview").src = draft.photo || draft.image + ".webp";
  get("remove-photo").hidden = !draft.photo;
  for (const button of get("templates").children) {
    button.setAttribute("aria-pressed", String(button.dataset.image === draft.image));
  }
}

function showError(text) {
  get("photo-error").hidden = !text;
  get("photo-error").textContent = text;
}

function fill(item) {
  photoVersion++;
  get("save").disabled = false;
  showError("");
  draft = { ...item };
  for (const key of ["name", "type", "warmth"]) get(key).value = item[key];
  get("colour").value = item.colour ?? colours[item.image];
  for (const box of document.querySelectorAll("#tags input")) box.checked = tags(item).includes(box.value);
  showPhoto();
}

async function loadPhoto(file) {
  if (!file) return;
  const version = ++photoVersion;
  get("save").disabled = true;
  showError("");
  let bitmap;
  try {
    bitmap = await createImageBitmap(file);
    if (version !== photoVersion) return;
    const canvas = document.createElement("canvas");
    const scale = Math.min(1, 720 / Math.max(bitmap.width, bitmap.height));
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d");
    context.fillStyle = "white";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    draft.photo = canvas.toDataURL("image/jpeg", 0.82);
    showPhoto();
  } catch {
    if (version === photoVersion) showError("无法读取图片，请选择 JPG、PNG 或 WebP 图片。");
  } finally {
    bitmap?.close();
    if (version === photoVersion) get("save").disabled = false;
  }
}

for (const [button, input] of [["choose-photo", "album"], ["take-photo", "camera"]]) {
  get(button).onclick = () => get(input).click();
  get(input).onchange = event => {
    loadPhoto(event.target.files[0]);
    event.target.value = "";
  };
}
get("remove-photo").onclick = () => {
  photoVersion++;
  get("save").disabled = false;
  delete draft.photo;
  showError("");
  showPhoto();
};

function edit(index) {
  editing = index;
  get("editor-title").textContent = index === undefined ? "Add item" : "Edit item";
  fill(wardrobe[index] ?? templates[0]);
  get("editor").showModal();
}

function save(next) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(next));
  } catch {
    const error = "浏览器存储空间不足或不可用，修改未保存。请检查浏览器设置或清理部分衣物照片。";
    if (get("editor").open) showError(error);
    else alert(error);
    return false;
  }
  wardrobe.splice(0, wardrobe.length, ...next);
  render();
  return true;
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
    info.textContent = [item.type, item.colour ?? colours[item.image], tags(item).join(", ") || "Any", "Warmth " + item.warmth + "/5"].join(" · ");
    const actions = document.createElement("div");
    actions.className = "row";
    const change = document.createElement("button");
    change.textContent = "Edit";
    change.onclick = () => edit(index);
    const remove = document.createElement("button");
    remove.textContent = "Delete";
    remove.onclick = () => {
      if (!confirm("Remove " + item.name + " from your wardrobe?")) return;
      save(wardrobe.filter((_, position) => position !== index));
    };
    actions.append(change, remove);
    article.append(photo(item), title, info, actions);
    grid.append(article);
  });
  get("empty").hidden = grid.childElementCount > 0;
  if (!get("suggestion").hidden) suggest();
}

get("item-form").onsubmit = event => {
  event.preventDefault();
  if (get("save").disabled) return;
  const next = wardrobe.slice();
  next[editing ?? next.length] = {
    image: draft.image, photo: draft.photo, name: get("name").value.trim(),
    colour: get("colour").value.trim(), type: get("type").value, warmth: Number(get("warmth").value),
    tags: [...document.querySelectorAll("#tags input:checked")].map(box => box.value),
  };
  get("category").value = "";
  if (save(next)) get("editor").close();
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

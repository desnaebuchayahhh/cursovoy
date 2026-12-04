const DISHES = [
  {
    id: "ribeye",
    cat: "стейки",
    name: "Рибай",
    weight: "320 г",
    price: 1890,
    delivery: true,
    text: "Мраморная говядина, уголь, морская соль.",
    img: "https://images.unsplash.com/photo-1600891964092-4316c288032e?auto=format&fit=crop&w=900&q=70",
  },
  {
    id: "striploin",
    cat: "стейки",
    name: "Стриплойн",
    weight: "280 г",
    price: 1690,
    delivery: true,
    text: "Сочный стейк с перечной корочкой.",
    img: "https://images.unsplash.com/photo-1558030006-450675393462?auto=format&fit=crop&w=900&q=70",
  },
  {
    id: "tomahawk",
    cat: "стейки",
    name: "Томагавк",
    weight: "900 г",
    price: 4290,
    delivery: false,
    text: "На компанию. Только в зале — с косточкой не возим.",
    img: "https://images.unsplash.com/photo-1603360946369-dc9bb6258143?auto=format&fit=crop&w=900&q=70",
  },
  {
    id: "tartar",
    cat: "закуски",
    name: "Тартар из говядины",
    weight: "180 г",
    price: 890,
    delivery: false,
    text: "Рукола, пармезан, крутоны. Только в зале.",
    img: "https://images.unsplash.com/photo-1626645738193-a8c1d23d32f8?auto=format&fit=crop&w=900&q=70",
  },
  {
    id: "ribs",
    cat: "гриль",
    name: "Рёбра BBQ",
    weight: "450 г",
    price: 1290,
    delivery: true,
    text: "Томление 8 часов, соус домашний.",
    img: "https://images.unsplash.com/photo-1544025162-d766402d4b1d?auto=format&fit=crop&w=900&q=70",
  },
  {
    id: "burger",
    cat: "гриль",
    name: "Бургер The мясо",
    weight: "320 г",
    price: 790,
    delivery: true,
    text: "Котлета 180 г, чеддер, соус ресторана.",
    img: "https://images.unsplash.com/photo-1553979459-d2229ba7433b?auto=format&fit=crop&w=900&q=70",
  },
  {
    id: "caesar",
    cat: "салаты",
    name: "Цезарь с ростбифом",
    weight: "240 г",
    price: 690,
    delivery: true,
    text: "Ростбиф, яйцо, пармезан, соус домашний.",
    img: "https://images.unsplash.com/photo-1546793665-c74683f339c1?auto=format&fit=crop&w=900&q=70",
  },
  {
    id: "potato",
    cat: "гарниры",
    name: "Картофель гриль",
    weight: "200 г",
    price: 290,
    delivery: true,
    text: "С розмарином и чесночным маслом.",
    img: "https://images.unsplash.com/photo-1518013431117-eb1465fa5752?auto=format&fit=crop&w=900&q=70",
  },
];

const ICONS = {
  horn: `<svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
    <path d="M12 46c2-18 10-30 18-34 1 12-4 24-10 34" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/>
    <path d="M52 46c-2-18-10-30-18-34-1 12 4 24 10 34" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/>
    <circle cx="32" cy="42" r="8" stroke="currentColor" stroke-width="3"/>
  </svg>`,
  menu: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
    <path d="M4 7h16M4 12h16M4 17h16"/>
  </svg>`,
  close: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
    <path d="M6 6l12 12M18 6L6 18"/>
  </svg>`,
  user: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
    <circle cx="12" cy="8" r="3.2"/>
    <path d="M5 19c1.5-3.2 4-5 7-5s5.5 1.8 7 5"/>
  </svg>`,
  bag: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
    <path d="M6 8h12l-1 12H7L6 8z"/>
    <path d="M9 8V7a3 3 0 016 0v1"/>
  </svg>`,
};

function cart() {
  try {
    return JSON.parse(localStorage.getItem("horn-cart") || "[]");
  } catch {
    return [];
  }
}

function saveCart(items) {
  localStorage.setItem("horn-cart", JSON.stringify(items));
  renderCartCount();
}

function addToCart(id) {
  const dish = DISHES.find((d) => d.id === id);
  if (!dish) return;
  const items = cart();
  const found = items.find((x) => x.id === id);
  if (found) found.qty += 1;
  else items.push({ id, qty: 1 });
  saveCart(items);
  toast(`${dish.name} добавлен в заказ`);
}

function renderCartCount() {
  const el = document.querySelector("[data-cart-count]");
  if (!el) return;
  const n = cart().reduce((s, x) => s + x.qty, 0);
  el.textContent = n;
  el.hidden = n === 0;
}

function toast(text) {
  let el = document.querySelector(".toast");
  if (!el) {
    el = document.createElement("div");
    el.className = "toast";
    document.body.appendChild(el);
  }
  el.textContent = text;
  el.classList.add("is-on");
  clearTimeout(toast._t);
  toast._t = setTimeout(() => el.classList.remove("is-on"), 2200);
}

function header() {
  return `
    <header class="site-header">
      <a class="logo" href="index.html">${ICONS.horn}<span>The мясо</span></a>
      <nav class="header-nav">
        <a href="menu.html">Меню</a>
        <a href="booking.html">Бронь</a>
        <a href="delivery.html">Заказ</a>
        <a href="cabinet.html">Кабинет</a>
      </nav>
      <div class="header-actions">
        <a class="btn-pill only-narrow" href="delivery.html">Заказ</a>
        <a class="btn-circle cart-wrap" href="delivery.html" aria-label="Корзина">
          ${ICONS.bag}
          <span class="cart-count" data-cart-count hidden>0</span>
        </a>
        <a class="btn-circle" href="login.html" aria-label="Войти">${ICONS.user}</a>
        <button class="btn-circle only-narrow" data-menu-toggle aria-label="Меню">${ICONS.menu}</button>
      </div>
    </header>
    <div class="overlay-menu" data-overlay>
      <nav>
        <a href="menu.html">Меню<span>стейки, гриль, закуски</span></a>
        <a href="booking.html">Бронирование<span>стол и предзаказ блюд</span></a>
        <a href="delivery.html">Самовывоз<span>готовим к указанному времени</span></a>
        <a href="cabinet.html">Личный кабинет<span>история заказов и статусы</span></a>
        <a href="login.html">Вход<span>клиент или сотрудник</span></a>
      </nav>
    </div>
  `;
}

function footer() {
  return `
    <footer class="site-footer">
      <div class="logo">${ICONS.horn}<span>The мясо</span></div>
      <p>Мясной ресторан · Москва, ул. Грильхаус, 7 · ежедневно 12:00–23:00</p>
      <p><a href="tel:+74950001212">+7 (495) 000-12-12</a></p>
      <div class="links">
        <a href="menu.html">Меню</a>
        <a href="booking.html">Бронь</a>
        <a href="delivery.html">Заказ</a>
        <a href="cabinet.html">Кабинет</a>
        <a href="login.html">Сотрудникам</a>
      </div>
      <p>Курсовой прототип информационной системы. Не сеть THE БЫК.</p>
    </footer>
  `;
}

function mountChrome() {
  const h = document.querySelector("[data-header]");
  const f = document.querySelector("[data-footer]");
  if (h) h.outerHTML = header();
  if (f) f.outerHTML = footer();

  const overlay = document.querySelector("[data-overlay]");
  const toggle = document.querySelector("[data-menu-toggle]");
  if (toggle && overlay) {
    toggle.addEventListener("click", () => {
      const open = overlay.classList.toggle("is-open");
      document.body.classList.toggle("menu-open", open);
      toggle.innerHTML = open ? ICONS.close : ICONS.menu;
    });
  }
  renderCartCount();
}

function renderDishes(root, { cat = "все" } = {}) {
  if (!root) return;
  const list = DISHES.filter((d) => {
    if (cat !== "все" && d.cat !== cat) return false;
    return true;
  });
  root.innerHTML = list
    .map(
      (d) => `
      <article class="dish-card">
        <img src="${d.img}" alt="${d.name}" onerror="this.onerror=null;this.src='https://images.unsplash.com/photo-1600891964092-4316c288032e?auto=format&fit=crop&w=900&q=70'">
        <div class="dish-body">
          <h3>${d.name}</h3>
          <div class="dish-meta">
            <span>${d.weight}</span>
            <span class="price">${d.price} ₽</span>
          </div>
          <p>${d.text}</p>
          <button class="btn-pill" data-add="${d.id}">В заказ</button>
        </div>
      </article>`
    )
    .join("");
  root.querySelectorAll("[data-add]").forEach((btn) => {
    btn.addEventListener("click", () => addToCart(btn.dataset.add));
  });
}

function bindChips() {
  const chips = document.querySelector("[data-chips]");
  const grid = document.querySelector("[data-dishes]");
  if (!chips || !grid) return;
  chips.addEventListener("click", (e) => {
    const chip = e.target.closest("[data-cat]");
    if (!chip) return;
    chips.querySelectorAll(".chip").forEach((c) => c.classList.remove("is-active"));
    chip.classList.add("is-active");
    renderDishes(grid, { cat: chip.dataset.cat });
  });
}

function bindBooking() {
  const form = document.querySelector("[data-booking]");
  if (!form) return;
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(form));
    const pre = form.querySelector("[name=preorder]")?.checked;
    localStorage.setItem("horn-booking", JSON.stringify(data));
    toast(pre ? "Бронь и предзаказ приняты" : "Столик забронирован");
    if (pre) setTimeout(() => (location.href = "menu.html"), 900);
  });
}

function bindPickup() {
  const form = document.querySelector("[data-pickup]");
  if (!form) return;
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!cart().length) {
      toast("Корзина пуста");
      return;
    }
    toast("Самовывоз оформлен");
    saveCart([]);
  });
  const box = document.querySelector("[data-cart-box]");
  if (box) {
    const items = cart();
    if (!items.length) box.innerHTML = `<p class="form-note">Корзина пуста. Добавьте блюда из меню.</p>`;
    else {
      box.innerHTML = items
        .map((x) => {
          const d = DISHES.find((i) => i.id === x.id);
          if (!d) return "";
          return `<div class="cart-line"><span>${d.name} × ${x.qty}</span><span>${d.price * x.qty} ₽</span></div>`;
        })
        .join("");
    }
  }
}

function bindLogin() {
  document.querySelectorAll("[data-login]").forEach((form) => {
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const role = form.dataset.login;
      if (role === "client") location.href = "cabinet.html";
      else toast("Вход сотрудника: экран системы будет в следующей итерации");
    });
  });
}

document.addEventListener("DOMContentLoaded", () => {
  mountChrome();
  const grid = document.querySelector("[data-dishes]");
  if (grid) {
    renderDishes(grid);
    bindChips();
  }
  bindBooking();
  bindPickup();
  bindLogin();
});

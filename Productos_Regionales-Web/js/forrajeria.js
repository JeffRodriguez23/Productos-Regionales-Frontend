/* ============================
   FORRAJERIA PAGE (API) + UI
   - Catálogo + filtros + búsqueda + suggest + modal detalle
   - Promo modal (Cuenta DNI): 1 vez por día por usuario
   - Nav mobile: toggle menu (si existe .nav-toggle)
============================ */

(() => {
  "use strict";

  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));

  /* ============================
     CONFIG
  ============================ */

  const API = {
    baseUrl: "http://localhost:8080",
    products: "/api/forrajeria/products",
    categories: "/api/forrajeria/products/categories",
    makers: "/api/forrajeria/makers/options",
    search: "/api/forrajeria/products/search",
    suggest: "/api/forrajeria/products/suggest",
  };

  const PAGE_SIZE = 20;
  const SUGGEST_SIZE = 8;
  const placeholderImg = "assets/image/placeholder-product.png";

  const CHIP_TO_TYPE = {
    perros: "PERRO",
    gatos: "GATO",
    snacks: "BALANCEADOS",
    higiene: "ACCESORIOS",
  };

  /* ============================
     STATE
  ============================ */

  const state = {
    type: null,
    productSize: null,
    ageStage: null,
    minPrice: null,
    maxPrice: null,

    makerId: "all",
    makersIndex: new Map(),

    mode: "filter",
    searchWord: "",

    page: 1,
    totalPages: 1,
    totalElements: 0,

    items: [],
    featured: [],

    detailsCache: new Map(),
  };

  /* ============================
     DOM
  ============================ */

  const el = {
    categories: $("#categories"),
    brands: $("#brands"),

    featured: $("#featured"),
    grid: $("#productsGrid"),

    meta: $("#resultsMeta"),
    hint: $("#activeFiltersHint"),

    prev: $("#prevPage"),
    next: $("#nextPage"),
    pagerInfo: $("#pagerInfo"),

    priceMin: $("#priceMin"),
    priceMax: $("#priceMax"),
    applyBtn: $("#applyFilters"),
    clearBtn: $("#clearFilters"),

    searchForm: $("#searchForm"),
    q: $("#q"),

    chips: $$(".chip"),

    nav: $(".main-nav"),
    navToggle: $(".nav-toggle"),
    navMenu: $("#navMenu"),
  };

  /* ============================
     HELPERS
  ============================ */

  const safeText = (v) => (v == null ? "" : String(v));

  const prettyEnum = (v) => {
    const s = safeText(v);
    if (!s) return "";
    return s
      .toLowerCase()
      .replaceAll("_", " ")
      .replace(/\b\w/g, (m) => m.toUpperCase());
  };

  const prettyCategory = (v) => {
    const map = {
      PERRO: "Perros",
      GATO: "Gatos",
      BALANCEADOS: "Balanceados",
      ACCESORIOS: "Accesorios",
    };
    return map[v] || prettyEnum(v);
  };

  const money = (n) => {
    if (n == null || n === "") return "";
    const num = Number(n);
    if (Number.isNaN(num)) return String(n);
    return new Intl.NumberFormat("es-AR", {
      style: "currency",
      currency: "ARS",
    }).format(num);
  };

  /* ============================
     HTTP
  ============================ */

  const fetchJSON = async (url, options = {}) => {
    const res = await fetch(url, {
      ...options,
      headers: { Accept: "application/json", ...(options.headers || {}) },
    });

    const text = await res.text();
    let data = null;

    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = null;
    }

    if (!res.ok) {
      const msg = data?.message || `HTTP ${res.status}`;
      throw new Error(`${msg} (${url})`);
    }

    return data;
  };

  /* ============================
     URL BUILDERS
  ============================ */

  const buildFilterUrl = () => {
    const url = new URL(API.baseUrl + API.products);

    if (state.type) url.searchParams.set("type", state.type);
    if (state.productSize) url.searchParams.set("productSize", state.productSize);
    if (state.ageStage) url.searchParams.set("ageStage", state.ageStage);

    if (state.minPrice != null && state.minPrice !== "") {
      url.searchParams.set("minPrice", String(state.minPrice));
    }

    if (state.maxPrice != null && state.maxPrice !== "") {
      url.searchParams.set("maxPrice", String(state.maxPrice));
    }

    url.searchParams.set("page", String(state.page));
    url.searchParams.set("size", String(PAGE_SIZE));

    return url.toString();
  };

  const buildSearchUrl = () => {
    const url = new URL(API.baseUrl + API.search);
    url.searchParams.set("word", state.searchWord);
    url.searchParams.set("page", String(state.page));
    url.searchParams.set("size", String(PAGE_SIZE));
    return url.toString();
  };

  const buildSuggestUrl = (word) => {
    const url = new URL(API.baseUrl + API.suggest);
    url.searchParams.set("word", word);
    url.searchParams.set("page", "1");
    url.searchParams.set("size", String(SUGGEST_SIZE));
    return url.toString();
  };

  const buildDetailUrl = (id) =>
    `${API.baseUrl + API.products}/${encodeURIComponent(String(id))}`;

  /* ============================
     NORMALIZACIÓN
  ============================ */

  const normalizeProduct = (p) => {
    const id = p.id ?? p.productId ?? null;

    return {
      id,
      name: p.productName ?? p.name ?? "",
      makerName: p.nameMaker ?? p.makerName ?? p.maker?.name ?? "",

      ageStage: p.productAgeStage ?? "",
      flavor: p.productFlavor ?? p.flavor ?? "",
      protein: p.productProtein ?? "",
      weight: p.productWeight ?? p.weight ?? "",
      size: p.productSize ?? p.size ?? "",
      type: p.productType ?? p.type ?? "",

      price: p.productPrice ?? p.price ?? null,
      listPrice: p.productListPrice ?? null,

      description: p.productDescription ?? "",

      imageUrl: p.imageUrl ?? p.image ?? null,
    };
  };

  /* ============================
     RENDER
  ============================ */

  const productCard = (p) => {
    const img = p.imageUrl || placeholderImg;
    const title = safeText(p.name) || "Producto";
    const maker = safeText(p.makerName);
    const weight = safeText(p.weight);
    const size = safeText(p.size);
    const flavor = safeText(p.flavor);

    return `
      <article class="pcard" data-id="${p.id ?? ""}" role="button" tabindex="0" aria-label="Ver detalle de ${title}">
        <div class="pimg">
          <img
            src="${img}"
            alt="${title}"
            loading="lazy"
            decoding="async"
            onerror="this.onerror=null;this.src='${placeholderImg}'"
          >
        </div>

        <div class="pbody">
          <div class="ptitle">${title}</div>

          <div class="pmeta">
            ${maker ? `<span>🏷️ ${maker}</span>` : ""}
            ${weight ? `<span>⚖️ ${weight}</span>` : ""}
            ${size ? `<span>📦 ${prettyEnum(size)}</span>` : ""}
            ${flavor ? `<span>🍖 ${flavor}</span>` : ""}
          </div>

          <div class="pactions">
            <button class="btn btn-ghost" type="button" data-action="details">Ver detalle</button>
          </div>
        </div>
      </article>
    `;
  };

  const renderCategories = (cats) => {
    if (!el.categories) return;

    const all = [
      { value: "all", label: "Todos" },
      ...cats.map((c) => ({ value: c, label: prettyCategory(c) })),
    ];

    el.categories.innerHTML = all
      .map(
        (c) => `
        <label>
          <input type="radio" name="cat" value="${c.value}" ${c.value === "all" ? "checked" : ""}>
          ${c.label}
        </label>
      `
      )
      .join("");
  };

  const renderMakers = (makers) => {
    if (!el.brands) return;

    state.makersIndex.clear();
    makers.forEach((m) => state.makersIndex.set(String(m.id), m.name));

    const all = [{ id: "all", name: "Todas" }, ...makers.map((m) => ({ id: String(m.id), name: m.name }))];

    el.brands.innerHTML = all
      .map(
        (m) => `
        <label>
          <input type="radio" name="maker" value="${m.id}" ${m.id === "all" ? "checked" : ""}>
          ${m.name}
        </label>
      `
      )
      .join("");
  };

  const applyMakerFrontFilter = (items) => {
    if (state.makerId === "all") return items;
    const makerName = state.makersIndex.get(String(state.makerId));
    if (!makerName) return items;
    return items.filter((p) => safeText(p.makerName) === makerName);
  };

  const setMeta = () => {
    if (!el.meta) return;
    if (!state.totalElements) {
      el.meta.textContent = "Sin resultados";
    } else {
      el.meta.textContent = `Mostrando ${state.items.length} de ${state.totalElements} producto(s)`;
    }
  };

  const setHint = () => {
    if (!el.hint) return;

    const parts = [];

    if (state.type) parts.push(`Categoría: ${prettyCategory(state.type)}`);
    if (state.minPrice != null && state.minPrice !== "") parts.push(`Min: ${state.minPrice}`);
    if (state.maxPrice != null && state.maxPrice !== "") parts.push(`Max: ${state.maxPrice}`);

    if (state.makerId !== "all") {
      const makerName = state.makersIndex.get(String(state.makerId));
      if (makerName) parts.push(`Línea: ${makerName}`);
    }

    if (state.mode === "search" && state.searchWord) {
      parts.push(`Búsqueda: "${state.searchWord}"`);
    }

    el.hint.textContent = parts.length ? parts.join(" · ") : "Usá los filtros para refinar.";
  };

  const renderPager = () => {
    if (el.pagerInfo) el.pagerInfo.textContent = `Página ${state.page} / ${state.totalPages || 1}`;
    if (el.prev) el.prev.disabled = state.page <= 1;
    if (el.next) el.next.disabled = state.page >= (state.totalPages || 1);
  };

  const renderGrid = () => {
    if (!el.grid) return;
    el.grid.innerHTML = state.items.length ? state.items.map(productCard).join("") : "";
  };

  const renderFeatured = () => {
    if (!el.featured) return;
    const list = state.featured.slice(0, 6);
    el.featured.innerHTML = list.length ? list.map(productCard).join("") : "";
  };

  const renderAll = () => {
    setMeta();
    setHint();
    renderFeatured();
    renderGrid();
    renderPager();
  };

  /* ============================
     LOAD DATA
  ============================ */

  const loadFeatured = async () => {
    const url = new URL(API.baseUrl + API.products);
    url.searchParams.set("page", "1");
    url.searchParams.set("size", String(PAGE_SIZE));

    const page = await fetchJSON(url.toString());
    state.featured = (page?.content || []).map(normalizeProduct);
  };

  const loadCurrentPage = async () => {
    const url = state.mode === "search" ? buildSearchUrl() : buildFilterUrl();
    const page = await fetchJSON(url);

    const content = (page?.content || []).map(normalizeProduct);
    const filtered = applyMakerFrontFilter(content);

    state.items = filtered;
    state.totalPages = page?.totalPages ?? 1;
    state.totalElements = page?.totalElements ?? filtered.length;
  };

  const loadTaxonomy = async () => {
    try {
      const cats = await fetchJSON(API.baseUrl + API.categories);
      if (Array.isArray(cats)) renderCategories(cats);
    } catch (e) {
      console.warn("No se pudieron cargar categorías:", e.message);
    }

    try {
      const makers = await fetchJSON(API.baseUrl + API.makers);
      if (Array.isArray(makers)) renderMakers(makers);
    } catch (e) {
      console.warn("No se pudieron cargar líneas:", e.message);
    }
  };

  /* ============================
     AUTOCOMPLETE
  ============================ */

  let suggestBox = null;
  let suggestAbort = null;

  const ensureSuggestBox = () => {
    if (suggestBox) return suggestBox;
    if (!el.q) return null;

    const box = document.createElement("div");
    box.id = "suggestBox";

    box.style.position = "absolute";
    box.style.zIndex = "9999";
    box.style.background = "#fff";
    box.style.border = "1px solid rgba(15,34,54,.12)";
    box.style.borderRadius = "14px";
    box.style.boxShadow = "0 18px 40px rgba(0,0,0,.18)";
    box.style.overflow = "hidden";
    box.style.display = "none";
    box.style.maxHeight = "320px";
    box.style.overflowY = "auto";

    document.body.appendChild(box);
    suggestBox = box;

    const reposition = () => {
      const r = el.q.getBoundingClientRect();
      box.style.left = window.scrollX + r.left + "px";
      box.style.top = window.scrollY + r.bottom + 8 + "px";
      box.style.width = r.width + "px";
    };

    window.addEventListener("resize", reposition);
    window.addEventListener("scroll", reposition, { passive: true });
    reposition();

    return box;
  };

  const closeSuggest = () => {
    if (!suggestBox) return;
    suggestBox.style.display = "none";
    suggestBox.innerHTML = "";
  };

  const renderSuggest = (items) => {
    const box = ensureSuggestBox();
    if (!box) return;

    if (!items || !items.length) {
      closeSuggest();
      return;
    }

    box.innerHTML = items
      .map((s, idx) => {
        const maker = safeText(s.makerName);
        const name = safeText(s.productName);

        return `
          <button type="button"
            data-idx="${idx}"
            style="
              width:100%;
              text-align:left;
              border:0;
              background:#fff;
              padding:12px 12px;
              cursor:pointer;
              display:flex;
              gap:10px;
              align-items:center;
              font-family:Poppins,sans-serif;
            ">
            <span style="font-weight:700;color:rgba(15,34,54,.92)">${name}</span>
            ${maker ? `<span style="margin-left:auto;font-size:12px;color:rgba(15,34,54,.60)">🏷️ ${maker}</span>` : ""}
          </button>
        `;
      })
      .join("");

    box.style.display = "block";

    box.onclick = async (e) => {
      const btn = e.target.closest("button[data-idx]");
      if (!btn) return;

      const idx = Number(btn.getAttribute("data-idx"));
      const selected = items[idx];
      if (!selected) return;

      if (selected.id != null) {
        el.q.value = selected.productName || "";
        closeSuggest();
        await openProductModal(selected.id);
        return;
      }

      el.q.value = selected.productName;
      closeSuggest();
      runSearch(selected.productName);
    };
  };

  const debounce = (fn, ms = 220) => {
    let t = null;
    return (...args) => {
      clearTimeout(t);
      t = setTimeout(() => fn(...args), ms);
    };
  };

  const onSuggestInput = debounce(async () => {
    if (!el.q) return;

    const word = el.q.value.trim();
    if (word.length < 2) {
      closeSuggest();
      return;
    }

    try {
      if (suggestAbort) suggestAbort.abort();
      suggestAbort = new AbortController();

      const url = buildSuggestUrl(word);
      const page = await fetchJSON(url, { signal: suggestAbort.signal });

      renderSuggest(page?.content || []);
    } catch {
      closeSuggest();
    }
  }, 220);

  /* ============================
     MODAL DETALLE
  ============================ */

  let modalEl = null;
  let modalOpen = false;

  const ensureModal = () => {
    if (modalEl) return modalEl;

    const overlay = document.createElement("div");
    overlay.id = "productModalOverlay";
    overlay.setAttribute("aria-hidden", "true");
    overlay.style.position = "fixed";
    overlay.style.inset = "0";
    overlay.style.background = "rgba(0,0,0,.45)";
    overlay.style.backdropFilter = "blur(2px)";
    overlay.style.zIndex = "10000";
    overlay.style.display = "none";
    overlay.style.padding = "20px";
    overlay.style.overflowY = "auto";

    overlay.innerHTML = `
      <div id="productModal"
           role="dialog"
           aria-modal="true"
           style="
             max-width: 980px;
             margin: 40px auto;
             background: #fff;
             border-radius: 18px;
             box-shadow: 0 30px 80px rgba(0,0,0,.35);
             overflow: hidden;
             border: 1px solid rgba(15,34,54,.10);
           ">
        <div style="display:flex;justify-content:space-between;align-items:center;padding:14px 16px;border-bottom:1px solid rgba(15,34,54,.08)">
          <strong style="color:rgba(15,34,54,.92)">Detalle del producto</strong>
          <button type="button" id="pmClose" class="btn btn-ghost" style="cursor:pointer">Cerrar</button>
        </div>
        <div id="productModalBody" style="padding:16px">Cargando…</div>
      </div>
    `;

    document.body.appendChild(overlay);
    modalEl = overlay;

    overlay.addEventListener("click", (e) => {
      const modal = $("#productModal", overlay);
      if (e.target === overlay && modal) closeProductModal();
      if (e.target?.id === "pmClose" || e.target?.id === "pmClose2") closeProductModal();
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && modalOpen) closeProductModal();
    });

    return overlay;
  };

  const closeProductModal = () => {
    if (!modalEl) return;
    modalEl.style.display = "none";
    modalEl.setAttribute("aria-hidden", "true");
    modalOpen = false;
  };

  const setModalBody = (html) => {
    const overlay = ensureModal();
    const body = $("#productModalBody", overlay);
    if (body) body.innerHTML = html;
  };

  const getProductDetail = async (id) => {
    const key = String(id);
    if (state.detailsCache.has(key)) return state.detailsCache.get(key);

    const data = await fetchJSON(buildDetailUrl(id));
    const detail = normalizeProduct(data);
    state.detailsCache.set(key, detail);
    return detail;
  };

  const buildRecommendations = (current) => {
    const pool = [...(state.items || []), ...(state.featured || [])]
      .filter((p) => p && p.id != null)
      .reduce(
        (acc, p) => {
          if (!acc.map.has(String(p.id))) {
            acc.map.set(String(p.id), true);
            acc.list.push(p);
          }
          return acc;
        },
        { map: new Map(), list: [] }
      ).list;

    const excludeId = String(current.id);

    let items = pool.filter(
      (p) =>
        String(p.id) !== excludeId &&
        safeText(p.makerName) &&
        safeText(current.makerName) &&
        safeText(p.makerName) === safeText(current.makerName)
    );

    let label = current.makerName ? `Misma línea: ${current.makerName}` : "Recomendados";

    if (items.length < 4) {
      const more = pool.filter(
        (p) =>
          String(p.id) !== excludeId &&
          safeText(p.type) &&
          safeText(current.type) &&
          safeText(p.type) === safeText(current.type)
      );
      items = [...new Map([...items, ...more].map((x) => [String(x.id), x])).values()];
      if (!current.makerName && current.type) label = `Mismo tipo: ${prettyCategory(current.type)}`;
    }

    items = items.slice(0, 8);
    return { items, label };
  };

  const buildDetailHTML = (p) => {
    const img = p.imageUrl || placeholderImg;
    const recs = buildRecommendations(p);

    return `
      <style>
        .product-detail-layout{
          display:grid;
          grid-template-columns:360px 1fr;
          gap:18px;
          align-items:start;
        }

        .product-detail-image-box{
          border:1px solid rgba(15,34,54,.08);
          border-radius:16px;
          overflow:hidden;
          background:#fafafa;
        }

        .product-detail-image{
          width:100%;
          max-height:360px;
          object-fit:contain;
          display:block;
          background:#fff;
        }

        .product-detail-title{
          margin:0 0 10px;
          font-size:22px;
          color:rgba(15,34,54,.92);
        }

        .product-detail-price{
          display:flex;
          gap:16px;
          align-items:baseline;
          margin-bottom:10px;
          flex-wrap:wrap;
        }

        .product-detail-price strong{
          font-size:22px;
        }

        .product-detail-tags{
          display:flex;
          gap:10px;
          flex-wrap:wrap;
          margin-bottom:10px;
        }

        .product-detail-tag{
          font-size:12px;
          padding:6px 10px;
          border-radius:999px;
          background:rgba(15,34,54,.06);
        }

        .product-detail-attrs{
          display:grid;
          grid-template-columns:1fr 1fr;
          gap:10px;
          margin:14px 0;
        }

        .product-detail-attr{
          padding:10px;
          border:1px solid rgba(15,34,54,.08);
          border-radius:12px;
        }

        .product-detail-actions{
          display:flex;
          gap:10px;
          margin-top:14px;
          flex-wrap:wrap;
        }

        .product-detail-recs{
          margin-top:20px;
          border-top:1px solid rgba(15,34,54,.08);
          padding-top:16px;
        }

        .product-detail-recs-head{
          display:flex;
          align-items:center;
          justify-content:space-between;
          gap:12px;
          margin-bottom:10px;
          flex-wrap:wrap;
        }

        .product-detail-recs-grid{
          display:grid;
          grid-template-columns:repeat(4, minmax(0,1fr));
          gap:12px;
        }

        .product-detail-rec-card{
          text-align:left;
          border:1px solid rgba(15,34,54,.08);
          border-radius:14px;
          background:#fff;
          padding:10px;
          cursor:pointer;
        }

        .product-detail-rec-img{
          height:110px;
          border-radius:12px;
          background:#fafafa;
          display:flex;
          align-items:center;
          justify-content:center;
          overflow:hidden;
        }

        .product-detail-rec-img img{
          max-width:100%;
          max-height:100%;
          object-fit:contain;
          display:block;
        }

        .product-detail-rec-title{
          margin-top:8px;
          font-weight:700;
          color:rgba(15,34,54,.92);
          font-size:13px;
          line-height:1.2;
        }

        .product-detail-rec-maker{
          margin-top:4px;
          font-size:12px;
          color:rgba(15,34,54,.60);
        }

        @media (max-width: 768px){
          #productModal{
            margin:12px auto !important;
            width:min(100%, 100%) !important;
          }

          #productModalBody{
            padding:12px !important;
          }

          .product-detail-layout{
            grid-template-columns:1fr;
            gap:14px;
          }

          .product-detail-image{
            max-height:220px;
          }

          .product-detail-attrs{
            grid-template-columns:1fr;
          }

          .product-detail-recs-grid{
            grid-template-columns:repeat(2, minmax(0,1fr));
          }

          .product-detail-rec-img{
            height:96px;
          }

          .product-detail-title{
            font-size:20px;
            line-height:1.2;
          }

          .product-detail-price strong{
            font-size:20px;
          }
        }

        @media (max-width: 420px){
          .product-detail-recs-grid{
            grid-template-columns:1fr 1fr;
            gap:10px;
          }

          .product-detail-rec-card{
            padding:8px;
          }

          .product-detail-rec-img{
            height:84px;
          }
        }
      </style>

      <div class="product-detail-layout">
        <div class="product-detail-image-box">
          <img
            src="${img}"
            alt="${safeText(p.name)}"
            class="product-detail-image"
            onerror="this.onerror=null;this.src='${placeholderImg}'"
          >
        </div>

        <div>
          <div class="product-detail-tags">
            ${p.makerName ? `<span class="product-detail-tag">🏷️ ${safeText(p.makerName)}</span>` : ""}
            ${p.type ? `<span class="product-detail-tag">📌 ${prettyCategory(p.type)}</span>` : ""}
            ${p.ageStage ? `<span class="product-detail-tag">🐾 ${prettyEnum(p.ageStage)}</span>` : ""}
          </div>

          <h2 class="product-detail-title">${safeText(p.name)}</h2>

          <div class="product-detail-price">
            ${p.price != null ? `<strong>${money(p.price)}</strong>` : ""}
            ${p.listPrice != null ? `<span style="color:rgba(15,34,54,.55);text-decoration:line-through">${money(p.listPrice)}</span>` : ""}
          </div>

          <div class="product-detail-attrs">
            ${p.weight ? `<div class="product-detail-attr"><strong>⚖️ Peso</strong><div>${safeText(p.weight)}</div></div>` : ""}
            ${p.size ? `<div class="product-detail-attr"><strong>📦 Tamaño</strong><div>${prettyEnum(p.size)}</div></div>` : ""}
            ${p.flavor ? `<div class="product-detail-attr"><strong>🍖 Sabor</strong><div>${safeText(p.flavor)}</div></div>` : ""}
            ${p.protein ? `<div class="product-detail-attr"><strong>💪 Proteína</strong><div>${safeText(p.protein)}</div></div>` : ""}
          </div>

          ${p.description ? `
            <div style="margin-top:12px">
              <strong style="display:block;margin-bottom:6px">Descripción</strong>
              <p style="margin:0;color:rgba(15,34,54,.75);line-height:1.5">${safeText(p.description)}</p>
            </div>
          ` : ""}

          <div class="product-detail-actions">
            <button type="button" class="btn btn-primary" style="cursor:pointer"
              onclick="window.open('https://wa.me/5492214281519','_blank')">
              Consultar por WhatsApp
            </button>
            <button type="button" class="btn btn-ghost" style="cursor:pointer" id="pmClose2">Cerrar</button>
          </div>
        </div>
      </div>

      <div class="product-detail-recs">
        <div class="product-detail-recs-head">
          <strong style="color:rgba(15,34,54,.92)">Recomendados</strong>
          <span style="font-size:12px;color:rgba(15,34,54,.60)">${recs.label}</span>
        </div>

        ${recs.items.length ? `
          <div class="product-detail-recs-grid">
            ${recs.items
              .map(
                (r) => `
              <button type="button" data-rec-id="${r.id}" class="product-detail-rec-card">
                <div class="product-detail-rec-img">
                  <img src="${r.imageUrl || placeholderImg}" alt="${safeText(r.name)}"
                       onerror="this.onerror=null;this.src='${placeholderImg}'">
                </div>
                <div class="product-detail-rec-title">
                  ${safeText(r.name)}
                </div>
                <div class="product-detail-rec-maker">
                  ${r.makerName ? `🏷️ ${safeText(r.makerName)}` : ""}
                </div>
              </button>
            `
              )
              .join("")}
          </div>
        ` : `<div style="color:rgba(15,34,54,.6)">No hay recomendaciones disponibles todavía.</div>`}
      </div>
    `.trim();
  };

  const openProductModal = async (id) => {
    const overlay = ensureModal();
    overlay.style.display = "block";
    overlay.setAttribute("aria-hidden", "false");
    modalOpen = true;

    setModalBody(`<div style="padding:18px;color:rgba(15,34,54,.75)">Cargando detalle…</div>`);

    try {
      const detail = await getProductDetail(id);
      setModalBody(buildDetailHTML(detail));

      overlay.onclick = async (e) => {
        const recBtn = e.target.closest("button[data-rec-id]");
        if (recBtn) {
          const recId = recBtn.getAttribute("data-rec-id");
          if (recId) await openProductModal(recId);
          return;
        }

        const modal = $("#productModal", overlay);
        if (e.target === overlay && modal) closeProductModal();

        if (e.target?.id === "pmClose" || e.target?.id === "pmClose2") {
          closeProductModal();
        }
      };
    } catch (err) {
      console.error(err);
      setModalBody(`
        <div style="padding:18px">
          <strong style="color:rgba(15,34,54,.92)">No se pudo cargar el detalle</strong>
          <div style="margin-top:8px;color:rgba(15,34,54,.75)">${safeText(err.message)}</div>
          <div style="margin-top:12px">
            <button type="button" class="btn btn-ghost" id="pmClose2">Cerrar</button>
          </div>
        </div>
      `);
    }
  };

  /* ============================
     ACTIONS
  ============================ */

  const refresh = async () => {
    await loadCurrentPage();
    renderAll();
  };

  const runSearch = async (word) => {
    const w = (word || "").trim();
    if (!w) return;

    state.mode = "search";
    state.searchWord = w;
    state.page = 1;

    await refresh();
  };

  /* ============================
     EVENTS
  ============================ */

  const bindEvents = () => {
    el.categories?.addEventListener("change", async (e) => {
      const input = e.target;
      if (!(input instanceof HTMLInputElement)) return;
      if (input.name !== "cat") return;

      state.type = input.value === "all" ? null : input.value;
      state.mode = "filter";
      state.searchWord = "";
      state.page = 1;

      await refresh();
    });

    el.brands?.addEventListener("change", async (e) => {
      const input = e.target;
      if (!(input instanceof HTMLInputElement)) return;
      if (input.name !== "maker") return;

      state.makerId = input.value;
      state.page = 1;

      await refresh();
    });

    el.applyBtn?.addEventListener("click", async () => {
      const min = el.priceMin?.value?.trim() ?? "";
      const max = el.priceMax?.value?.trim() ?? "";

      state.minPrice = min !== "" ? Number(min) : null;
      state.maxPrice = max !== "" ? Number(max) : null;

      state.mode = "filter";
      state.searchWord = "";
      state.page = 1;

      await refresh();
    });

    el.clearBtn?.addEventListener("click", async () => {
      state.type = null;
      state.productSize = null;
      state.ageStage = null;
      state.minPrice = null;
      state.maxPrice = null;

      state.makerId = "all";
      state.mode = "filter";
      state.searchWord = "";
      state.page = 1;

      if (el.priceMin) el.priceMin.value = "";
      if (el.priceMax) el.priceMax.value = "";

      const catAll = document.querySelector('input[name="cat"][value="all"]');
      if (catAll) catAll.checked = true;

      const makerAll = document.querySelector('input[name="maker"][value="all"]');
      if (makerAll) makerAll.checked = true;

      await refresh();
    });

    el.prev?.addEventListener("click", async () => {
      if (state.page <= 1) return;
      state.page -= 1;
      await refresh();
    });

    el.next?.addEventListener("click", async () => {
      if (state.page >= state.totalPages) return;
      state.page += 1;
      await refresh();
    });

    el.chips?.forEach((btn) => {
      btn.addEventListener("click", async () => {
        const chip = btn.getAttribute("data-chip");
        const type = CHIP_TO_TYPE[chip];
        if (!type) return;

        state.type = type;
        state.mode = "filter";
        state.searchWord = "";
        state.page = 1;

        const radio = document.querySelector(`input[name="cat"][value="${type}"]`);
        if (radio) radio.checked = true;

        await refresh();
      });
    });

    el.searchForm?.addEventListener("submit", async (e) => {
      e.preventDefault();
      closeSuggest();
      await runSearch(el.q?.value ?? "");
    });

    el.q?.addEventListener("input", onSuggestInput);
    el.q?.addEventListener("focus", onSuggestInput);
    el.q?.addEventListener("blur", () => setTimeout(closeSuggest, 160));

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeSuggest();
    });

    const onOpenDetailFromEvent = async (e) => {
      const btn = e.target.closest("button[data-action]");
      const card = e.target.closest(".pcard");
      if (!card) return;

      const id = card.getAttribute("data-id");
      if (!id) return;

      if (!btn && e.target.closest("a, button, input, select, textarea")) return;

      await openProductModal(id);
    };

    el.grid?.addEventListener("click", onOpenDetailFromEvent);
    el.featured?.addEventListener("click", onOpenDetailFromEvent);

    el.grid?.addEventListener("keydown", async (e) => {
      if (e.key !== "Enter") return;
      const card = e.target.closest(".pcard");
      if (!card) return;
      const id = card.getAttribute("data-id");
      if (!id) return;
      await openProductModal(id);
    });

    el.featured?.addEventListener("keydown", async (e) => {
      if (e.key !== "Enter") return;
      const card = e.target.closest(".pcard");
      if (!card) return;
      const id = card.getAttribute("data-id");
      if (!id) return;
      await openProductModal(id);
    });

    if (el.nav && el.navToggle && el.navMenu) {
      el.navToggle.addEventListener("click", () => {
        const open = el.nav.classList.toggle("menu-open");
        el.navToggle.setAttribute("aria-expanded", String(open));
      });

      el.navMenu.addEventListener("click", (e) => {
        const a = e.target.closest("a");
        if (!a) return;
        el.nav.classList.remove("menu-open");
        el.navToggle.setAttribute("aria-expanded", "false");
      });

      document.addEventListener("click", (e) => {
        if (!el.nav.classList.contains("menu-open")) return;
        if (e.target.closest(".main-nav")) return;
        el.nav.classList.remove("menu-open");
        el.navToggle.setAttribute("aria-expanded", "false");
      });
    }
  };

  /* ============================
     INIT
  ============================ */

  (async () => {
    try {
      await loadTaxonomy();

      try {
        await loadFeatured();
      } catch (e) {
        console.warn("No se pudieron cargar destacados:", e.message);
        state.featured = [];
      }

      await refresh();
      bindEvents();
    } catch (err) {
      console.error(err);
      if (el.meta) el.meta.textContent = "Error cargando catálogo (revisá API/URL).";
    }
  })();
})();

/* ============================
   ✅ PROMO MODAL (1 vez por día)
   Usa tu HTML: .promo-modal + .promo-backdrop + .promo-close
============================ */
(() => {
  const modal = document.querySelector(".promo-modal");
  const backdrop = document.querySelector(".promo-backdrop");
  const closeBtn = document.querySelector(".promo-close");

  if (!modal || !backdrop || !closeBtn) return;

  const STORAGE_KEY = "ra_promo_closed_day";

  const todayKey = () => {
    const d = new Date();
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    return `${yyyy}-${mm}-${dd}`;
  };

  const openPromo = () => {
    document.body.classList.add("promo-lock");
    modal.classList.remove("is-closing");
    modal.classList.add("is-open");
    modal.setAttribute("aria-hidden", "false");
    setTimeout(() => closeBtn.focus(), 0);
  };

  const closePromo = () => {
    localStorage.setItem(STORAGE_KEY, todayKey());
    modal.classList.add("is-closing");

    setTimeout(() => {
      modal.classList.remove("is-open");
      modal.classList.remove("is-closing");
      modal.setAttribute("aria-hidden", "true");
      document.body.classList.remove("promo-lock");
    }, 220);
  };

  if (localStorage.getItem(STORAGE_KEY) !== todayKey()) {
    openPromo();
  }

  closeBtn.addEventListener("click", closePromo);
  backdrop.addEventListener("click", closePromo);

  window.addEventListener("keydown", (e) => {
    if (!modal.classList.contains("is-open")) return;
    if (e.key === "Escape") closePromo();
  });
})();












/* ============================
   LEGUMBRERIA PAGE (API) + UI
   - Catálogo + filtros + búsqueda + suggest + modal detalle
   - Suggest unificado con forrajería
   - Sin miniaturas en suggest
   - Promo modal (Cuenta DNI): 1 vez por día
============================ */

(() => {
  "use strict";

  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));

  /* ============================
     CONFIG
  ============================ */

  const CONFIG = {
    PAGE_SIZE: 20,
    SUGGEST_SIZE: 8,
    RELATED_SIZE: 4,
    RECS_SIZE: 8,
    SPEC_DISCOVERY_SIZE: 120,

    PLACEHOLDER_IMG: "assets/image/placeholder-product.png",
    WHATSAPP_URL: "https://wa.me/5492214281519",

    API: {
      baseUrl: "http://localhost:8080",
      categories: "/api/legumbreria/categories",
      groceries: "/api/legumbreria/groceries",
      search: "/api/legumbreria/groceries/search",
      suggest: "/api/legumbreria/groceries/suggest",
      detail: "/api/legumbreria/groceries",
      origins: "/api/legumbreria/admin/groceries/origins"
    },

    CHIP_TO_KEYWORD: {
      legumbres: "legumbre",
      semillas: "semilla",
      harinas: "harina",
      frutos_secos: "fruto"
    },

    MARQUEE_ICONS: [
      "assets/brands/legumbreria/cerveza_cuzqueña_logo.png",
      "assets/brands/legumbreria/chola_de_oro_logo.png",
      "assets/brands/legumbreria/milo_logo.png",
      "assets/brands/legumbreria/ajinomoto_logo.png",
      "assets/brands/legumbreria/sublime_logo.png",
      "assets/brands/legumbreria/cerveza_pilsen_logo.png"
    ]
  };

  /* ============================
     STATE
  ============================ */

  const state = {
    categoryId: null,
    origin: null,
    minPrice: null,
    maxPrice: null,

    specSelected: new Set(),
    specOptions: [],
    originOptions: [],

    mode: "filter",
    searchWord: "",

    page: 1,
    totalPages: 1,
    totalElements: 0,

    categories: [],
    items: [],
    featured: [],
    detailsCache: new Map(),

    req: {
      pageAbort: null,
      suggestAbort: null,
      detailAbort: null,
      relatedAbort: null,
      taxAbort: null,
      featuredAbort: null,
      specAbort: null,
      recsAbort: null,
      originAbort: null
    },

    suggestSeq: 0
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
    origin: $("#origin"),
    sort: $("#sort"),
    applyBtn: $("#applyFilters"),
    clearBtn: $("#clearFilters"),
    searchForm: $("#searchForm"),
    searchWrap: $(".store-search"),
    q: $("#q"),
    chips: $$(".chip"),
    nav: $(".main-nav"),
    navToggle: $(".nav-toggle"),
    navMenu: $("#navMenu"),
    marqueeTrack: $("#marqueeTrack"),
    emptyState: $("#emptyState"),
    resetEmpty: $("#resetEmpty")
  };

  /* ============================
     HELPERS
  ============================ */

  const safeText = (v) => (v == null ? "" : String(v));

  const escapeHtml = (value) =>
    String(value)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#39;");

  const prettyEnum = (v) => {
    const s = safeText(v);
    if (!s) return "";
    return s
      .toLowerCase()
      .replaceAll("_", " ")
      .replace(/\b\w/g, (m) => m.toUpperCase());
  };

  const money = (n) => {
    const num = Number(n);
    return new Intl.NumberFormat("es-AR", {
      style: "currency",
      currency: "ARS"
    }).format(Number.isFinite(num) ? num : 0);
  };

  const debounce = (fn, delay = 260) => {
    let timer = null;
    return (...args) => {
      clearTimeout(timer);
      timer = setTimeout(() => fn(...args), delay);
    };
  };

  const clampPage = () => {
    if (state.page < 1) state.page = 1;
    if (state.page > (state.totalPages || 1)) state.page = state.totalPages || 1;
  };

  const resetToFilterMode = () => {
    state.mode = "filter";
    state.searchWord = "";
  };

  const setLoadingMeta = (text = "Cargando productos…") => {
    if (el.meta) el.meta.textContent = text;
  };

  const abortIfAny = (key) => {
    const controller = state.req[key];
    if (controller) controller.abort();
    state.req[key] = null;
  };

  const findCategoryByName = (name) => {
    const normalized = safeText(name).trim().toLowerCase();
    if (!normalized) return null;

    return (
      state.categories.find(
        (c) => safeText(c.categoryName).trim().toLowerCase() === normalized
      ) || null
    );
  };

  /* ============================
     HTTP
  ============================ */

  const fetchJSON = async (url, options = {}) => {
    const response = await fetch(url, {
      ...options,
      headers: {
        Accept: "application/json",
        ...(options.headers || {})
      }
    });

    const text = await response.text();
    let data = null;

    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = null;
    }

    if (!response.ok) {
      const message = data?.message || `HTTP ${response.status}`;
      throw new Error(`${message} (${url})`);
    }

    return data;
  };

  /* ============================
     URL BUILDERS
  ============================ */

  const buildCategoriesUrl = () => {
    const url = new URL(CONFIG.API.baseUrl + CONFIG.API.categories);
    url.searchParams.set("page", "0");
    url.searchParams.set("size", "80");
    return url.toString();
  };

  const buildOriginsUrl = () => CONFIG.API.baseUrl + CONFIG.API.origins;

  const appendSpecsToUrl = (url) => {
    if (!state.specSelected.size) return;
    for (const spec of state.specSelected) {
      if (spec) url.searchParams.append("specification", String(spec));
    }
  };

  const buildFilterUrl = () => {
    const url = new URL(CONFIG.API.baseUrl + CONFIG.API.groceries);

    if (state.categoryId != null) url.searchParams.set("categoryId", String(state.categoryId));
    if (state.origin) url.searchParams.set("origin", state.origin);
    if (state.minPrice != null && state.minPrice !== "") url.searchParams.set("minPrice", String(state.minPrice));
    if (state.maxPrice != null && state.maxPrice !== "") url.searchParams.set("maxPrice", String(state.maxPrice));

    appendSpecsToUrl(url);

    url.searchParams.set("page", String(Math.max(0, state.page - 1)));
    url.searchParams.set("size", String(CONFIG.PAGE_SIZE));

    return url.toString();
  };

  const buildSearchUrl = () => {
    const url = new URL(CONFIG.API.baseUrl + CONFIG.API.search);
    url.searchParams.set("word", state.searchWord);
    url.searchParams.set("page", String(Math.max(0, state.page - 1)));
    url.searchParams.set("size", String(CONFIG.PAGE_SIZE));
    return url.toString();
  };

  const buildSuggestUrl = (word) => {
    const url = new URL(CONFIG.API.baseUrl + CONFIG.API.suggest);
    url.searchParams.set("word", word);
    url.searchParams.set("page", "0");
    url.searchParams.set("size", String(CONFIG.SUGGEST_SIZE));
    return url.toString();
  };

  const buildDetailUrl = (id) =>
    `${CONFIG.API.baseUrl + CONFIG.API.detail}/${encodeURIComponent(String(id))}`;

  const buildRelatedUrl = (categoryId) => {
    const url = new URL(CONFIG.API.baseUrl + CONFIG.API.groceries);
    url.searchParams.set("categoryId", String(categoryId));
    url.searchParams.set("page", "0");
    url.searchParams.set("size", String(CONFIG.RELATED_SIZE + 1));
    return url.toString();
  };

  const buildFeaturedUrl = () => {
    const url = new URL(CONFIG.API.baseUrl + CONFIG.API.groceries);
    url.searchParams.set("page", "0");
    url.searchParams.set("size", String(CONFIG.PAGE_SIZE));
    return url.toString();
  };

  const buildSpecDiscoveryUrl = () => {
    const url = new URL(CONFIG.API.baseUrl + CONFIG.API.groceries);
    if (state.categoryId != null) {
      url.searchParams.set("categoryId", String(state.categoryId));
    }
    url.searchParams.set("page", "0");
    url.searchParams.set("size", String(CONFIG.SPEC_DISCOVERY_SIZE));
    return url.toString();
  };

  const buildRecsByCategoryUrl = (categoryId) => {
    const url = new URL(CONFIG.API.baseUrl + CONFIG.API.groceries);
    url.searchParams.set("categoryId", String(categoryId));
    url.searchParams.set("page", "0");
    url.searchParams.set("size", String(CONFIG.RECS_SIZE + 1));
    return url.toString();
  };

  const buildRecsBySpecUrl = (spec) => {
    const url = new URL(CONFIG.API.baseUrl + CONFIG.API.groceries);
    url.searchParams.append("specification", String(spec));
    url.searchParams.set("page", "0");
    url.searchParams.set("size", String(CONFIG.RECS_SIZE + 1));
    return url.toString();
  };

  /* ============================
     NORMALIZACIÓN
  ============================ */

  const normalizeProduct = (product) => ({
    id: product.id ?? null,
    name: product.groceryName ?? product.name ?? "",
    origin: product.groceryOrigin ?? product.origin ?? "",
    description: product.groceryDescription ?? product.description ?? "",
    imageUrl: safeText(product.imageUrl).trim() || null,
    specification: Array.isArray(product.specification)
      ? product.specification
      : product.specification
      ? Array.from(product.specification)
      : [],
    price: product.groceryPrice ?? product.price ?? null,
    listPrice: product.groceryListPrice ?? product.listPrice ?? null,
    categoryName: product.categoryName ?? ""
  });

  /* ============================
     RENDER
  ============================ */

  const productCard = (product) => {
    const image = product.imageUrl || CONFIG.PLACEHOLDER_IMG;
    const title = safeText(product.name) || "Producto";
    const origin = prettyEnum(product.origin);
    const category = safeText(product.categoryName);

    const specs = Array.isArray(product.specification) ? product.specification : [];
    const prettySpecs = specs.map(prettyEnum).filter(Boolean);
    const specText = prettySpecs.length ? prettySpecs.slice(0, 3).join(" · ") : "";

    return `
      <article class="pcard" data-id="${product.id ?? ""}" role="button" tabindex="0" aria-label="Ver detalle de ${escapeHtml(title)}">
        <div class="pimg">
          <img
            src="${image}"
            alt="${escapeHtml(title)}"
            loading="lazy"
            decoding="async"
            draggable="false"
            onerror="this.onerror=null;this.src='${CONFIG.PLACEHOLDER_IMG}'"
          >
        </div>

        <div class="pbody">
          <div class="ptitle">${escapeHtml(title)}</div>

          <div class="pmeta">
            ${category ? `<span>🧾 ${escapeHtml(category)}</span>` : ""}
            ${origin ? `<span>🌎 ${escapeHtml(origin)}</span>` : ""}
            ${specText ? `<span>🧪 ${escapeHtml(specText)}</span>` : ""}
          </div>

          <div class="pactions">
            <button class="btn btn-ghost" type="button" data-action="details">Ver detalle</button>
          </div>
        </div>
      </article>
    `;
  };

  const renderCategories = (categories) => {
    if (!el.categories) return;

    const allOptions = [
      { value: "all", label: "Todos" },
      ...categories.map((category) => ({
        value: String(category.id),
        label: safeText(category.categoryName)
      }))
    ];

    el.categories.innerHTML = allOptions
      .map((option) => {
        const checked =
          (option.value === "all" && state.categoryId == null) ||
          (option.value !== "all" && String(state.categoryId) === option.value);

        return `
          <label>
            <input type="radio" name="cat" value="${option.value}" ${checked ? "checked" : ""}>
            ${escapeHtml(option.label)}
          </label>
        `;
      })
      .join("");
  };

  const renderSpecs = (specs) => {
    if (!el.brands) return;

    const list = Array.isArray(specs) ? specs.slice() : [];
    list.sort((a, b) => safeText(a).localeCompare(safeText(b), "es", { sensitivity: "base" }));

    const selected = new Set();
    for (const spec of state.specSelected) {
      if (list.includes(spec)) selected.add(spec);
    }
    state.specSelected = selected;

    el.brands.innerHTML = `
      <label>
        <input type="radio" name="specAll" value="all" ${state.specSelected.size === 0 ? "checked" : ""}>
        Todas
      </label>
      ${
        list.length
          ? list
              .map((spec) => {
                const checked = state.specSelected.has(spec);
                return `
                  <label>
                    <input type="checkbox" name="spec" value="${escapeHtml(spec)}" ${checked ? "checked" : ""}>
                    ${escapeHtml(prettyEnum(spec))}
                  </label>
                `;
              })
              .join("")
          : `<div class="muted" style="padding:6px 8px;font-size:12px">No hay líneas para mostrar.</div>`
      }
    `;
  };

  const renderOrigins = (origins) => {
    if (!el.origin) return;

    el.origin.innerHTML = `
      <option value="">Todos</option>
      ${
        origins.length
          ? origins
              .map(
                (origin) =>
                  `<option value="${escapeHtml(origin.value)}">${escapeHtml(origin.label)}</option>`
              )
              .join("")
          : ""
      }
    `;

    if (state.origin) el.origin.value = state.origin;
  };

  const setMeta = () => {
    if (!el.meta) return;
    el.meta.textContent = !state.totalElements
      ? "Sin resultados"
      : `Mostrando ${state.items.length} de ${state.totalElements} producto(s)`;
  };

  const setHint = () => {
    if (!el.hint) return;

    const parts = [];

    if (state.categoryId != null) {
      const category = state.categories.find((item) => String(item.id) === String(state.categoryId));
      if (category) parts.push(`Categoría: ${safeText(category.categoryName)}`);
    }

    if (state.origin) parts.push(`Origen: ${prettyEnum(state.origin)}`);

    if (state.specSelected.size) {
      parts.push(
        `Líneas: ${Array.from(state.specSelected)
          .slice(0, 3)
          .map(prettyEnum)
          .join(", ")}${state.specSelected.size > 3 ? "…" : ""}`
      );
    }

    if (state.minPrice != null && state.minPrice !== "") parts.push(`Min: ${state.minPrice}`);
    if (state.maxPrice != null && state.maxPrice !== "") parts.push(`Max: ${state.maxPrice}`);

    if (state.mode === "search" && state.searchWord) {
      parts.unshift(`Búsqueda: "${state.searchWord}"`);
    }

    el.hint.textContent = parts.length ? parts.join(" · ") : "Usá los filtros para refinar.";
  };

  const renderPager = () => {
    if (el.pagerInfo) el.pagerInfo.textContent = `Página ${state.page} de ${state.totalPages || 1}`;
    if (el.prev) el.prev.disabled = state.page <= 1;
    if (el.next) el.next.disabled = state.page >= (state.totalPages || 1);
  };

  const renderGrid = () => {
    if (!el.grid) return;
    el.grid.innerHTML = state.items.length ? state.items.map(productCard).join("") : "";
    if (el.emptyState) el.emptyState.hidden = state.items.length !== 0;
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

  const renderMarquee = () => {
    const track = el.marqueeTrack;
    if (!track) return;

    const icons = (CONFIG.MARQUEE_ICONS || []).filter(Boolean);
    if (!icons.length) return;

    const doubled = icons.concat(icons);

    track.innerHTML = doubled
      .map(
        (src) => `
        <div class="marquee-item" role="img" aria-label="Línea / Marca">
          <img
            src="${src}"
            alt=""
            loading="lazy"
            decoding="async"
            draggable="false"
            onerror="this.onerror=null;this.style.opacity='.35';"
          />
        </div>
      `
      )
      .join("");
  };

  /* ============================
     SPECS DISCOVERY
  ============================ */

  const extractSpecsFromProducts = (products) => {
    const set = new Set();
    for (const product of products || []) {
      const specs = Array.isArray(product?.specification) ? product.specification : [];
      for (const spec of specs) {
        const key = safeText(spec).trim();
        if (key) set.add(key);
      }
    }
    return Array.from(set);
  };

  const loadSpecsCatalog = async () => {
    abortIfAny("specAbort");
    const controller = new AbortController();
    state.req.specAbort = controller;

    try {
      const page = await fetchJSON(buildSpecDiscoveryUrl(), { signal: controller.signal });
      const products = (page?.content || []).map(normalizeProduct);
      const specs = extractSpecsFromProducts(products);

      state.specOptions = specs;
      renderSpecs(state.specOptions);
    } catch (error) {
      console.warn("No se pudieron descubrir líneas (specs):", error.message);
      state.specOptions = [];
      renderSpecs([]);
    }
  };

  /* ============================
     LOAD DATA
  ============================ */

  const loadTaxonomy = async () => {
    abortIfAny("taxAbort");
    const controller = new AbortController();
    state.req.taxAbort = controller;

    try {
      const page = await fetchJSON(buildCategoriesUrl(), { signal: controller.signal });
      const content = Array.isArray(page?.content) ? page.content : [];

      state.categories = content
        .map((category) => ({
          id: category.id,
          categoryName: category.categoryName
        }))
        .filter((category) => category.id != null && safeText(category.categoryName).trim());

      renderCategories(state.categories);
    } catch (error) {
      console.warn("No se pudieron cargar categorías:", error.message);
      state.categories = [];
      renderCategories([]);
    }

    await Promise.all([loadSpecsCatalog(), loadOriginsCatalog()]);
  };

  const loadOriginsCatalog = async () => {
    abortIfAny("originAbort");
    const controller = new AbortController();
    state.req.originAbort = controller;

    try {
      const data = await fetchJSON(buildOriginsUrl(), { signal: controller.signal });
      const list = Array.isArray(data) ? data : [];

      state.originOptions = list
        .map((item) => ({
          value: safeText(item.value).trim(),
          label: safeText(item.label).trim()
        }))
        .filter((item) => item.value && item.label);

      renderOrigins(state.originOptions);
    } catch (error) {
      console.warn("No se pudieron cargar los orígenes:", error.message);
      state.originOptions = [];
      renderOrigins([]);
    }
  };

  const loadFeatured = async () => {
    abortIfAny("featuredAbort");
    const controller = new AbortController();
    state.req.featuredAbort = controller;

    const page = await fetchJSON(buildFeaturedUrl(), { signal: controller.signal });
    const content = Array.isArray(page?.content) ? page.content : [];
    state.featured = content.map(normalizeProduct).slice(0, 6);
  };

  const loadPage = async () => {
    abortIfAny("pageAbort");
    const controller = new AbortController();
    state.req.pageAbort = controller;

    const url = state.mode === "search" ? buildSearchUrl() : buildFilterUrl();
    const page = await fetchJSON(url, { signal: controller.signal });

    const content = Array.isArray(page?.content) ? page.content : [];
    state.items = content.map(normalizeProduct);
    state.totalPages = Number(page?.totalPages || 1);
    state.totalElements = Number(page?.totalElements || 0);

    clampPage();
  };

  const refresh = async () => {
    setLoadingMeta();
    closeSuggest();
    await loadPage();
    renderAll();
  };

  const runSearch = async (word) => {
    const w = safeText(word).trim();
    if (!w) {
      resetToFilterMode();
      state.page = 1;
      await refresh();
      return;
    }

    state.mode = "search";
    state.searchWord = w;
    state.page = 1;

    await refresh();
  };

  /* ============================
     SUGGEST
  ============================ */

  let suggestBox = null;

  const ensureSuggestBox = () => {
    if (suggestBox) return suggestBox;
    if (!el.q) return null;

    const box = document.createElement("div");
    box.id = "suggestBox";
    box.className = "search-suggest-box";
    box.style.display = "none";

    document.body.appendChild(box);
    suggestBox = box;

    const reposition = () => {
      if (!el.q || !suggestBox) return;
      const r = el.q.getBoundingClientRect();
      suggestBox.style.left = `${window.scrollX + r.left}px`;
      suggestBox.style.top = `${window.scrollY + r.bottom + 8}px`;
      suggestBox.style.width = `${r.width}px`;
    };

    box.__reposition = reposition;

    window.addEventListener("resize", reposition);
    window.addEventListener("scroll", reposition, { passive: true });

    reposition();

    return box;
  };

  const closeSuggest = () => {
    if (!suggestBox) return;
    suggestBox.style.display = "none";
    suggestBox.innerHTML = "";
    suggestBox.__items = [];
  };

  const openSuggest = () => {
    const box = ensureSuggestBox();
    if (!box) return;
    box.__reposition?.();
    box.style.display = "block";
  };

  const renderSuggestState = (message) => {
    const box = ensureSuggestBox();
    if (!box) return;

    box.innerHTML = `<div class="search-suggest-state">${escapeHtml(message)}</div>`;
    box.__items = [];
    openSuggest();
  };

  const renderSuggest = (items) => {
    const box = ensureSuggestBox();
    if (!box) return;

    if (!items || !items.length) {
      closeSuggest();
      return;
    }

    box.__items = items;

    box.innerHTML = items
      .map((item, index) => {
        const title = safeText(item.name || item.groceryName || "Producto");
        const category = safeText(item.categoryName || "");
        const origin = prettyEnum(item.origin || item.groceryOrigin || "");
        const meta = [category, origin].filter(Boolean).join(" · ");

        return `
          <button class="search-suggest-item" type="button" data-idx="${index}">
            <span class="search-suggest-copy">
              <strong>${escapeHtml(title)}</strong>
              ${meta ? `<small>${escapeHtml(meta)}</small>` : ""}
            </span>
            ${origin ? `<span class="search-suggest-meta">${escapeHtml(origin)}</span>` : ""}
          </button>
        `;
      })
      .join("");

    openSuggest();
  };

  const loadSuggest = async (word) => {
    const query = safeText(word).trim();

    abortIfAny("suggestAbort");

    if (query.length < 2) {
      closeSuggest();
      return;
    }

    const seq = ++state.suggestSeq;
    const controller = new AbortController();
    state.req.suggestAbort = controller;

    renderSuggestState("Buscando productos...");

    try {
      const data = await fetchJSON(buildSuggestUrl(query), {
        signal: controller.signal
      });

      if (seq !== state.suggestSeq) return;

      let rawItems = [];
      if (Array.isArray(data)) rawItems = data;
      else if (Array.isArray(data?.content)) rawItems = data.content;

      const items = rawItems.map(normalizeProduct);

      if (safeText(el.q?.value).trim().length < 2) {
        closeSuggest();
        return;
      }

      renderSuggest(items);
    } catch (error) {
      if (error.name === "AbortError") return;
      console.warn("Error cargando sugerencias:", error.message);
      closeSuggest();
    }
  };

  /* ============================
     MODAL / DETAIL
  ============================ */

  const ensureProductModal = () => {
    let overlay = document.getElementById("productModalOverlay");
    if (overlay) return overlay;

    overlay = document.createElement("div");
    overlay.id = "productModalOverlay";
    overlay.style.position = "fixed";
    overlay.style.inset = "0";
    overlay.style.background = "rgba(8,16,22,.55)";
    overlay.style.backdropFilter = "blur(8px)";
    overlay.style.webkitBackdropFilter = "blur(8px)";
    overlay.style.zIndex = "9998";
    overlay.style.display = "none";
    overlay.style.alignItems = "center";
    overlay.style.justifyContent = "center";
    overlay.style.padding = "12px";

    overlay.innerHTML = `
      <div id="productModal" role="dialog" aria-modal="true" aria-labelledby="productModalTitle">
        <div style="display:flex;justify-content:flex-end;padding:10px 12px 0;">
          <button id="productModalClose" class="btn btn-ghost" type="button">Cerrar</button>
        </div>
        <div id="productModalBody"></div>
      </div>
    `;

    document.body.appendChild(overlay);

    const close = () => {
      overlay.style.display = "none";
      document.documentElement.classList.remove("product-modal-lock");
      document.body.classList.remove("product-modal-lock");
    };

    overlay.addEventListener("click", (event) => {
      if (event.target === overlay) close();
    });

    overlay.querySelector("#productModalClose")?.addEventListener("click", close);

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && overlay.style.display === "flex") close();
    });

    return overlay;
  };

  const getProductDetail = async (id) => {
    const key = String(id);

    if (state.detailsCache.has(key)) {
      return state.detailsCache.get(key);
    }

    abortIfAny("detailAbort");
    const controller = new AbortController();
    state.req.detailAbort = controller;

    const data = await fetchJSON(buildDetailUrl(id), { signal: controller.signal });
    const normalized = normalizeProduct(data);
    state.detailsCache.set(key, normalized);

    return normalized;
  };

  const loadRelatedProducts = async (product) => {
    try {
      if (!product.categoryName) return [];

      const category = findCategoryByName(product.categoryName);
      if (!category) return [];

      abortIfAny("relatedAbort");
      const controller = new AbortController();
      state.req.relatedAbort = controller;

      const page = await fetchJSON(buildRelatedUrl(category.id), {
        signal: controller.signal
      });

      const list = (page?.content || []).map(normalizeProduct);

      return list
        .filter((item) => String(item.id) !== String(product.id))
        .slice(0, CONFIG.RELATED_SIZE);
    } catch {
      return [];
    }
  };

  const loadRecommendedProducts = async (product) => {
    try {
      const spec = Array.isArray(product.specification)
        ? product.specification[0]
        : null;

      let list = [];

      if (spec) {
        abortIfAny("recsAbort");
        const controller = new AbortController();
        state.req.recsAbort = controller;

        const page = await fetchJSON(buildRecsBySpecUrl(spec), {
          signal: controller.signal
        });

        list = (page?.content || []).map(normalizeProduct);
      } else if (product.categoryName) {
        const category = findCategoryByName(product.categoryName);

        if (category) {
          abortIfAny("recsAbort");
          const controller = new AbortController();
          state.req.recsAbort = controller;

          const page = await fetchJSON(buildRecsByCategoryUrl(category.id), {
            signal: controller.signal
          });

          list = (page?.content || []).map(normalizeProduct);
        }
      }

      return list
        .filter((item) => String(item.id) !== String(product.id))
        .slice(0, CONFIG.RECS_SIZE);
    } catch {
      return [];
    }
  };

  const renderMiniProductCard = (product) => {
    const image = product.imageUrl || CONFIG.PLACEHOLDER_IMG;

    return `
      <button class="product-detail-rec-card" type="button" data-open-product="${product.id}">
        <div class="product-detail-rec-img">
          <img src="${image}" alt="${escapeHtml(safeText(product.name))}" onerror="this.onerror=null;this.src='${CONFIG.PLACEHOLDER_IMG}'" />
        </div>
        <div class="product-detail-rec-title">${escapeHtml(safeText(product.name))}</div>
        <div class="product-detail-rec-meta">${escapeHtml(prettyEnum(product.origin))}</div>
      </button>
    `;
  };

  const renderProductDetail = (product) => {
    const image = product.imageUrl || CONFIG.PLACEHOLDER_IMG;

    const specs = Array.isArray(product.specification)
      ? product.specification.map(prettyEnum).filter(Boolean)
      : [];

    const tags = [
      product.categoryName ? `🧾 ${product.categoryName}` : "",
      product.origin ? `🌎 ${prettyEnum(product.origin)}` : "",
      ...specs.map((spec) => `🧪 ${spec}`)
    ].filter(Boolean);

    return `
      <div class="product-detail-layout">
        <div class="product-detail-image-box">
          <img
            class="product-detail-image"
            src="${image}"
            alt="${escapeHtml(safeText(product.name))}"
            onerror="this.onerror=null;this.src='${CONFIG.PLACEHOLDER_IMG}'"
          />
        </div>

        <div class="product-detail-info">
          <h2 id="productModalTitle" class="product-detail-title">${escapeHtml(safeText(product.name))}</h2>

          <div class="product-detail-price">
            <strong>${money(product.price)}</strong>
            ${
              product.listPrice && Number(product.listPrice) > Number(product.price)
                ? `<span>${money(product.listPrice)}</span>`
                : ""
            }
          </div>

          <div class="product-detail-tags">
            ${tags.map((tag) => `<span class="product-detail-tag">${escapeHtml(tag)}</span>`).join("")}
          </div>

          <div class="product-detail-description">
            <strong>Descripción</strong>
            <p>${escapeHtml(safeText(product.description) || "Sin descripción disponible.")}</p>
          </div>

          <div class="product-detail-actions">
            <a class="btn btn-primary" href="${CONFIG.WHATSAPP_URL}" target="_blank" rel="noopener">
              Consultar por WhatsApp
            </a>
            <button class="btn btn-ghost" type="button" id="modalCloseInline">Cerrar</button>
          </div>

          <div class="product-detail-related" id="productDetailRelatedBlock">
            <div class="product-detail-section-head">
              <strong>Relacionados</strong>
              <span>Misma categoría</span>
            </div>
            <div class="product-detail-recs-grid" id="productDetailRelatedGrid">
              <div class="muted">Cargando relacionados...</div>
            </div>
          </div>

          <div class="product-detail-recommendations" id="productDetailRecsBlock">
            <div class="product-detail-section-head">
              <strong>Recomendados</strong>
              <span>Según tus intereses</span>
            </div>
            <div class="product-detail-recs-grid" id="productDetailRecsGrid">
              <div class="muted">Cargando recomendaciones...</div>
            </div>
          </div>
        </div>
      </div>
    `;
  };

  const openProductModal = async (id) => {
    const overlay = ensureProductModal();
    const body = overlay.querySelector("#productModalBody");

    overlay.style.display = "flex";
    document.documentElement.classList.add("product-modal-lock");
    document.body.classList.add("product-modal-lock");

    body.innerHTML = `
      <div class="empty-state" style="min-height:220px;">
        <h3>Cargando detalle...</h3>
        <p class="muted">Esperá un momento.</p>
      </div>
    `;

    try {
      const product = await getProductDetail(id);
      body.innerHTML = renderProductDetail(product);

      const recommendationButtons = $$("[data-open-product]", body);
      recommendationButtons.forEach((button) => {
        button.addEventListener("click", async () => {
          const nextId = button.getAttribute("data-open-product");
          if (!nextId) return;
          await openProductModal(nextId);
        });
      });

      const closeInline = document.getElementById("modalCloseInline");
      if (closeInline) {
        closeInline.addEventListener("click", () => {
          overlay.style.display = "none";
          document.documentElement.classList.remove("product-modal-lock");
          document.body.classList.remove("product-modal-lock");
        });
      }

      const related = await loadRelatedProducts(product);
      const recommendations = await loadRecommendedProducts(product);

      const relatedGrid = document.getElementById("productDetailRelatedGrid");
      const recommendationsGrid = document.getElementById("productDetailRecsGrid");

      if (relatedGrid) {
        relatedGrid.innerHTML = related.length
          ? related.map(renderMiniProductCard).join("")
          : `<div class="muted">No encontramos relacionados.</div>`;
      }

      if (recommendationsGrid) {
        recommendationsGrid.innerHTML = recommendations.length
          ? recommendations.map(renderMiniProductCard).join("")
          : `<div class="muted">No encontramos recomendaciones.</div>`;
      }

      $$("[data-open-product]").forEach((buttonMini) => {
        buttonMini.addEventListener("click", async () => {
          const nextId = buttonMini.getAttribute("data-open-product");
          if (!nextId) return;
          await openProductModal(nextId);
        });
      });
    } catch (error) {
      body.innerHTML = `
        <div class="empty-state" style="min-height:220px;">
          <h3>No se pudo cargar el detalle</h3>
          <p class="muted">${escapeHtml(safeText(error.message))}</p>
        </div>
      `;
    }
  };

  /* ============================
     EVENTS
  ============================ */

  const bindEvents = () => {
    el.applyBtn?.addEventListener("click", async () => {
      resetToFilterMode();
      state.page = 1;

      state.origin = el.origin?.value ? el.origin.value : null;

      const minValue = safeText(el.priceMin?.value).trim();
      const maxValue = safeText(el.priceMax?.value).trim();

      state.minPrice = minValue !== "" ? minValue : null;
      state.maxPrice = maxValue !== "" ? maxValue : null;

      await refresh();
    });

    el.clearBtn?.addEventListener("click", async () => {
      resetToFilterMode();

      state.categoryId = null;
      state.origin = null;
      state.minPrice = null;
      state.maxPrice = null;
      state.page = 1;
      state.specSelected.clear();

      if (el.priceMin) el.priceMin.value = "";
      if (el.priceMax) el.priceMax.value = "";
      if (el.origin) el.origin.value = "";
      if (el.q) el.q.value = "";
      if (el.sort) el.sort.value = "relevance";

      renderCategories(state.categories);
      renderOrigins(state.originOptions);
      renderSpecs(state.specOptions);

      await refresh();
    });

    el.searchForm?.addEventListener("submit", async (event) => {
      event.preventDefault();
      closeSuggest();
      await runSearch(el.q?.value ?? "");
    });

    el.chips.forEach((chip) => {
      chip.addEventListener("click", async () => {
        const key = chip.getAttribute("data-chip");
        const keyword = CONFIG.CHIP_TO_KEYWORD[key] || "";
        if (!keyword) return;

        state.mode = "search";
        state.searchWord = keyword;
        state.page = 1;

        if (el.q) el.q.value = keyword;
        closeSuggest();

        await refresh();
      });
    });

    el.prev?.addEventListener("click", async () => {
      if (state.page <= 1) return;
      state.page -= 1;
      await refresh();
    });

    el.next?.addEventListener("click", async () => {
      if (state.page >= (state.totalPages || 1)) return;
      state.page += 1;
      await refresh();
    });

    el.categories?.addEventListener("change", async (event) => {
      const input = event.target.closest("input[name='cat']");
      if (!input) return;

      state.page = 1;
      resetToFilterMode();

      state.categoryId = input.value === "all" ? null : input.value;

      await loadSpecsCatalog();
      await refresh();
    });

    el.brands?.addEventListener("change", async (event) => {
      const allRadio = event.target.closest("input[name='specAll']");
      const specCheckbox = event.target.closest("input[name='spec']");

      if (allRadio) {
        state.specSelected.clear();
        renderSpecs(state.specOptions);
        state.page = 1;
        resetToFilterMode();
        await refresh();
        return;
      }

      if (specCheckbox) {
        if (specCheckbox.checked) state.specSelected.add(specCheckbox.value);
        else state.specSelected.delete(specCheckbox.value);

        renderSpecs(state.specOptions);
        state.page = 1;
        resetToFilterMode();
        await refresh();
      }
    });

    const onOpenDetailFromEvent = async (event) => {
      const button = event.target.closest("[data-action='details']");
      const card = event.target.closest(".pcard");
      if (!card && !button) return;

      const target = card || button.closest(".pcard");
      if (!target) return;

      const id = target.getAttribute("data-id");
      if (!id) return;

      if (!button && event.target.closest("a, button, input, select, textarea")) return;

      await openProductModal(id);
    };

    el.grid?.addEventListener("click", onOpenDetailFromEvent);
    el.featured?.addEventListener("click", onOpenDetailFromEvent);

    const onEnterOpen = async (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;

      const card = event.target.closest(".pcard");
      if (!card) return;

      event.preventDefault();

      const id = card.getAttribute("data-id");
      if (!id) return;

      await openProductModal(id);
    };

    el.grid?.addEventListener("keydown", onEnterOpen);
    el.featured?.addEventListener("keydown", onEnterOpen);

    if (el.nav && el.navToggle && el.navMenu) {
      el.navToggle.addEventListener("click", () => {
        const open = el.nav.classList.toggle("menu-open");
        el.navToggle.setAttribute("aria-expanded", String(open));
      });

      el.navMenu.addEventListener("click", (event) => {
        const anchor = event.target.closest("a");
        if (!anchor) return;
        el.nav.classList.remove("menu-open");
        el.navToggle.setAttribute("aria-expanded", "false");
      });

      document.addEventListener("click", (event) => {
        if (!el.nav.classList.contains("menu-open")) return;
        if (event.target.closest(".main-nav")) return;
        el.nav.classList.remove("menu-open");
        el.navToggle.setAttribute("aria-expanded", "false");
      });
    }

    el.resetEmpty?.addEventListener("click", async () => {
      resetToFilterMode();

      state.categoryId = null;
      state.origin = null;
      state.minPrice = null;
      state.maxPrice = null;
      state.page = 1;
      state.specSelected.clear();

      if (el.priceMin) el.priceMin.value = "";
      if (el.priceMax) el.priceMax.value = "";
      if (el.origin) el.origin.value = "";
      if (el.q) el.q.value = "";
      if (el.sort) el.sort.value = "relevance";

      renderCategories(state.categories);
      renderOrigins(state.originOptions);
      renderSpecs(state.specOptions);

      await refresh();
    });
  };

  const bindSuggestEvents = () => {
    const debouncedSuggest = debounce((value) => {
      loadSuggest(value);
    }, 240);

    el.q?.addEventListener("input", (event) => {
      const value = event.target.value || "";

      if (safeText(value).trim().length < 2) {
        abortIfAny("suggestAbort");
        closeSuggest();
        return;
      }

      debouncedSuggest(value);
    });

    el.q?.addEventListener("focus", () => {
      const value = el.q.value || "";
      if (safeText(value).trim().length >= 2) {
        loadSuggest(value);
      }
    });

    el.q?.addEventListener("blur", () => {
      setTimeout(closeSuggest, 160);
    });

    el.q?.addEventListener("keydown", (event) => {
      if (event.key === "Escape") closeSuggest();
      if (event.key === "Enter") closeSuggest();
    });

    document.addEventListener("click", (event) => {
      if (!suggestBox) return;
      if (event.target === el.q) return;
      if (event.target.closest("#suggestBox")) return;
      closeSuggest();
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") closeSuggest();
    });

    document.addEventListener("click", async (event) => {
      const button = event.target.closest("#suggestBox .search-suggest-item");
      if (!button || !suggestBox) return;

      const items = suggestBox.__items || [];
      const index = Number(button.getAttribute("data-idx"));
      const selected = items[index];

      if (!selected) return;

      const selectedName = selected.name || "";
      if (el.q) el.q.value = selectedName;

      closeSuggest();

      if (selected.id != null) {
        await openProductModal(selected.id);
        return;
      }

      await runSearch(selectedName);
    });
  };

  /* ============================
     INIT
  ============================ */

  const init = async () => {
    try {
      renderMarquee();
      await loadTaxonomy();

      try {
        await loadFeatured();
      } catch (error) {
        console.warn("No se pudieron cargar destacados:", error.message);
        state.featured = [];
      }

      await refresh();
      bindEvents();
      bindSuggestEvents();
    } catch (error) {
      console.error(error);
      if (el.meta) {
        el.meta.textContent = "Error cargando catálogo (revisá API/URL).";
      }
    }
  };

  init();
})();

/* ============================
   PROMO MODAL (1 vez por día)
============================ */
(() => {
  const modal = document.querySelector(".promo-modal");
  const backdrop = document.querySelector(".promo-backdrop");
  const closeBtn = document.querySelector(".promo-close");

  if (!modal || !backdrop || !closeBtn) return;

  const STORAGE_KEY = "ra_promo_closed_day";

  const todayKey = () => {
    const date = new Date();
    const yyyy = date.getFullYear();
    const mm = String(date.getMonth() + 1).padStart(2, "0");
    const dd = String(date.getDate()).padStart(2, "0");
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

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && modal.classList.contains("is-open")) {
      closePromo();
    }
  });
})();
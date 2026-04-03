const DEV_MODE = true;

const ROUTES = {
  moduleDashboard: "/Pages/Legumbreria/dashboard-legumbreria.html",
  groceryCreate: "/Pages/Legumbreria/Groceries/grocery-create.html",
  groceryDetail: "/Pages/Legumbreria/Groceries/grocery-detail.html",
  groceryEdit: "/Pages/Legumbreria/Groceries/grocery-edit.html",
  login: "/login.html"
};

const API_BASE_URL = "http://localhost:8080";
const API_ADMIN_BASE = `${API_BASE_URL}/api/legumbreria/admin`;

const GROCERIES_ENDPOINT = `${API_ADMIN_BASE}/groceries`;
const GROCERY_META_ENDPOINT = `${API_ADMIN_BASE}/groceries/meta`;
const GROCERY_ORIGINS_ENDPOINT = `${API_ADMIN_BASE}/groceries/origins`;
const CATEGORIES_ENDPOINT = `${API_ADMIN_BASE}/categories`;

const state = {
  page: 0,
  size: 10,
  totalPages: 1,
  totalElements: 0,
  categoriesLoaded: 0,
  specificationsLoaded: 0,
  filters: {
    categoryId: "",
    origin: "",
    specifications: [],
    minPrice: "",
    maxPrice: ""
  }
};

const filtersForm = document.getElementById("filtersForm");
const categoryIdSelect = document.getElementById("categoryId");
const originSelect = document.getElementById("origin");
const minPriceInput = document.getElementById("minPrice");
const maxPriceInput = document.getElementById("maxPrice");
const pageSizeSelect = document.getElementById("pageSize");

const minPriceError = document.getElementById("minPriceError");
const maxPriceError = document.getElementById("maxPriceError");

const specificationsFilterContainer = document.getElementById("specificationsFilterContainer");

const applyFiltersButton = document.getElementById("applyFiltersButton");
const clearFiltersButton = document.getElementById("clearFiltersButton");
const refreshTableButton = document.getElementById("refreshTableButton");
const backModuleButton = document.getElementById("backModuleButton");
const goCreateGroceryButton = document.getElementById("goCreateGroceryButton");

const groceriesTableBody = document.getElementById("groceriesTableBody");
const feedbackBox = document.getElementById("feedbackBox");

const groceriesCount = document.getElementById("groceriesCount");
const categoriesCount = document.getElementById("categoriesCount");
const specificationsCount = document.getElementById("specificationsCount");
const currentPageLabel = document.getElementById("currentPageLabel");
const totalPagesLabel = document.getElementById("totalPagesLabel");
const pageSizeLabel = document.getElementById("pageSizeLabel");
const paginationText = document.getElementById("paginationText");

const prevPageButton = document.getElementById("prevPageButton");
const nextPageButton = document.getElementById("nextPageButton");

document.addEventListener("DOMContentLoaded", async () => {
  if (!DEV_MODE) {
    protectRoute();
  }

  bindEvents();

  try {
    await initializeFiltersMeta();
    await fetchGroceries();
  } catch (error) {
    console.error("Error inicializando groceries:", error);
    showFeedback("No se pudo cargar la configuración inicial del módulo.", "error");
    renderErrorState("No se pudo cargar la metadata necesaria del panel.");
  }
});

function bindEvents() {
  applyFiltersButton?.addEventListener("click", handleApplyFilters);
  clearFiltersButton?.addEventListener("click", handleClearFilters);
  refreshTableButton?.addEventListener("click", () => fetchGroceries());
  backModuleButton?.addEventListener("click", () => goTo(ROUTES.moduleDashboard));
  goCreateGroceryButton?.addEventListener("click", () => goTo(ROUTES.groceryCreate));

  prevPageButton?.addEventListener("click", handlePrevPage);
  nextPageButton?.addEventListener("click", handleNextPage);

  pageSizeSelect?.addEventListener("change", () => {
    state.size = Number(pageSizeSelect.value);
    state.page = 0;
    fetchGroceries();
  });

  minPriceInput?.addEventListener("input", () => {
    clearFieldError(minPriceError);
    hideFeedback();
  });

  maxPriceInput?.addEventListener("input", () => {
    clearFieldError(maxPriceError);
    hideFeedback();
  });

  originSelect?.addEventListener("change", () => {
    hideFeedback();
  });

  filtersForm?.addEventListener("submit", (event) => {
    event.preventDefault();
    handleApplyFilters();
  });
}

async function initializeFiltersMeta() {
  await Promise.all([
    loadCategoriesOptions(),
    loadOriginOptions(),
    loadSpecificationsMeta()
  ]);
}

async function loadCategoriesOptions() {
  const response = await fetch(`${CATEGORIES_ENDPOINT}?page=0&size=100`, {
    method: "GET",
    headers: buildHeaders()
  });

  if (!response.ok) {
    throw new Error("No se pudieron cargar las categorías.");
  }

  const pageData = await response.json();
  const categories = pageData.content || [];

  categoryIdSelect.innerHTML = `<option value="">Todas</option>`;

  categories.forEach((category) => {
    const option = document.createElement("option");
    option.value = category.id ?? "";
    option.textContent = category.categoryName ?? "Categoría";
    categoryIdSelect.appendChild(option);
  });

  state.categoriesLoaded = categories.length;
  categoriesCount.textContent = state.categoriesLoaded;
}

async function loadOriginOptions() {
  const response = await fetch(GROCERY_ORIGINS_ENDPOINT, {
    method: "GET",
    headers: buildHeaders()
  });

  if (!response.ok) {
    throw new Error("No se pudieron cargar los orígenes.");
  }

  const origins = await response.json();

  originSelect.innerHTML = `<option value="">Todos</option>`;

  origins.forEach((origin) => {
    const option = document.createElement("option");
    option.value = origin.value ?? "";
    option.textContent = origin.label ?? origin.value ?? "Origen";
    originSelect.appendChild(option);
  });
}

async function loadSpecificationsMeta() {
  const response = await fetch(GROCERY_META_ENDPOINT, {
    method: "GET",
    headers: buildHeaders()
  });

  if (!response.ok) {
    throw new Error("No se pudieron cargar las especificaciones.");
  }

  const specifications = await response.json();
  renderSpecificationsFilter(specifications || []);

  state.specificationsLoaded = specifications.length || 0;
  specificationsCount.textContent = state.specificationsLoaded;
}

function renderSpecificationsFilter(items) {
  if (!items.length) {
    specificationsFilterContainer.innerHTML = `
      <p class="specifications-loading">No hay especificaciones disponibles.</p>
    `;
    return;
  }

  specificationsFilterContainer.innerHTML = items
    .map((item, index) => {
      return `
        <label class="spec-checkbox" for="spec-${index}">
          <input
            type="checkbox"
            id="spec-${index}"
            name="specification"
            value="${escapeHtml(item.value)}"
          />
          <span>${escapeHtml(item.label)}</span>
        </label>
      `;
    })
    .join("");
}

function getToken() {
  return (
    localStorage.getItem("admin_token") ||
    sessionStorage.getItem("admin_token")
  );
}

function protectRoute() {
  const token = getToken();
  if (!token) {
    window.location.href = ROUTES.login;
  }
}

function goTo(route) {
  window.location.href = route;
}

function handleApplyFilters() {
  hideFeedback();
  clearAllErrors();

  const selectedSpecs = Array.from(
    document.querySelectorAll('input[name="specification"]:checked')
  ).map((input) => input.value);

  const filters = {
    categoryId: categoryIdSelect.value.trim(),
    origin: originSelect.value,
    specifications: selectedSpecs,
    minPrice: minPriceInput.value.trim(),
    maxPrice: maxPriceInput.value.trim()
  };

  const isValid = validateFilters(filters);

  if (!isValid) {
    showFeedback("Revisa los filtros de precio antes de continuar.", "error");
    return;
  }

  state.filters = filters;
  state.page = 0;
  fetchGroceries();
}

function handleClearFilters() {
  filtersForm.reset();
  pageSizeSelect.value = "10";
  originSelect.value = "";
  categoryIdSelect.value = "";

  document
    .querySelectorAll('input[name="specification"]')
    .forEach((checkbox) => {
      checkbox.checked = false;
    });

  state.filters = {
    categoryId: "",
    origin: "",
    specifications: [],
    minPrice: "",
    maxPrice: ""
  };

  state.page = 0;
  state.size = 10;

  clearAllErrors();
  hideFeedback();

  fetchGroceries();
}

function validateFilters({ minPrice, maxPrice }) {
  let isValid = true;

  if (minPrice && !isValidPrice(minPrice)) {
    setFieldError(minPriceError, "Usa hasta 3 decimales. Ej: 1500.500");
    isValid = false;
  }

  if (maxPrice && !isValidPrice(maxPrice)) {
    setFieldError(maxPriceError, "Usa hasta 3 decimales. Ej: 9999.999");
    isValid = false;
  }

  if (minPrice && maxPrice && Number(minPrice) > Number(maxPrice)) {
    setFieldError(maxPriceError, "El precio máximo no puede ser menor al mínimo.");
    isValid = false;
  }

  return isValid;
}

function isValidPrice(value) {
  const priceRegex = /^\d{1,6}(\.\d{1,3})?$/;
  return priceRegex.test(value);
}

async function fetchGroceries() {
  setLoadingTable();

  try {
    const url = buildGroceriesUrl();
    const response = await fetch(url, {
      method: "GET",
      headers: buildHeaders()
    });

    if (!response.ok) {
      throw new Error("No se pudo obtener el listado de groceries.");
    }

    const pageData = await response.json();
    updateStateFromPage(pageData);
    renderGroceriesTable(pageData.content || []);
    updateSummary();
    updatePaginationButtons();
    hideFeedback();
  } catch (error) {
    console.error("Error cargando groceries:", error);
    renderErrorState("No se pudo cargar el listado. Revisa la conexión o la API.");
    showFeedback(error.message || "Error cargando groceries.", "error");
  }
}

function buildGroceriesUrl() {
  const params = new URLSearchParams();

  if (state.filters.categoryId) {
    params.append("categoryId", state.filters.categoryId);
  }

  if (state.filters.origin) {
    params.append("origin", state.filters.origin);
  }

  if (state.filters.specifications.length) {
    state.filters.specifications.forEach((spec) => {
      params.append("specification", spec);
    });
  }

  if (state.filters.minPrice) {
    params.append("minPrice", state.filters.minPrice);
  }

  if (state.filters.maxPrice) {
    params.append("maxPrice", state.filters.maxPrice);
  }

  params.append("page", state.page);
  params.append("size", state.size);

  return `${GROCERIES_ENDPOINT}?${params.toString()}`;
}

function buildHeaders() {
  const headers = {
    "Content-Type": "application/json"
  };

  const token = getToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  return headers;
}

function updateStateFromPage(pageData) {
  state.totalPages = Number(pageData.totalPages ?? 1);
  state.totalElements = Number(pageData.totalElements ?? 0);
}

function renderGroceriesTable(groceries) {
  if (!groceries.length) {
    renderEmptyState("No se encontraron groceries con los filtros aplicados.");
    return;
  }

  groceriesTableBody.innerHTML = groceries
    .map((grocery) => {
      const imageSrc = grocery.imageUrl || "";
      const groceryName = grocery.groceryName || "-";
      const specifications = Array.isArray(grocery.specification)
        ? grocery.specification
        : [];

      return `
        <tr>
          <td>${grocery.id ?? "-"}</td>
          <td>
            ${
              imageSrc
                ? `<img src="${imageSrc}" alt="${escapeHtml(groceryName)}" class="grocery-thumb" />`
                : `<div class="grocery-thumb"></div>`
            }
          </td>
          <td>
            <div class="grocery-name-cell">
              <strong>${escapeHtml(groceryName)}</strong>
            </div>
          </td>
          <td>${escapeHtml(formatEnumLabel(grocery.groceryOrigin || "-"))}</td>
          <td>${escapeHtml(grocery.categoryName || "-")}</td>
          <td>
            <div class="spec-tags">
              ${
                specifications.length
                  ? specifications
                      .map((spec) => `<span class="spec-tag">${escapeHtml(formatEnumLabel(spec))}</span>`)
                      .join("")
                  : `<span class="spec-tag">Sin especificación</span>`
              }
            </div>
          </td>
          <td>
            <span class="price-chip">${formatPrice(grocery.groceryPrice)}</span>
          </td>
          <td>
            <div class="actions-cell">
              <button class="action-button view" type="button" onclick="window.groceriesListActions.view(${grocery.id})">
                Ver
              </button>
              <button class="action-button edit" type="button" onclick="window.groceriesListActions.edit(${grocery.id})">
                Editar
              </button>
              <button class="action-button delete" type="button" onclick="window.groceriesListActions.remove(${grocery.id}, '${escapeQuotes(groceryName)}')">
                Eliminar
              </button>
            </div>
          </td>
        </tr>
      `;
    })
    .join("");
}

function renderEmptyState(message) {
  groceriesTableBody.innerHTML = `
    <tr>
      <td colspan="8">
        <div class="empty-state">
          <h3>Sin resultados</h3>
          <p>${message}</p>
        </div>
      </td>
    </tr>
  `;
}

function renderErrorState(message) {
  groceriesTableBody.innerHTML = `
    <tr>
      <td colspan="8">
        <div class="empty-state">
          <h3>Error al cargar</h3>
          <p>${message}</p>
        </div>
      </td>
    </tr>
  `;
}

function setLoadingTable() {
  groceriesTableBody.innerHTML = `
    <tr>
      <td colspan="8">
        <div class="empty-state">
          <h3>Cargando groceries...</h3>
          <p>Espera un momento mientras obtenemos los datos.</p>
        </div>
      </td>
    </tr>
  `;
}

function updateSummary() {
  groceriesCount.textContent = state.totalElements;
  currentPageLabel.textContent = state.page + 1;
  totalPagesLabel.textContent = state.totalPages || 1;
  pageSizeLabel.textContent = state.size;
  paginationText.textContent = `Página ${state.page + 1} de ${state.totalPages || 1}`;
}

function updatePaginationButtons() {
  prevPageButton.disabled = state.page <= 0;
  nextPageButton.disabled = state.page >= state.totalPages - 1 || state.totalPages === 0;
}

function handlePrevPage() {
  if (state.page > 0) {
    state.page -= 1;
    fetchGroceries();
  }
}

function handleNextPage() {
  if (state.page < state.totalPages - 1) {
    state.page += 1;
    fetchGroceries();
  }
}

async function deleteGroceryById(id, name) {
  const confirmed = window.confirm(`¿Deseas eliminar el grocery "${name}"? Esta acción no se puede deshacer.`);
  if (!confirmed) return;

  try {
    const response = await fetch(`${GROCERIES_ENDPOINT}/${id}`, {
      method: "DELETE",
      headers: buildHeaders()
    });

    if (!response.ok) {
      let responseData = null;
      try {
        responseData = await response.json();
      } catch {
        responseData = null;
      }

      const apiMessage =
        responseData?.message ||
        responseData?.error ||
        responseData?.detail ||
        "No se pudo eliminar el grocery.";

      throw new Error(apiMessage);
    }

    showFeedback("Grocery eliminado correctamente.", "success");

    if (state.page > 0 && state.totalElements === 1) {
      state.page -= 1;
    }

    fetchGroceries();
  } catch (error) {
    console.error("Error eliminando grocery:", error);
    showFeedback(error.message || "No se pudo eliminar el grocery.", "error");
  }
}

function formatPrice(value) {
  if (value === null || value === undefined || value === "") {
    return "-";
  }

  const number = Number(value);
  if (Number.isNaN(number)) {
    return String(value);
  }

  return `$ ${number.toFixed(3)}`;
}

function formatEnumLabel(value) {
  if (!value || value === "-") return "-";

  return String(value)
    .toLowerCase()
    .replace(/_/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function setFieldError(element, message) {
  element.textContent = message;
}

function clearFieldError(element) {
  element.textContent = "";
}

function clearAllErrors() {
  clearFieldError(minPriceError);
  clearFieldError(maxPriceError);
}

function showFeedback(message, type) {
  feedbackBox.textContent = message;
  feedbackBox.className = `feedback-box show ${type}`;
}

function hideFeedback() {
  feedbackBox.textContent = "";
  feedbackBox.className = "feedback-box";
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function escapeQuotes(value) {
  return String(value).replaceAll("'", "\\'");
}

window.groceriesListActions = {
  view(id) {
    goTo(`${ROUTES.groceryDetail}?id=${id}`);
  },
  edit(id) {
    goTo(`${ROUTES.groceryEdit}?id=${id}`);
  },
  remove(id, name) {
    deleteGroceryById(id, name);
  }
};
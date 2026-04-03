const DEV_MODE = true;

const ROUTES = {
  moduleDashboard: "/Pages/Forrajeria/dashboard-forrajeria.html",
  productCreate: "/Pages/Forrajeria/Product/product-create.html",
  productDetail: "/Pages/Forrajeria/Product/product-detail.html",
  productEdit: "/Pages/Forrajeria/Product/product-edit.html",
  login: "/login.html"
};

const API_BASE_URL = "http://localhost:8080";
const PRODUCTS_ENDPOINT = `${API_BASE_URL}/api/forrajeria/admin/products`;
const PRODUCT_META_ENDPOINT = `${API_BASE_URL}/api/forrajeria/admin/products/meta`;

const state = {
  page: 0,
  size: 10,
  totalPages: 1,
  totalElements: 0,
  filters: {
    type: "",
    productSize: "",
    ageStage: "",
    minPrice: "",
    maxPrice: ""
  }
};

const filtersForm = document.getElementById("filtersForm");
const typeSelect = document.getElementById("type");
const productSizeSelect = document.getElementById("productSize");
const ageStageSelect = document.getElementById("ageStage");
const minPriceInput = document.getElementById("minPrice");
const maxPriceInput = document.getElementById("maxPrice");
const pageSizeSelect = document.getElementById("pageSize");

const minPriceError = document.getElementById("minPriceError");
const maxPriceError = document.getElementById("maxPriceError");

const applyFiltersButton = document.getElementById("applyFiltersButton");
const clearFiltersButton = document.getElementById("clearFiltersButton");
const refreshTableButton = document.getElementById("refreshTableButton");
const backModuleButton = document.getElementById("backModuleButton");
const goCreateProductButton = document.getElementById("goCreateProductButton");

const productsTableBody = document.getElementById("productsTableBody");
const feedbackBox = document.getElementById("feedbackBox");

const resultsCount = document.getElementById("resultsCount");
const currentPageLabel = document.getElementById("currentPageLabel");
const totalPagesLabel = document.getElementById("totalPagesLabel");
const paginationText = document.getElementById("paginationText");

const prevPageButton = document.getElementById("prevPageButton");
const nextPageButton = document.getElementById("nextPageButton");

document.addEventListener("DOMContentLoaded", async () => {
  if (!DEV_MODE) {
    protectRoute();
  }

  bindEvents();

  try {
    await initializeProductMeta();
    await fetchProducts();
  } catch (error) {
    console.error("Error inicializando metadata:", error);
    showFeedback("No se pudo cargar la configuración de filtros.", "error");
    renderErrorState("No se pudo cargar la metadata necesaria para filtrar productos.");
  }
});

function bindEvents() {
  applyFiltersButton?.addEventListener("click", handleApplyFilters);
  clearFiltersButton?.addEventListener("click", handleClearFilters);
  refreshTableButton?.addEventListener("click", () => fetchProducts());
  backModuleButton?.addEventListener("click", () => goTo(ROUTES.moduleDashboard));
  goCreateProductButton?.addEventListener("click", () => goTo(ROUTES.productCreate));

  prevPageButton?.addEventListener("click", handlePrevPage);
  nextPageButton?.addEventListener("click", handleNextPage);

  pageSizeSelect?.addEventListener("change", () => {
    state.size = Number(pageSizeSelect.value);
    state.page = 0;
    fetchProducts();
  });

  minPriceInput?.addEventListener("input", () => {
    clearFieldError(minPriceError);
    hideFeedback();
  });

  maxPriceInput?.addEventListener("input", () => {
    clearFieldError(maxPriceError);
    hideFeedback();
  });

  filtersForm?.addEventListener("submit", (event) => {
    event.preventDefault();
    handleApplyFilters();
  });
}

async function initializeProductMeta() {
  const meta = await loadProductMeta();

  populateSelectFromMeta(typeSelect, meta.productTypes);
  populateSelectFromMeta(productSizeSelect, meta.productSizes);
  populateSelectFromMeta(ageStageSelect, meta.productAgeStages);
}

async function loadProductMeta() {
  const response = await fetch(PRODUCT_META_ENDPOINT, {
    method: "GET",
    headers: buildHeaders()
  });

  if (!response.ok) {
    throw new Error("No se pudo cargar la metadata de productos.");
  }

  return response.json();
}

function populateSelectFromMeta(selectElement, values) {
  if (!selectElement || !Array.isArray(values)) return;

  const firstOption = selectElement.querySelector("option");
  const firstOptionHtml = firstOption ? firstOption.outerHTML : "";

  selectElement.innerHTML = firstOptionHtml;

  values.forEach((value) => {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = formatEnumLabel(value);
    selectElement.appendChild(option);
  });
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

  const filters = {
    type: typeSelect.value.trim(),
    productSize: productSizeSelect.value.trim(),
    ageStage: ageStageSelect.value.trim(),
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
  fetchProducts();
}

function handleClearFilters() {
  filtersForm.reset();
  pageSizeSelect.value = "10";

  state.filters = {
    type: "",
    productSize: "",
    ageStage: "",
    minPrice: "",
    maxPrice: ""
  };

  state.page = 0;
  state.size = 10;

  clearAllErrors();
  hideFeedback();

  fetchProducts();
}

function validateFilters({ minPrice, maxPrice }) {
  let isValid = true;

  if (minPrice && !isValidPrice(minPrice)) {
    setFieldError(minPriceError, "Usa hasta 2 decimales. Ej: 1500.50");
    isValid = false;
  }

  if (maxPrice && !isValidPrice(maxPrice)) {
    setFieldError(maxPriceError, "Usa hasta 2 decimales. Ej: 9999.99");
    isValid = false;
  }

  if (minPrice && maxPrice && Number(minPrice) > Number(maxPrice)) {
    setFieldError(maxPriceError, "El precio máximo no puede ser menor al mínimo.");
    isValid = false;
  }

  return isValid;
}

function isValidPrice(value) {
  const priceRegex = /^\d{1,6}(\.\d{1,2})?$/;
  return priceRegex.test(value);
}

async function fetchProducts() {
  setLoadingTable();

  try {
    const url = buildProductsUrl();
    const response = await fetch(url, {
      method: "GET",
      headers: buildHeaders()
    });

    if (!response.ok) {
      throw new Error("No se pudo obtener el listado de productos.");
    }

    const pageData = await response.json();
    updateStateFromPage(pageData);
    renderProductsTable(pageData.content || []);
    updateSummary();
    updatePaginationButtons();
  } catch (error) {
    console.error("Error cargando productos:", error);
    renderErrorState("No se pudo cargar el listado. Revisa la conexión o la API.");
    showFeedback(error.message || "Error cargando productos.", "error");
  }
}

function buildProductsUrl() {
  const params = new URLSearchParams();

  if (state.filters.type) {
    params.append("type", state.filters.type);
  }

  if (state.filters.productSize) {
    params.append("productSize", state.filters.productSize);
  }

  if (state.filters.ageStage) {
    params.append("ageStage", state.filters.ageStage);
  }

  if (state.filters.minPrice) {
    params.append("minPrice", state.filters.minPrice);
  }

  if (state.filters.maxPrice) {
    params.append("maxPrice", state.filters.maxPrice);
  }

  params.append("page", state.page);
  params.append("size", state.size);

  return `${PRODUCTS_ENDPOINT}?${params.toString()}`;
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

function renderProductsTable(products) {
  if (!products.length) {
    renderEmptyState("No se encontraron productos con los filtros aplicados.");
    return;
  }

  productsTableBody.innerHTML = products
    .map((product) => {
      const imageSrc = product.imageUrl || "";
      const productName = product.productName || "-";
      const makerName = product.nameMaker || "-";

      return `
        <tr>
          <td>${product.id ?? "-"}</td>
          <td>
            ${
              imageSrc
                ? `<img src="${imageSrc}" alt="${escapeHtml(productName)}" class="product-thumb" />`
                : `<div class="product-thumb"></div>`
            }
          </td>
          <td>
            <div class="product-name-cell">
              <strong>${escapeHtml(productName)}</strong>
              <small>${escapeHtml(product.productProtein || "-")}</small>
            </div>
          </td>
          <td>${escapeHtml(formatEnumLabel(product.productType || "-"))}</td>
          <td>${escapeHtml(formatEnumLabel(product.productSize || "-"))}</td>
          <td>${escapeHtml(formatEnumLabel(product.productAgeStage || "-"))}</td>
          <td>${escapeHtml(product.productFlavor || "-")}</td>
          <td>${escapeHtml(product.productWeight || "-")}</td>
          <td>
            <span class="price-chip">${formatPrice(product.productPrice)}</span>
          </td>
          <td>${escapeHtml(makerName)}</td>
          <td>
            <div class="actions-cell">
              <button class="action-button view" type="button" onclick="window.productsListActions.view(${product.id})">
                Ver
              </button>
              <button class="action-button edit" type="button" onclick="window.productsListActions.edit(${product.id})">
                Editar
              </button>
              <button class="action-button delete" type="button" onclick="window.productsListActions.remove(${product.id}, '${escapeQuotes(productName)}')">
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
  productsTableBody.innerHTML = `
    <tr>
      <td colspan="11">
        <div class="empty-state">
          <h3>Sin resultados</h3>
          <p>${message}</p>
        </div>
      </td>
    </tr>
  `;
}

function renderErrorState(message) {
  productsTableBody.innerHTML = `
    <tr>
      <td colspan="11">
        <div class="empty-state">
          <h3>Error al cargar</h3>
          <p>${message}</p>
        </div>
      </td>
    </tr>
  `;
}

function setLoadingTable() {
  productsTableBody.innerHTML = `
    <tr>
      <td colspan="11">
        <div class="empty-state">
          <h3>Cargando productos...</h3>
          <p>Espera un momento mientras obtenemos los datos.</p>
        </div>
      </td>
    </tr>
  `;
}

function updateSummary() {
  resultsCount.textContent = state.totalElements;
  currentPageLabel.textContent = state.page + 1;
  totalPagesLabel.textContent = state.totalPages || 1;
  paginationText.textContent = `Página ${state.page + 1} de ${state.totalPages || 1}`;
}

function updatePaginationButtons() {
  prevPageButton.disabled = state.page <= 0;
  nextPageButton.disabled = state.page >= state.totalPages - 1 || state.totalPages === 0;
}

function handlePrevPage() {
  if (state.page > 0) {
    state.page -= 1;
    fetchProducts();
  }
}

function handleNextPage() {
  if (state.page < state.totalPages - 1) {
    state.page += 1;
    fetchProducts();
  }
}

async function deleteProductById(id, name) {
  const confirmed = window.confirm(`¿Deseas eliminar el producto "${name}"? Esta acción no se puede deshacer.`);
  if (!confirmed) return;

  try {
    const response = await fetch(`${PRODUCTS_ENDPOINT}/${id}`, {
      method: "DELETE",
      headers: buildHeaders()
    });

    if (!response.ok) {
      throw new Error("No se pudo eliminar el producto.");
    }

    showFeedback("Producto eliminado correctamente.", "success");

    if (state.page > 0 && state.totalElements === 1) {
      state.page -= 1;
    }

    fetchProducts();
  } catch (error) {
    console.error("Error eliminando producto:", error);
    showFeedback(error.message || "No se pudo eliminar el producto.", "error");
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

  return `$ ${number.toFixed(2)}`;
}

function formatEnumLabel(value) {
  if (!value || value === "-") return "-";

  return value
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

window.productsListActions = {
  view(id) {
    goTo(`${ROUTES.productDetail}?id=${id}`);
  },
  edit(id) {
    goTo(`${ROUTES.productEdit}?id=${id}`);
  },
  remove(id, name) {
    deleteProductById(id, name);
  }
};
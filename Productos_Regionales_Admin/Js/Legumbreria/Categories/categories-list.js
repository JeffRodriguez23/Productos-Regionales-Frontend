const DEV_MODE = true;

const ROUTES = {
  moduleDashboard: "/Pages/Legumbreria/dashboard-legumbreria.html",
  categoryCreate: "/Pages/Legumbreria/Categories/category-create.html",
  categoryEdit: "/Pages/Legumbreria/Categories/category-edit.html",
  login: "/Pages/Auth/login.html"
};

const API_BASE_URL = "http://localhost:8080";
const API_ADMIN_BASE = `${API_BASE_URL}/api/legumbreria/admin`;
const CATEGORIES_LIST_ENDPOINT = `${API_ADMIN_BASE}/categories/list`;
const CATEGORIES_ENDPOINT = `${API_ADMIN_BASE}/categories`;

const state = {
  page: 0,
  size: 10,
  totalPages: 1,
  totalElements: 0
};

const backModuleButton = document.getElementById("backModuleButton");
const goCreateCategoryButton = document.getElementById("goCreateCategoryButton");
const refreshTableButton = document.getElementById("refreshTableButton");
const pageSizeSelect = document.getElementById("pageSize");

const categoriesTableBody = document.getElementById("categoriesTableBody");
const feedbackBox = document.getElementById("feedbackBox");

const categoriesCount = document.getElementById("categoriesCount");
const relatedGroceriesCount = document.getElementById("relatedGroceriesCount");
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
  await fetchCategories();
});

function bindEvents() {
  backModuleButton?.addEventListener("click", () => goTo(ROUTES.moduleDashboard));
  goCreateCategoryButton?.addEventListener("click", () => goTo(ROUTES.categoryCreate));
  refreshTableButton?.addEventListener("click", () => fetchCategories());

  pageSizeSelect?.addEventListener("change", () => {
    state.size = Number(pageSizeSelect.value);
    state.page = 0;
    fetchCategories();
  });

  prevPageButton?.addEventListener("click", handlePrevPage);
  nextPageButton?.addEventListener("click", handleNextPage);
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

async function fetchCategories() {
  setLoadingTable();

  try {
    const response = await fetch(buildCategoriesUrl(), {
      method: "GET",
      headers: buildHeaders()
    });

    if (!response.ok) {
      throw new Error("No se pudo obtener el listado de categorías.");
    }

    const pageData = await response.json();
    const categories = pageData.content || [];

    updateStateFromPage(pageData);
    renderCategoriesTable(categories);
    updateSummary(categories);
    updatePaginationButtons();
    hideFeedback();
  } catch (error) {
    console.error("Error cargando categorías:", error);
    renderErrorState("No se pudo cargar el listado. Revisa la conexión o la API.");
    showFeedback(error.message || "Error cargando categorías.", "error");
  }
}

function buildCategoriesUrl() {
  const params = new URLSearchParams();
  params.append("page", state.page);
  params.append("size", state.size);
  return `${CATEGORIES_LIST_ENDPOINT}?${params.toString()}`;
}

function updateStateFromPage(pageData) {
  state.totalPages = Number(pageData.totalPages ?? 1);
  state.totalElements = Number(pageData.totalElements ?? 0);
}

function renderCategoriesTable(categories) {
  if (!categories.length) {
    renderEmptyState("No hay categorías registradas actualmente.");
    return;
  }

  categoriesTableBody.innerHTML = categories
    .map((category) => {
      const relatedCount = Number(category.groceriesCount ?? 0);
      const relatedStateClass = relatedCount > 0 ? "related" : "empty";
      const relatedStateText =
        relatedCount > 0 ? "Con groceries asociados" : "Sin relaciones activas";

      return `
        <tr>
          <td>${category.id ?? "-"}</td>
          <td>
            <div class="category-name-cell">
              <strong>${escapeHtml(category.categoryName ?? "-")}</strong>
            </div>
          </td>
          <td>
            <span class="count-chip">${relatedCount}</span>
          </td>
          <td>
            <span class="state-chip ${relatedStateClass}">
              ${relatedStateText}
            </span>
          </td>
          <td>
            <div class="actions-cell">
              <button class="action-button view" type="button" onclick="window.categoriesListActions.view(${category.id})">
                Ver / Editar
              </button>
              <button class="action-button delete" type="button" onclick="window.categoriesListActions.remove(${category.id}, '${escapeQuotes(category.categoryName)}')">
                Eliminar
              </button>
            </div>
          </td>
        </tr>
      `;
    })
    .join("");
}

function updateSummary(categoriesOnPage) {
  const groceriesSum = categoriesOnPage.reduce((acc, category) => {
    return acc + Number(category.groceriesCount ?? 0);
  }, 0);

  categoriesCount.textContent = state.totalElements;
  relatedGroceriesCount.textContent = groceriesSum;
  currentPageLabel.textContent = state.page + 1;
  totalPagesLabel.textContent = state.totalPages || 1;
  pageSizeLabel.textContent = state.size;
  paginationText.textContent = `Página ${state.page + 1} de ${state.totalPages || 1}`;
}

function handlePrevPage() {
  if (state.page > 0) {
    state.page -= 1;
    fetchCategories();
  }
}

function handleNextPage() {
  if (state.page < state.totalPages - 1) {
    state.page += 1;
    fetchCategories();
  }
}

function updatePaginationButtons() {
  prevPageButton.disabled = state.page <= 0;
  nextPageButton.disabled = state.page >= state.totalPages - 1 || state.totalPages === 0;
}

async function deleteCategoryById(id, name) {
  const confirmed = window.confirm(
    `¿Deseas eliminar la categoría "${name}"? Esta acción no se puede deshacer.`
  );

  if (!confirmed) return;

  try {
    const response = await fetch(`${CATEGORIES_ENDPOINT}/${id}`, {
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
        "No se pudo eliminar la categoría.";

      throw new Error(apiMessage);
    }

    showFeedback("Categoría eliminada correctamente.", "success");

    if (state.page > 0 && state.totalElements === 1) {
      state.page -= 1;
    }

    fetchCategories();
  } catch (error) {
    console.error("Error eliminando categoría:", error);
    showFeedback(error.message || "No se pudo eliminar la categoría.", "error");
  }
}

function setLoadingTable() {
  categoriesTableBody.innerHTML = `
    <tr>
      <td colspan="5">
        <div class="empty-state">
          <h3>Cargando categorías...</h3>
          <p>Espera un momento mientras obtenemos los datos.</p>
        </div>
      </td>
    </tr>
  `;
}

function renderEmptyState(message) {
  categoriesTableBody.innerHTML = `
    <tr>
      <td colspan="5">
        <div class="empty-state">
          <h3>Sin resultados</h3>
          <p>${message}</p>
        </div>
      </td>
    </tr>
  `;
}

function renderErrorState(message) {
  categoriesTableBody.innerHTML = `
    <tr>
      <td colspan="5">
        <div class="empty-state">
          <h3>Error al cargar</h3>
          <p>${message}</p>
        </div>
      </td>
    </tr>
  `;
}

function showFeedback(message, type) {
  feedbackBox.textContent = message;
  feedbackBox.className = `feedback-box show ${type}`;
}

function hideFeedback() {
  feedbackBox.textContent = "";
  feedbackBox.className = "feedback-box";
}

function goTo(route) {
  window.location.href = route;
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

window.categoriesListActions = {
  view(id) {
    goTo(`${ROUTES.categoryEdit}?id=${id}`);
  },
  remove(id, name) {
    deleteCategoryById(id, name);
  }
};
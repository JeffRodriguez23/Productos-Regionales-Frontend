const DEV_MODE = true;

const ROUTES = {
  moduleDashboard: "/Pages/Forrajeria/dashboard-forrajeria.html",
  makerCreate: "/Pages/Forrajeria/Maker/maker-create.html",
  makerEdit: "/Pages/Forrajeria/Maker/maker-edit.html",
  login: "/login.html"
};

const API_BASE_URL = "http://localhost:8080";
const MAKERS_ENDPOINT = `${API_BASE_URL}/api/forrajeria/admin/makers`;

const state = {
  page: 0,
  size: 10,
  totalPages: 1,
  totalElements: 0
};

const backModuleButton = document.getElementById("backModuleButton");
const goCreateMakerButton = document.getElementById("goCreateMakerButton");
const goCreateMakerButtonSecondary = document.getElementById("goCreateMakerButtonSecondary");
const refreshTableButton = document.getElementById("refreshTableButton");

const makersTableBody = document.getElementById("makersTableBody");
const feedbackBox = document.getElementById("feedbackBox");

const makersCount = document.getElementById("makersCount");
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
  await fetchMakers();
});

function bindEvents() {
  backModuleButton?.addEventListener("click", () => goTo(ROUTES.moduleDashboard));
  goCreateMakerButton?.addEventListener("click", () => goTo(ROUTES.makerCreate));
  goCreateMakerButtonSecondary?.addEventListener("click", () => goTo(ROUTES.makerCreate));
  refreshTableButton?.addEventListener("click", () => fetchMakers());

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

function goTo(route) {
  window.location.href = route;
}

async function fetchMakers() {
  setLoadingTable();

  try {
    const response = await fetch(`${MAKERS_ENDPOINT}?page=${state.page}&size=${state.size}`, {
      method: "GET",
      headers: buildHeaders()
    });

    if (!response.ok) {
      throw new Error("No se pudo obtener el listado de makers.");
    }

    const pageData = await response.json();
    updateStateFromPage(pageData);
    renderMakersTable(pageData.content || []);
    updateSummary();
    updatePaginationButtons();
  } catch (error) {
    console.error("Error cargando makers:", error);
    renderErrorState("No se pudo cargar el listado de makers.");
    showFeedback(error.message || "Error cargando makers.", "error");
  }
}

function updateStateFromPage(pageData) {
  state.totalPages = Number(pageData.totalPages ?? 1);
  state.totalElements = Number(pageData.totalElements ?? 0);
}

function renderMakersTable(makers) {
  if (!makers.length) {
    renderEmptyState("No se encontraron makers registrados.");
    return;
  }

  makersTableBody.innerHTML = makers
    .map((maker) => {
      const productsCount = Array.isArray(maker.productList) ? maker.productList.length : 0;

      return `
        <tr>
          <td>${maker.id ?? "-"}</td>
          <td>
            <div class="maker-name-cell">
              <strong>${escapeHtml(maker.name || "-")}</strong>
            </div>
          </td>
          <td>
            <span class="products-chip">${productsCount} producto(s)</span>
          </td>
          <td>
            <div class="actions-cell">
              <button class="action-button view" type="button" onclick="window.makersListActions.view(${maker.id})">
                Ver / Editar
              </button>
              <button class="action-button delete" type="button" onclick="window.makersListActions.remove(${maker.id}, '${escapeQuotes(maker.name || "Maker")}')">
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
  makersTableBody.innerHTML = `
    <tr>
      <td colspan="4">
        <div class="empty-state">
          <h3>Sin makers</h3>
          <p>${message}</p>
        </div>
      </td>
    </tr>
  `;
}

function renderErrorState(message) {
  makersTableBody.innerHTML = `
    <tr>
      <td colspan="4">
        <div class="empty-state">
          <h3>Error al cargar</h3>
          <p>${message}</p>
        </div>
      </td>
    </tr>
  `;
}

function setLoadingTable() {
  makersTableBody.innerHTML = `
    <tr>
      <td colspan="4">
        <div class="empty-state">
          <h3>Cargando makers...</h3>
          <p>Espera un momento mientras obtenemos los datos.</p>
        </div>
      </td>
    </tr>
  `;
}

function updateSummary() {
  makersCount.textContent = state.totalElements;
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
    fetchMakers();
  }
}

function handleNextPage() {
  if (state.page < state.totalPages - 1) {
    state.page += 1;
    fetchMakers();
  }
}

async function deleteMakerById(id, name) {
  const confirmed = window.confirm(`¿Deseas eliminar el maker "${name}"? Esta acción no se puede deshacer.`);
  if (!confirmed) return;

  try {
    const response = await fetch(`${MAKERS_ENDPOINT}/${id}`, {
      method: "DELETE",
      headers: buildHeaders()
    });

    if (!response.ok) {
      throw new Error("No se pudo eliminar el maker.");
    }

    showFeedback("Maker eliminado correctamente.", "success");

    if (state.page > 0 && state.totalElements === 1) {
      state.page -= 1;
    }

    fetchMakers();
  } catch (error) {
    console.error("Error eliminando maker:", error);
    showFeedback(error.message || "No se pudo eliminar el maker.", "error");
  }
}

function showFeedback(message, type) {
  feedbackBox.textContent = message;
  feedbackBox.className = `feedback-box show ${type}`;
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

window.makersListActions = {
  view(id) {
    goTo(`${ROUTES.makerEdit}?id=${id}`);
  },
  remove(id, name) {
    deleteMakerById(id, name);
  }
};
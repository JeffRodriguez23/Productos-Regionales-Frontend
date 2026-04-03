const DEV_MODE = true;

const ROUTES = {
  moduleDashboard: "/Pages/Legumbreria/dashboard-legumbreria.html",
  categoriesList: "/Pages/Legumbreria/Categories/categories-list.html",
  groceryDetail: "/Pages/Legumbreria/Groceries/grocery-detail.html",
  login: "/Pages/Auth/login.html"
};

const API_BASE_URL = "http://localhost:8080";
const API_ADMIN_BASE = `${API_BASE_URL}/api/legumbreria/admin`;
const CATEGORIES_ENDPOINT = `${API_ADMIN_BASE}/categories`;

const form = document.getElementById("categoryEditForm");

const categoryNameInput = document.getElementById("categoryName");
const categoryNameError = document.getElementById("categoryNameError");
const nameCounter = document.getElementById("nameCounter");

const backListButton = document.getElementById("backListButton");
const backModuleButton = document.getElementById("backModuleButton");
const restoreFormButton = document.getElementById("restoreFormButton");
const submitFormButton = document.getElementById("submitFormButton");
const deleteCategoryButton = document.getElementById("deleteCategoryButton");
const feedbackBox = document.getElementById("feedbackBox");

const categorySummary = document.getElementById("categorySummary");
const relationAlert = document.getElementById("relationAlert");
const relatedGroceriesTableBody = document.getElementById("relatedGroceriesTableBody");

let currentCategoryId = null;
let originalFormState = null;
let currentCategoryName = "";
let currentRelatedGroceries = [];

document.addEventListener("DOMContentLoaded", async () => {
  if (!DEV_MODE) {
    protectRoute();
  }

  const categoryId = getCategoryIdFromQuery();
  if (!categoryId) {
    showFeedback("No se encontró un ID de categoría válido para editar.", "error");
    disableForm();
    return;
  }

  currentCategoryId = categoryId;

  bindEvents();
  updateNameCounter();

  try {
    await loadCategoryData(categoryId);
  } catch (error) {
    console.error("Error inicializando edición de categoría:", error);
    showFeedback("No se pudo inicializar la edición de la categoría.", "error");
    disableForm();
  }
});

function bindEvents() {
  form?.addEventListener("submit", handleSubmit);

  backListButton?.addEventListener("click", () => goTo(ROUTES.categoriesList));
  backModuleButton?.addEventListener("click", () => goTo(ROUTES.moduleDashboard));
  restoreFormButton?.addEventListener("click", restoreOriginalValues);
  deleteCategoryButton?.addEventListener("click", handleDeleteCategory);

  categoryNameInput?.addEventListener("input", () => {
    clearFieldError(categoryNameError);
    updateNameCounter();
  });
}

async function loadCategoryData(categoryId) {
  const response = await fetch(`${CATEGORIES_ENDPOINT}/${categoryId}`, {
    method: "GET",
    headers: buildHeaders()
  });

  if (!response.ok) {
    throw new Error("No se pudo cargar la categoría.");
  }

  const category = await response.json();
  currentCategoryName = category.categoryName || "";
  currentRelatedGroceries = Array.isArray(category.groceries) ? category.groceries : [];

  applyCategoryDataToForm(category);
  renderSummary(category);
  renderRelatedGroceries(currentRelatedGroceries);
  renderRelationAlert(currentRelatedGroceries);
  originalFormState = getFormData();
}

function applyCategoryDataToForm(category) {
  categoryNameInput.value = category.categoryName || "";
  updateNameCounter();
}

function renderSummary(category) {
  const relatedCount = Array.isArray(category.groceries) ? category.groceries.length : 0;

  categorySummary.innerHTML = `
    <li>ID: ${category.id ?? "--"}</li>
    <li>Nombre: ${escapeHtml(category.categoryName ?? "--")}</li>
    <li>Groceries asociados: ${relatedCount}</li>
  `;
}

function renderRelationAlert(groceries) {
  const count = groceries.length;

  if (count > 0) {
    relationAlert.className = "relation-alert warning";
    relationAlert.textContent = `Esta categoría tiene ${count} grocery${count > 1 ? "s" : ""} asociado${count > 1 ? "s" : ""}. Se recomienda revisarlos antes de eliminarla.`;
    return;
  }

  relationAlert.className = "relation-alert success";
  relationAlert.textContent = "Esta categoría no tiene groceries asociados actualmente.";
}

function renderRelatedGroceries(groceries) {
  if (!groceries.length) {
    relatedGroceriesTableBody.innerHTML = `
      <tr>
        <td colspan="4">
          <div class="empty-state small-state">
            <h3>Sin relaciones activas</h3>
            <p>La categoría no tiene groceries asociados actualmente.</p>
          </div>
        </td>
      </tr>
    `;
    return;
  }

  relatedGroceriesTableBody.innerHTML = groceries
    .map((grocery) => {
      return `
        <tr>
          <td>${grocery.id ?? "-"}</td>
          <td>${escapeHtml(grocery.groceryName ?? "-")}</td>
          <td>${escapeHtml(grocery.groceryOrigin ?? "-")}</td>
          <td>
            <button
              class="table-action-button"
              type="button"
              onclick="window.categoryEditActions.viewGrocery(${grocery.id})"
            >
              Ver grocery
            </button>
          </td>
        </tr>
      `;
    })
    .join("");
}

function updateNameCounter() {
  const length = categoryNameInput.value.length;
  nameCounter.textContent = `${length} / 50`;
}

function restoreOriginalValues() {
  if (!originalFormState) return;

  categoryNameInput.value = originalFormState.categoryName;
  clearAllErrors();
  hideFeedback();
  updateNameCounter();
}

async function handleSubmit(event) {
  event.preventDefault();

  hideFeedback();
  clearAllErrors();

  const formData = getFormData();
  const isValid = validateForm(formData);

  if (!isValid) {
    showFeedback("Revisa el nombre de la categoría antes de guardar los cambios.", "error");
    return;
  }

  setSubmittingState(true);

  try {
    const response = await fetch(`${CATEGORIES_ENDPOINT}/${currentCategoryId}`, {
      method: "PUT",
      headers: buildHeaders(),
      body: JSON.stringify(formData)
    });

    let responseData = null;
    try {
      responseData = await response.json();
    } catch {
      responseData = null;
    }

    if (!response.ok) {
      const apiMessage =
        responseData?.message ||
        responseData?.error ||
        responseData?.detail ||
        "No se pudo actualizar la categoría.";

      throw new Error(apiMessage);
    }

    showFeedback("Categoría actualizada correctamente.", "success");

    setTimeout(() => {
      goTo(ROUTES.categoriesList);
    }, 900);
  } catch (error) {
    console.error("Error actualizando categoría:", error);
    showFeedback(error.message || "No se pudo actualizar la categoría.", "error");
  } finally {
    setSubmittingState(false);
  }
}

async function handleDeleteCategory() {
  if (!currentCategoryId) return;

  const confirmed = window.confirm(
    `¿Deseas eliminar la categoría "${currentCategoryName}"? Esta acción no se puede deshacer.`
  );

  if (!confirmed) return;

  try {
    const response = await fetch(`${CATEGORIES_ENDPOINT}/${currentCategoryId}`, {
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

    setTimeout(() => {
      goTo(ROUTES.categoriesList);
    }, 900);
  } catch (error) {
    console.error("Error eliminando categoría:", error);
    showFeedback(error.message || "No se pudo eliminar la categoría.", "error");
  }
}

function getFormData() {
  return {
    categoryName: categoryNameInput.value.trim()
  };
}

function validateForm(data) {
  let isValid = true;

  if (!data.categoryName) {
    setFieldError(categoryNameError, "El nombre de la categoría no puede estar vacío.");
    isValid = false;
  } else if (data.categoryName.length > 50) {
    setFieldError(categoryNameError, "El nombre no puede superar los 50 caracteres.");
    isValid = false;
  }

  return isValid;
}

function getCategoryIdFromQuery() {
  const params = new URLSearchParams(window.location.search);
  const id = params.get("id");

  if (!id || Number.isNaN(Number(id)) || Number(id) <= 0) {
    return null;
  }

  return Number(id);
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

function setSubmittingState(isSubmitting) {
  submitFormButton.disabled = isSubmitting;
  submitFormButton.textContent = isSubmitting ? "Guardando..." : "Guardar cambios";
  restoreFormButton.disabled = isSubmitting;
}

function disableForm() {
  const elements = form?.querySelectorAll("input, button");
  elements?.forEach((element) => {
    element.disabled = true;
  });
}

function setFieldError(element, message) {
  element.textContent = message;
}

function clearFieldError(element) {
  element.textContent = "";
}

function clearAllErrors() {
  clearFieldError(categoryNameError);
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

window.categoryEditActions = {
  viewGrocery(id) {
    goTo(`${ROUTES.groceryDetail}?id=${id}`);
  }
};
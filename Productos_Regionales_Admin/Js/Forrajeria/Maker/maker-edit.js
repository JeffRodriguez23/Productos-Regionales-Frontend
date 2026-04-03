const DEV_MODE = true;

const ROUTES = {
  moduleDashboard: "/Pages/Forrajeria/dashboard-forrajeria.html",
  makersList: "/Pages/Forrajeria/Maker/makers-list.html",
  productDetail: "/Pages/Forrajeria/Product/product-detail.html",
  login: "/login.html"
};

const API_BASE_URL = "http://localhost:8080";
const MAKERS_ENDPOINT = `${API_BASE_URL}/api/forrajeria/admin/makers`;

const form = document.getElementById("makerEditForm");

const nameMakerInput = document.getElementById("nameMaker");

const backListButton = document.getElementById("backListButton");
const backModuleButton = document.getElementById("backModuleButton");
const restoreFormButton = document.getElementById("restoreFormButton");
const submitFormButton = document.getElementById("submitFormButton");
const deleteMakerButton = document.getElementById("deleteMakerButton");
const feedbackBox = document.getElementById("feedbackBox");
const makerSummary = document.getElementById("makerSummary");

const linkedProductsTableBody = document.getElementById("linkedProductsTableBody");
const relationBanner = document.getElementById("relationBanner");
const relationBadge = document.getElementById("relationBadge");
const relationBannerText = document.getElementById("relationBannerText");
const deleteWarningBox = document.getElementById("deleteWarningBox");
const deleteWarningText = document.getElementById("deleteWarningText");

const nameMakerError = document.getElementById("nameMakerError");

let currentMakerId = null;
let originalFormState = null;
let currentMakerName = "";
let currentProductsCount = 0;
let currentProducts = [];

document.addEventListener("DOMContentLoaded", async () => {
  if (!DEV_MODE) {
    protectRoute();
  }

  const makerId = getMakerIdFromQuery();
  if (!makerId) {
    showFeedback("No se encontró un ID de maker válido para editar.", "error");
    disableForm();
    return;
  }

  currentMakerId = makerId;

  bindEvents();

  try {
    await loadMakerData(makerId);
  } catch (error) {
    console.error("Error inicializando edición de maker:", error);
    showFeedback("No se pudo inicializar la edición del maker.", "error");
    disableForm();
  }
});

function bindEvents() {
  form?.addEventListener("submit", handleSubmit);

  backListButton?.addEventListener("click", () => goTo(ROUTES.makersList));
  backModuleButton?.addEventListener("click", () => goTo(ROUTES.moduleDashboard));
  restoreFormButton?.addEventListener("click", restoreOriginalValues);
  deleteMakerButton?.addEventListener("click", handleDeleteMaker);

  nameMakerInput?.addEventListener("input", () => clearFieldError(nameMakerError));
}

async function loadMakerData(makerId) {
  try {
    const response = await fetch(`${MAKERS_ENDPOINT}/${makerId}`, {
      method: "GET",
      headers: buildHeaders()
    });

    if (!response.ok) {
      throw new Error("No se pudo cargar el maker a editar.");
    }

    const maker = await response.json();
    applyMakerDataToForm(maker);
    originalFormState = getFormData();
    renderSummary(maker);
    renderLinkedProducts(maker.productList || []);
    updateDangerZone();
  } catch (error) {
    console.error("Error cargando maker:", error);
    showFeedback(error.message || "No se pudo cargar el maker.", "error");
    disableForm();
  }
}

function applyMakerDataToForm(maker) {
  currentMakerName = maker.name || "";
  currentProducts = Array.isArray(maker.productList) ? maker.productList : [];
  currentProductsCount = currentProducts.length;

  nameMakerInput.value = maker.name || "";
}

function renderSummary(maker) {
  const productsCount = Array.isArray(maker.productList) ? maker.productList.length : 0;

  makerSummary.innerHTML = `
    <li>ID: ${maker.id ?? "--"}</li>
    <li>Nombre: ${escapeHtml(maker.name ?? "--")}</li>
    <li>Productos asociados: ${productsCount}</li>
  `;
}

function renderLinkedProducts(products) {
  if (!products.length) {
    linkedProductsTableBody.innerHTML = `
      <tr>
        <td colspan="3">
          <div class="empty-state">
            <h3>Sin productos asociados</h3>
            <p>Este maker no tiene productos registrados actualmente.</p>
          </div>
        </td>
      </tr>
    `;

    relationBadge.textContent = "0 productos";
    relationBanner.className = "relation-banner clean";
    relationBannerText.textContent =
      "Este maker no tiene relaciones activas. La eliminación es operativamente segura desde el punto de vista visual.";

    return;
  }

  linkedProductsTableBody.innerHTML = products
    .map((product) => {
      return `
        <tr>
          <td>${product.id ?? "-"}</td>
          <td>
            <strong>${escapeHtml(product.productName ?? "-")}</strong>
          </td>
          <td>
            <button
              class="product-open-btn"
              type="button"
              onclick="window.makerEditActions.openProductDetail(${product.id})"
            >
              Ver detalle
            </button>
          </td>
        </tr>
      `;
    })
    .join("");

  relationBadge.textContent = `${products.length} producto(s)`;
  relationBanner.className = "relation-banner warning";
  relationBannerText.textContent =
    "Este maker tiene productos asociados. Antes de eliminarlo, revisa cada producto y determina si debes editarlo, reasignarlo o eliminarlo.";
}

function updateDangerZone() {
  if (currentProductsCount > 0) {
    deleteWarningBox.className = "danger-alert warning";
    deleteWarningText.textContent =
      `Este maker tiene ${currentProductsCount} producto(s) asociado(s). Se recomienda revisar primero sus relaciones antes de eliminarlo.`;
    deleteMakerButton.classList.add("danger-disabled-look");
  } else {
    deleteWarningBox.className = "danger-alert safe";
    deleteWarningText.textContent =
      "Este maker no tiene productos asociados actualmente. La eliminación no presenta dependencias visibles desde esta vista.";
    deleteMakerButton.classList.remove("danger-disabled-look");
  }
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

function getMakerIdFromQuery() {
  const params = new URLSearchParams(window.location.search);
  const id = params.get("id");

  if (!id || Number.isNaN(Number(id)) || Number(id) <= 0) {
    return null;
  }

  return Number(id);
}

function goTo(route) {
  window.location.href = route;
}

function restoreOriginalValues() {
  if (!originalFormState) return;

  nameMakerInput.value = originalFormState.nameMaker;
  clearAllErrors();
  hideFeedback();
}

async function handleSubmit(event) {
  event.preventDefault();

  hideFeedback();
  clearAllErrors();

  const formData = getFormData();
  const isValid = validateForm(formData);

  if (!isValid) {
    showFeedback("Revisa el campo antes de guardar los cambios.", "error");
    return;
  }

  const payload = buildUpdatePayload(formData);

  setSubmittingState(true);

  try {
    const response = await fetch(`${MAKERS_ENDPOINT}/${currentMakerId}`, {
      method: "PUT",
      headers: buildHeaders(),
      body: JSON.stringify(payload)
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
        "No se pudo actualizar el maker.";
      throw new Error(apiMessage);
    }

    showFeedback("Maker actualizado correctamente.", "success");

    currentMakerName = formData.nameMaker;
    originalFormState = getFormData();

    setTimeout(() => {
      goTo(ROUTES.makersList);
    }, 900);
  } catch (error) {
    console.error("Error actualizando maker:", error);
    showFeedback(error.message || "No se pudo actualizar el maker.", "error");
  } finally {
    setSubmittingState(false);
  }
}

async function handleDeleteMaker() {
  if (!currentMakerId) return;

  let confirmMessage = `¿Deseas eliminar el maker "${currentMakerName}"? Esta acción no se puede deshacer.`;

  if (currentProductsCount > 0) {
    confirmMessage =
      `El maker "${currentMakerName}" tiene ${currentProductsCount} producto(s) asociado(s).\n\nSe recomienda revisar primero esos productos.\n\n¿Aun así deseas intentar eliminarlo?`;
  }

  const confirmed = window.confirm(confirmMessage);
  if (!confirmed) return;

  try {
    const response = await fetch(`${MAKERS_ENDPOINT}/${currentMakerId}`, {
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
        "No se pudo eliminar el maker.";

      throw new Error(apiMessage);
    }

    showFeedback("Maker eliminado correctamente.", "success");

    setTimeout(() => {
      goTo(ROUTES.makersList);
    }, 900);
  } catch (error) {
    console.error("Error eliminando maker:", error);
    showFeedback(error.message || "No se pudo eliminar el maker.", "error");
  }
}

function getFormData() {
  return {
    nameMaker: nameMakerInput.value.trim()
  };
}

function buildUpdatePayload(data) {
  return {
    nameMaker: data.nameMaker
  };
}

function validateForm(data) {
  let isValid = true;

  if (!data.nameMaker) {
    setFieldError(nameMakerError, "El nombre del maker no puede estar vacío.");
    isValid = false;
  }

  return isValid;
}

function setFieldError(element, message) {
  element.textContent = message;
}

function clearFieldError(element) {
  element.textContent = "";
}

function clearAllErrors() {
  clearFieldError(nameMakerError);
}

function showFeedback(message, type) {
  feedbackBox.textContent = message;
  feedbackBox.className = `feedback-box show ${type}`;
}

function hideFeedback() {
  feedbackBox.textContent = "";
  feedbackBox.className = "feedback-box";
}

function setSubmittingState(isSubmitting) {
  submitFormButton.disabled = isSubmitting;
  submitFormButton.textContent = isSubmitting ? "Guardando..." : "Guardar cambios";
  restoreFormButton.disabled = isSubmitting;
  deleteMakerButton.disabled = isSubmitting;
}

function disableForm() {
  const elements = form?.querySelectorAll("input, button");
  elements?.forEach((element) => {
    element.disabled = true;
  });

  deleteMakerButton.disabled = true;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

window.makerEditActions = {
  openProductDetail(productId) {
    goTo(`${ROUTES.productDetail}?id=${productId}`);
  }
};
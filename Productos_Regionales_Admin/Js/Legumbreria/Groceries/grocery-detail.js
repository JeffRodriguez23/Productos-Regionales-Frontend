const DEV_MODE = true;

const ROUTES = {
  moduleDashboard: "/Pages/Legumbreria/dashboard-legumbreria.html",
  groceriesList: "/Pages/Legumbreria/Groceries/groceries-list.html",
  groceryEdit: "/Pages/Legumbreria/Groceries/grocery-edit.html",
  login: "/login.html"
};

const API_BASE_URL = "http://localhost:8080";
const API_ADMIN_BASE = `${API_BASE_URL}/api/legumbreria/admin`;
const GROCERIES_ENDPOINT = `${API_ADMIN_BASE}/groceries`;

const backListButton = document.getElementById("backListButton");
const backModuleButton = document.getElementById("backModuleButton");
const editGroceryButton = document.getElementById("editGroceryButton");
const deleteGroceryButton = document.getElementById("deleteGroceryButton");
const feedbackBox = document.getElementById("feedbackBox");

const groceryImage = document.getElementById("groceryImage");
const groceryImagePlaceholder = document.getElementById("groceryImagePlaceholder");

const groceryIdBadge = document.getElementById("groceryIdBadge");
const groceryCategoryBadge = document.getElementById("groceryCategoryBadge");
const groceryTitle = document.getElementById("groceryTitle");
const groceryOriginText = document.getElementById("groceryOriginText");
const groceryDescriptionText = document.getElementById("groceryDescriptionText");
const groceryPriceText = document.getElementById("groceryPriceText");
const groceryListPriceText = document.getElementById("groceryListPriceText");

const infoName = document.getElementById("infoName");
const infoOrigin = document.getElementById("infoOrigin");
const infoCategory = document.getElementById("infoCategory");
const infoPrice = document.getElementById("infoPrice");
const specificationsTags = document.getElementById("specificationsTags");
const imageUrlText = document.getElementById("imageUrlText");

let currentGroceryId = null;
let currentGroceryName = "";

document.addEventListener("DOMContentLoaded", async () => {
  if (!DEV_MODE) {
    protectRoute();
  }

  const groceryId = getGroceryIdFromQuery();
  if (!groceryId) {
    showFeedback("No se encontró un ID de grocery válido.", "error");
    disableActions();
    return;
  }

  currentGroceryId = groceryId;

  bindEvents();

  try {
    await loadGroceryDetail(groceryId);
  } catch (error) {
    console.error("Error inicializando detalle grocery:", error);
    showFeedback("No se pudo cargar el detalle del grocery.", "error");
    disableActions();
  }
});

function bindEvents() {
  backListButton?.addEventListener("click", () => goTo(ROUTES.groceriesList));
  backModuleButton?.addEventListener("click", () => goTo(ROUTES.moduleDashboard));

  editGroceryButton?.addEventListener("click", () => {
    if (currentGroceryId) {
      goTo(`${ROUTES.groceryEdit}?id=${currentGroceryId}`);
    }
  });

  deleteGroceryButton?.addEventListener("click", handleDeleteGrocery);
}

async function loadGroceryDetail(groceryId) {
  const response = await fetch(`${GROCERIES_ENDPOINT}/${groceryId}`, {
    method: "GET",
    headers: buildHeaders()
  });

  if (!response.ok) {
    throw new Error("No se pudo obtener el grocery solicitado.");
  }

  const grocery = await response.json();
  currentGroceryName = grocery.groceryName || "";
  applyGroceryDetail(grocery);
}

function applyGroceryDetail(grocery) {
  const groceryId = grocery.id ?? "--";
  const groceryName = grocery.groceryName || "Sin nombre";
  const groceryOrigin = grocery.groceryOrigin || "Sin origen disponible";
  const groceryCategory = grocery.categoryName || "Sin categoría";
  const groceryDescription =
    grocery.groceryDescription?.trim() || "Sin descripción disponible.";
  const groceryImageUrl = grocery.imageUrl || "";
  const specifications = Array.isArray(grocery.specification)
    ? grocery.specification
    : [];

  groceryIdBadge.textContent = `ID: ${groceryId}`;
  groceryCategoryBadge.textContent = `Categoría: ${groceryCategory}`;
  groceryTitle.textContent = groceryName;
  groceryOriginText.textContent = groceryOrigin;
  groceryDescriptionText.textContent = groceryDescription;
  groceryPriceText.textContent = formatPrice(grocery.groceryPrice);
  groceryListPriceText.textContent = `Precio de lista: ${formatPrice(grocery.groceryListPrice)}`;

  infoName.textContent = groceryName;
  infoOrigin.textContent = groceryOrigin;
  infoCategory.textContent = groceryCategory;
  infoPrice.textContent = formatPrice(grocery.groceryPrice);

  imageUrlText.textContent = groceryImageUrl || "Sin URL disponible";

  renderImage(groceryImageUrl, groceryName);
  renderSpecifications(specifications);
}

function renderImage(imageUrl, groceryName) {
  if (!imageUrl) {
    groceryImage.src = "";
    groceryImage.classList.remove("show");
    groceryImagePlaceholder.classList.remove("hide");
    return;
  }

  groceryImage.src = imageUrl;
  groceryImage.alt = groceryName;
  groceryImage.classList.add("show");
  groceryImagePlaceholder.classList.add("hide");

  groceryImage.onerror = () => {
    groceryImage.src = "";
    groceryImage.classList.remove("show");
    groceryImagePlaceholder.classList.remove("hide");
  };
}

function renderSpecifications(specifications) {
  if (!specifications.length) {
    specificationsTags.innerHTML = `
      <span class="detail-tag">Sin especificaciones</span>
    `;
    return;
  }

  specificationsTags.innerHTML = specifications
    .map((spec) => `<span class="detail-tag">${escapeHtml(formatEnumLabel(spec))}</span>`)
    .join("");
}

async function handleDeleteGrocery() {
  if (!currentGroceryId) return;

  const confirmed = window.confirm(
    `¿Deseas eliminar el grocery "${currentGroceryName}"? Esta acción no se puede deshacer.`
  );

  if (!confirmed) return;

  try {
    const response = await fetch(`${GROCERIES_ENDPOINT}/${currentGroceryId}`, {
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

    setTimeout(() => {
      goTo(ROUTES.groceriesList);
    }, 900);
  } catch (error) {
    console.error("Error eliminando grocery:", error);
    showFeedback(error.message || "No se pudo eliminar el grocery.", "error");
  }
}

function getGroceryIdFromQuery() {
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

function disableActions() {
  editGroceryButton.disabled = true;
  deleteGroceryButton.disabled = true;
}

function goTo(route) {
  window.location.href = route;
}

function formatPrice(value) {
  if (value === null || value === undefined || value === "") {
    return "$ 0.000";
  }

  const number = Number(value);
  if (Number.isNaN(number)) {
    return `$ ${value}`;
  }

  return `$ ${number.toFixed(3)}`;
}

function formatEnumLabel(value) {
  if (!value) return "-";

  return String(value)
    .toLowerCase()
    .replace(/_/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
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
const DEV_MODE = true;

const ROUTES = {
  moduleDashboard: "/Pages/Legumbreria/dashboard-legumbreria.html",
  groceriesList: "/Pages/Legumbreria/Groceries/groceries-list.html",
  groceryDetail: "/Pages/Legumbreria/Groceries/grocery-detail.html",
  login: "/login.html"
};

const API_BASE_URL = "http://localhost:8080";
const API_ADMIN_BASE = `${API_BASE_URL}/api/legumbreria/admin`;

const GROCERIES_ENDPOINT = `${API_ADMIN_BASE}/groceries`;
const GROCERY_META_ENDPOINT = `${API_ADMIN_BASE}/groceries/meta`;
const GROCERY_ORIGINS_ENDPOINT = `${API_ADMIN_BASE}/groceries/origins`;
const CATEGORIES_ENDPOINT = `${API_ADMIN_BASE}/categories`;

const form = document.getElementById("groceryEditForm");

const groceryNameInput = document.getElementById("groceryName");
const groceryOriginInput = document.getElementById("groceryOrigin");
const groceryPriceInput = document.getElementById("groceryPrice");
const categoryIdSelect = document.getElementById("categoryId");
const groceryDescriptionInput = document.getElementById("groceryDescription");
const descriptionCounter = document.getElementById("descriptionCounter");
const specificationsContainer = document.getElementById("specificationsContainer");

const imageFileInput = document.getElementById("imageFile");
const imagePreview = document.getElementById("imagePreview");
const imagePreviewPlaceholder = document.getElementById("imagePreviewPlaceholder");
const imageFileName = document.getElementById("imageFileName");
const imageKeyInput = document.getElementById("imageKey");

const backDetailButton = document.getElementById("backDetailButton");
const backListButton = document.getElementById("backListButton");
const restoreFormButton = document.getElementById("restoreFormButton");
const submitFormButton = document.getElementById("submitFormButton");
const feedbackBox = document.getElementById("feedbackBox");
const summaryList = document.getElementById("summaryList");

const groceryNameError = document.getElementById("groceryNameError");
const groceryOriginError = document.getElementById("groceryOriginError");
const groceryPriceError = document.getElementById("groceryPriceError");
const categoryIdError = document.getElementById("categoryIdError");
const groceryDescriptionError = document.getElementById("groceryDescriptionError");
const specificationError = document.getElementById("specificationError");
const imageKeyError = document.getElementById("imageKeyError");

let groceryId = null;
let originalData = null;
let specificationsMeta = [];

document.addEventListener("DOMContentLoaded", async () => {
  if (!DEV_MODE) {
    protectRoute();
  }

  groceryId = getGroceryIdFromQuery();

  if (!groceryId) {
    showFeedback("No se encontró un ID válido para editar el grocery.", "error");
    disableForm();
    return;
  }

  bindEvents();
  updateDescriptionCounter();

  try {
    await initializeForm();
  } catch (error) {
    console.error("Error inicializando edición de grocery:", error);
    showFeedback("No se pudo cargar la información del grocery.", "error");
    disableForm();
  }
});

function bindEvents() {
  form?.addEventListener("submit", handleSubmit);

  backDetailButton?.addEventListener("click", () => goTo(`${ROUTES.groceryDetail}?id=${groceryId}`));
  backListButton?.addEventListener("click", () => goTo(ROUTES.groceriesList));
  restoreFormButton?.addEventListener("click", restoreOriginalValues);

  imageFileInput?.addEventListener("change", handleImageSelection);

  groceryDescriptionInput?.addEventListener("input", () => {
    updateDescriptionCounter();
    clearFieldError(groceryDescriptionError);
  });

  groceryNameInput?.addEventListener("input", () => clearFieldError(groceryNameError));
  groceryOriginInput?.addEventListener("change", () => clearFieldError(groceryOriginError));
  groceryPriceInput?.addEventListener("input", () => clearFieldError(groceryPriceError));
  categoryIdSelect?.addEventListener("change", () => clearFieldError(categoryIdError));
  imageKeyInput?.addEventListener("input", () => clearFieldError(imageKeyError));
}

async function initializeForm() {
  const grocery = await fetchGroceryById(groceryId);

  await Promise.all([
    loadCategoriesOptions(grocery.categoryName),
    loadSpecificationsMeta(grocery.specification || []),
    loadOriginOptions(grocery.groceryOrigin)
  ]);

  fillForm(grocery);
  renderSummary(grocery);

  originalData = getFormData();
}

async function fetchGroceryById(id) {
  const response = await fetch(`${GROCERIES_ENDPOINT}/${id}`, {
    method: "GET",
    headers: buildHeaders()
  });

  if (!response.ok) {
    throw new Error("No se pudo obtener el grocery por ID.");
  }

  return await response.json();
}

async function loadCategoriesOptions(selectedCategoryName = null) {
  const response = await fetch(`${CATEGORIES_ENDPOINT}?page=0&size=100`, {
    method: "GET",
    headers: buildHeaders()
  });

  if (!response.ok) {
    throw new Error("No se pudieron cargar las categorías.");
  }

  const pageData = await response.json();
  const categories = pageData.content || [];

  categoryIdSelect.innerHTML = `<option value="">Selecciona una categoría</option>`;

  categories.forEach((category) => {
    const option = document.createElement("option");
    option.value = category.id ?? "";
    option.textContent = category.categoryName ?? "Categoría";

    if (
      selectedCategoryName &&
      category.categoryName &&
      category.categoryName.toLowerCase() === selectedCategoryName.toLowerCase()
    ) {
      option.selected = true;
    }

    categoryIdSelect.appendChild(option);
  });
}

async function loadSpecificationsMeta(selectedSpecifications = []) {
  const response = await fetch(GROCERY_META_ENDPOINT, {
    method: "GET",
    headers: buildHeaders()
  });

  if (!response.ok) {
    throw new Error("No se pudieron cargar las especificaciones.");
  }

  specificationsMeta = await response.json();
  renderSpecificationCheckboxes(specificationsMeta || [], selectedSpecifications);
}

async function loadOriginOptions(selectedValue = null) {
  const response = await fetch(GROCERY_ORIGINS_ENDPOINT, {
    method: "GET",
    headers: buildHeaders()
  });

  if (!response.ok) {
    throw new Error("No se pudieron cargar los orígenes.");
  }

  const origins = await response.json();

  groceryOriginInput.innerHTML = `<option value="">Selecciona un origen</option>`;

  origins.forEach((origin) => {
    const option = document.createElement("option");
    option.value = origin.value ?? "";
    option.textContent = origin.label ?? origin.value ?? "Origen";

    if (selectedValue && selectedValue === origin.value) {
      option.selected = true;
    }

    groceryOriginInput.appendChild(option);
  });
}

function renderSpecificationCheckboxes(items, selectedSpecifications = []) {
  if (!items.length) {
    specificationsContainer.innerHTML = `
      <p class="specifications-loading">No hay especificaciones disponibles.</p>
    `;
    return;
  }

  const selectedSet = new Set(selectedSpecifications);

  specificationsContainer.innerHTML = items
    .map((item, index) => {
      const checked = selectedSet.has(item.value) ? "checked" : "";
      return `
        <label class="spec-checkbox" for="spec-edit-${index}">
          <input
            type="checkbox"
            id="spec-edit-${index}"
            name="specification"
            value="${escapeHtml(item.value)}"
            ${checked}
          />
          <span>${escapeHtml(item.label)}</span>
        </label>
      `;
    })
    .join("");
}

function fillForm(grocery) {
  groceryNameInput.value = grocery.groceryName ?? "";
  groceryPriceInput.value = grocery.groceryPrice ?? "";
  groceryDescriptionInput.value = grocery.groceryDescription ?? "";
  imageKeyInput.value = grocery.imageUrl ?? "";

  updateDescriptionCounter();
  loadCurrentImagePreview(grocery.imageUrl);
}

function renderSummary(grocery) {
  summaryList.innerHTML = `
    <li>ID: ${grocery.id ?? "--"}</li>
    <li>Nombre: ${escapeHtml(grocery.groceryName ?? "--")}</li>
    <li>Categoría: ${escapeHtml(grocery.categoryName ?? "--")}</li>
    <li>Precio: ${formatPrice(grocery.groceryPrice)}</li>
  `;
}

function updateDescriptionCounter() {
  const length = groceryDescriptionInput.value.length;
  descriptionCounter.textContent = `${length} / 500`;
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

function getGroceryIdFromQuery() {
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
  if (!originalData) return;

  groceryNameInput.value = originalData.groceryName;
  groceryOriginInput.value = originalData.groceryOrigin;
  groceryPriceInput.value = originalData.groceryPrice;
  categoryIdSelect.value = originalData.categoryId;
  groceryDescriptionInput.value = originalData.groceryDescription;
  imageKeyInput.value = originalData.imageKey;

  document
    .querySelectorAll('input[name="specification"]')
    .forEach((checkbox) => {
      checkbox.checked = originalData.specification.includes(checkbox.value);
    });

  updateDescriptionCounter();
  clearAllErrors();
  hideFeedback();

  imageFileInput.value = "";
  imageFileName.textContent = "Imagen actual cargada";
}

function handleImageSelection(event) {
  const file = event.target.files?.[0];

  if (!file) {
    imageFileName.textContent = "Imagen actual cargada";
    return;
  }

  if (!file.type.startsWith("image/")) {
    setFieldError(imageKeyError, "Debes seleccionar un archivo de imagen válido.");
    imageFileInput.value = "";
    return;
  }

  clearFieldError(imageKeyError);

  imageFileName.textContent = file.name;

  const reader = new FileReader();
  reader.onload = (loadEvent) => {
    imagePreview.src = loadEvent.target?.result || "";
    imagePreview.classList.add("show");
    imagePreviewPlaceholder.classList.add("hide");
  };

  reader.readAsDataURL(file);
}

function loadCurrentImagePreview(imageUrl) {
  if (!imageUrl) {
    imagePreview.src = "";
    imagePreview.classList.remove("show");
    imagePreviewPlaceholder.classList.remove("hide");
    return;
  }

  imagePreview.src = imageUrl;
  imagePreview.classList.add("show");
  imagePreviewPlaceholder.classList.add("hide");

  imagePreview.onerror = () => {
    imagePreview.src = "";
    imagePreview.classList.remove("show");
    imagePreviewPlaceholder.classList.remove("hide");
  };
}

async function handleSubmit(event) {
  event.preventDefault();

  hideFeedback();
  clearAllErrors();

  const formData = getFormData();
  const isValid = validateForm(formData);

  if (!isValid) {
    showFeedback("Revisa los campos marcados antes de guardar los cambios.", "error");
    return;
  }

  const payload = buildUpdatePayload(formData);

  if (Object.keys(payload).length === 0) {
    showFeedback("No detectamos cambios para guardar.", "error");
    return;
  }

  setSubmittingState(true);

  try {
    const response = await fetch(`${GROCERIES_ENDPOINT}/${groceryId}`, {
      method: "PATCH",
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
        "No se pudo actualizar el grocery.";

      throw new Error(apiMessage);
    }

    showFeedback("Grocery actualizado correctamente.", "success");

    setTimeout(() => {
      goTo(`${ROUTES.groceryDetail}?id=${groceryId}`);
    }, 900);
  } catch (error) {
    console.error("Error actualizando grocery:", error);
    showFeedback(error.message || "No se pudo actualizar el grocery.", "error");
  } finally {
    setSubmittingState(false);
  }
}

function getFormData() {
  const selectedSpecifications = Array.from(
    document.querySelectorAll('input[name="specification"]:checked')
  ).map((input) => input.value);

  return {
    groceryName: groceryNameInput.value.trim(),
    groceryOrigin: groceryOriginInput.value,
    groceryDescription: groceryDescriptionInput.value.trim(),
    imageKey: imageKeyInput.value.trim(),
    specification: selectedSpecifications,
    groceryPrice: groceryPriceInput.value.trim(),
    categoryId: categoryIdSelect.value.trim()
  };
}

function buildUpdatePayload(data) {
  const payload = {};

  if (data.groceryName !== originalData.groceryName) {
    payload.groceryName = data.groceryName || null;
  }

  if (data.groceryOrigin !== originalData.groceryOrigin) {
    payload.groceryOrigin = data.groceryOrigin || null;
  }

  if (data.groceryDescription !== originalData.groceryDescription) {
    payload.groceryDescription = data.groceryDescription || null;
  }

  if (data.imageKey !== originalData.imageKey) {
    payload.imageKey = data.imageKey || null;
  }

  if (JSON.stringify([...data.specification].sort()) !== JSON.stringify([...originalData.specification].sort())) {
    payload.specification = data.specification;
  }

  if (data.groceryPrice !== originalData.groceryPrice) {
    payload.groceryPrice = data.groceryPrice ? Number(data.groceryPrice).toFixed(3) : null;
  }

  if (data.categoryId !== originalData.categoryId) {
    payload.categoryId = data.categoryId ? Number(data.categoryId) : null;
  }

  return Object.fromEntries(
    Object.entries(payload).filter(([, value]) => value !== undefined)
  );
}

function validateForm(data) {
  let isValid = true;

  if (!data.groceryName) {
    setFieldError(groceryNameError, "El nombre no puede estar vacío.");
    isValid = false;
  }

  if (data.groceryName && data.groceryName.length > 30) {
    setFieldError(groceryNameError, "El nombre no puede tener más de 30 caracteres.");
    isValid = false;
  }

  if (!data.groceryOrigin) {
    setFieldError(groceryOriginError, "Debes seleccionar un origen.");
    isValid = false;
  }

  if (data.groceryDescription && data.groceryDescription.length > 500) {
    setFieldError(groceryDescriptionError, "La descripción no puede superar los 500 caracteres.");
    isValid = false;
  }

  if (!data.imageKey) {
    setFieldError(imageKeyError, "El imageKey no puede estar vacío.");
    isValid = false;
  }

  if (!data.specification.length) {
    setFieldError(specificationError, "Debes seleccionar al menos una especificación.");
    isValid = false;
  }

  if (data.groceryPrice) {
    if (!isValidPrice(data.groceryPrice)) {
      setFieldError(groceryPriceError, "El precio debe ser mayor a 0 y tener hasta 3 decimales.");
      isValid = false;
    }
  }

  if (!data.categoryId) {
    setFieldError(categoryIdError, "Debes seleccionar una categoría.");
    isValid = false;
  } else if (Number(data.categoryId) <= 0) {
    setFieldError(categoryIdError, "La categoría debe ser un identificador positivo.");
    isValid = false;
  }

  return isValid;
}

function isValidPrice(value) {
  const numeric = Number(value);
  const regex = /^\d{1,6}(\.\d{1,3})?$/;
  return regex.test(value) && !Number.isNaN(numeric) && numeric > 0;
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

function setFieldError(element, message) {
  element.textContent = message;
}

function clearFieldError(element) {
  element.textContent = "";
}

function clearAllErrors() {
  clearFieldError(groceryNameError);
  clearFieldError(groceryOriginError);
  clearFieldError(groceryPriceError);
  clearFieldError(categoryIdError);
  clearFieldError(groceryDescriptionError);
  clearFieldError(specificationError);
  clearFieldError(imageKeyError);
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
}

function disableForm() {
  const elements = form?.querySelectorAll("input, textarea, select, button");
  elements?.forEach((element) => {
    element.disabled = true;
  });
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}
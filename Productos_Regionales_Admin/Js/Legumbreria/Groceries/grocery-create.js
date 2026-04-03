const DEV_MODE = true;

const ROUTES = {
  moduleDashboard: "/Pages/Legumbreria/dashboard-legumbreria.html",
  groceriesList: "/Pages/Legumbreria/Groceries/groceries-list.html",
  login: "/login.html"
};

const API_BASE_URL = "http://localhost:8080";
const API_ADMIN_BASE = `${API_BASE_URL}/api/legumbreria/admin`;

const GROCERIES_ENDPOINT = `${API_ADMIN_BASE}/groceries`;
const GROCERY_META_ENDPOINT = `${API_ADMIN_BASE}/groceries/meta`;
const GROCERY_ORIGINS_ENDPOINT = `${API_ADMIN_BASE}/groceries/origins`;
const CATEGORIES_ENDPOINT = `${API_ADMIN_BASE}/categories`;

const form = document.getElementById("groceryCreateForm");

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

const backListButton = document.getElementById("backListButton");
const backModuleButton = document.getElementById("backModuleButton");
const resetFormButton = document.getElementById("resetFormButton");
const submitFormButton = document.getElementById("submitFormButton");
const feedbackBox = document.getElementById("feedbackBox");

const groceryNameError = document.getElementById("groceryNameError");
const groceryOriginError = document.getElementById("groceryOriginError");
const groceryPriceError = document.getElementById("groceryPriceError");
const categoryIdError = document.getElementById("categoryIdError");
const groceryDescriptionError = document.getElementById("groceryDescriptionError");
const specificationError = document.getElementById("specificationError");
const imageKeyError = document.getElementById("imageKeyError");

document.addEventListener("DOMContentLoaded", async () => {
  if (!DEV_MODE) {
    protectRoute();
  }

  bindEvents();
  updateDescriptionCounter();

  try {
    await initializeFormMeta();
  } catch (error) {
    console.error("Error inicializando formulario grocery:", error);
    showFeedback("No se pudo cargar la configuración inicial del formulario.", "error");
  }
});

function bindEvents() {
  form?.addEventListener("submit", handleSubmit);

  backListButton?.addEventListener("click", () => goTo(ROUTES.groceriesList));
  backModuleButton?.addEventListener("click", () => goTo(ROUTES.moduleDashboard));
  resetFormButton?.addEventListener("click", handleResetForm);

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

async function initializeFormMeta() {
  await Promise.all([
    loadCategoriesOptions(),
    loadSpecificationsMeta(),
    loadOriginOptions()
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

  categoryIdSelect.innerHTML = `<option value="">Selecciona una categoría</option>`;

  categories.forEach((category) => {
    const option = document.createElement("option");
    option.value = category.id ?? "";
    option.textContent = category.categoryName ?? "Categoría";
    categoryIdSelect.appendChild(option);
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
  renderSpecificationCheckboxes(specifications || []);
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

  groceryOriginInput.innerHTML = `<option value="">Selecciona un origen</option>`;

  origins.forEach((origin) => {
    const option = document.createElement("option");
    option.value = origin.value ?? "";
    option.textContent = origin.label ?? origin.value ?? "Origen";
    groceryOriginInput.appendChild(option);
  });
}

function renderSpecificationCheckboxes(items) {
  if (!items.length) {
    specificationsContainer.innerHTML = `
      <p class="specifications-loading">No hay especificaciones disponibles.</p>
    `;
    return;
  }

  specificationsContainer.innerHTML = items
    .map((item, index) => {
      return `
        <label class="spec-checkbox" for="spec-create-${index}">
          <input
            type="checkbox"
            id="spec-create-${index}"
            name="specification"
            value="${escapeHtml(item.value)}"
          />
          <span>${escapeHtml(item.label)}</span>
        </label>
      `;
    })
    .join("");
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

function goTo(route) {
  window.location.href = route;
}

function handleResetForm() {
  form.reset();
  clearAllErrors();
  hideFeedback();
  resetImageSelection();
  updateDescriptionCounter();

  document
    .querySelectorAll('input[name="specification"]')
    .forEach((checkbox) => {
      checkbox.checked = false;
    });

  if (groceryOriginInput) {
    groceryOriginInput.value = "";
  }
}

function handleImageSelection(event) {
  const file = event.target.files?.[0];

  if (!file) {
    resetImageSelection();
    return;
  }

  if (!file.type.startsWith("image/")) {
    resetImageSelection();
    setFieldError(imageKeyError, "Debes seleccionar un archivo de imagen válido.");
    return;
  }

  clearFieldError(imageKeyError);

  imageFileName.textContent = file.name;

  if (!imageKeyInput.value.trim()) {
    imageKeyInput.value = buildSuggestedImageKey(file.name);
  }

  const reader = new FileReader();
  reader.onload = (loadEvent) => {
    imagePreview.src = loadEvent.target?.result || "";
    imagePreview.classList.add("show");
    imagePreviewPlaceholder.classList.add("hide");
  };

  reader.readAsDataURL(file);
}

function resetImageSelection() {
  if (imageFileInput) {
    imageFileInput.value = "";
  }

  imagePreview.src = "";
  imagePreview.classList.remove("show");
  imagePreviewPlaceholder.classList.remove("hide");
  imageFileName.textContent = "Ningún archivo seleccionado";
}

function buildSuggestedImageKey(fileName) {
  const sanitizedFileName = sanitizeFileName(fileName);
  return `legumbreria/groceries/${sanitizedFileName}`;
}

function sanitizeFileName(fileName) {
  return fileName
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, "_")
    .replace(/[^a-zA-Z0-9._-]/g, "")
    .toLowerCase();
}

async function handleSubmit(event) {
  event.preventDefault();

  hideFeedback();
  clearAllErrors();

  const formData = getFormData();
  const isValid = validateForm(formData);

  if (!isValid) {
    showFeedback("Revisa los campos marcados antes de confirmar el registro.", "error");
    return;
  }

  const payload = buildCreatePayload(formData);

  setSubmittingState(true);

  try {
    const response = await fetch(GROCERIES_ENDPOINT, {
      method: "POST",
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
        "No se pudo registrar el grocery.";
      throw new Error(apiMessage);
    }

    showFeedback("Grocery registrado correctamente.", "success");

    setTimeout(() => {
      goTo(ROUTES.groceriesList);
    }, 900);
  } catch (error) {
    console.error("Error registrando grocery:", error);
    showFeedback(error.message || "No se pudo registrar el grocery.", "error");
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

function buildCreatePayload(data) {
  return {
    groceryName: data.groceryName,
    groceryOrigin: data.groceryOrigin,
    groceryDescription: data.groceryDescription,
    imageKey: data.imageKey,
    specification: data.specification,
    groceryPrice: Number(data.groceryPrice).toFixed(3),
    categoryId: Number(data.categoryId)
  };
}

function validateForm(data) {
  let isValid = true;

  if (!data.groceryName) {
    setFieldError(groceryNameError, "El nombre no puede estar vacío.");
    isValid = false;
  } else if (data.groceryName.length > 30) {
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

  if (!data.groceryPrice) {
    setFieldError(groceryPriceError, "El precio no puede estar vacío.");
    isValid = false;
  } else if (!isValidPrice(data.groceryPrice)) {
    setFieldError(groceryPriceError, "El precio debe ser mayor a 0 y tener hasta 3 decimales.");
    isValid = false;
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
  submitFormButton.textContent = isSubmitting ? "Registrando..." : "Confirmar registro";
  resetFormButton.disabled = isSubmitting;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}
const DEV_MODE = true;

const ROUTES = {
  moduleDashboard: "/Pages/Forrajeria/dashboard-forrajeria.html",
  productsList: "/Pages/Forrajeria/Product/products-list.html",
  login: "/login.html"
};

const API_BASE_URL = "http://localhost:8080";
const PRODUCTS_ENDPOINT = `${API_BASE_URL}/api/forrajeria/admin/products`;
const MAKERS_ENDPOINT = `${API_BASE_URL}/api/forrajeria/admin/makers`;
const PRODUCT_META_ENDPOINT = `${API_BASE_URL}/api/forrajeria/admin/products/meta`;

const form = document.getElementById("productCreateForm");

const productNameInput = document.getElementById("productName");
const productAgeStageSelect = document.getElementById("productAgeStage");
const productTypeSelect = document.getElementById("productType");
const productSizeSelect = document.getElementById("productSize");
const productFlavorInput = document.getElementById("productFlavor");
const productProteinInput = document.getElementById("productProtein");
const productWeightInput = document.getElementById("productWeight");
const productPriceInput = document.getElementById("productPrice");
const makerIdSelect = document.getElementById("makerId");
const imageKeyInput = document.getElementById("imageKey");
const descriptionInput = document.getElementById("description");
const descriptionCounter = document.getElementById("descriptionCounter");

const imageFileInput = document.getElementById("imageFile");
const imagePreview = document.getElementById("imagePreview");
const imagePreviewPlaceholder = document.getElementById("imagePreviewPlaceholder");
const imageFileName = document.getElementById("imageFileName");

const backListButton = document.getElementById("backListButton");
const backModuleButton = document.getElementById("backModuleButton");
const resetFormButton = document.getElementById("resetFormButton");
const submitFormButton = document.getElementById("submitFormButton");
const feedbackBox = document.getElementById("feedbackBox");

const productNameError = document.getElementById("productNameError");
const productAgeStageError = document.getElementById("productAgeStageError");
const productTypeError = document.getElementById("productTypeError");
const productSizeError = document.getElementById("productSizeError");
const productFlavorError = document.getElementById("productFlavorError");
const productProteinError = document.getElementById("productProteinError");
const productWeightError = document.getElementById("productWeightError");
const productPriceError = document.getElementById("productPriceError");
const makerIdError = document.getElementById("makerIdError");
const imageKeyError = document.getElementById("imageKeyError");
const descriptionError = document.getElementById("descriptionError");

document.addEventListener("DOMContentLoaded", async () => {
  if (!DEV_MODE) {
    protectRoute();
  }

  bindEvents();
  updateDescriptionCounter();

  try {
    await initializeProductMeta();
    await loadMakers();
  } catch (error) {
    console.error("Error inicializando formulario:", error);
    showFeedback("No se pudo cargar la configuración inicial del formulario.", "error");
  }
});

function bindEvents() {
  form?.addEventListener("submit", handleSubmit);

  backListButton?.addEventListener("click", () => goTo(ROUTES.productsList));
  backModuleButton?.addEventListener("click", () => goTo(ROUTES.moduleDashboard));
  resetFormButton?.addEventListener("click", handleResetForm);

  imageFileInput?.addEventListener("change", handleImageSelection);

  descriptionInput?.addEventListener("input", () => {
    updateDescriptionCounter();
    clearFieldError(descriptionError);
  });

  productNameInput?.addEventListener("input", () => clearFieldError(productNameError));
  productAgeStageSelect?.addEventListener("change", () => clearFieldError(productAgeStageError));
  productTypeSelect?.addEventListener("change", () => clearFieldError(productTypeError));
  productSizeSelect?.addEventListener("change", () => clearFieldError(productSizeError));
  productFlavorInput?.addEventListener("input", () => clearFieldError(productFlavorError));
  productProteinInput?.addEventListener("input", () => clearFieldError(productProteinError));
  productWeightInput?.addEventListener("input", () => clearFieldError(productWeightError));
  productPriceInput?.addEventListener("input", () => clearFieldError(productPriceError));
  makerIdSelect?.addEventListener("change", () => clearFieldError(makerIdError));
  imageKeyInput?.addEventListener("input", () => clearFieldError(imageKeyError));
}

async function initializeProductMeta() {
  const meta = await loadProductMeta();

  populateSelectFromMeta(productAgeStageSelect, meta.productAgeStages);
  populateSelectFromMeta(productSizeSelect, meta.productSizes);
  populateSelectFromMeta(productTypeSelect, meta.productTypes);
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

async function loadMakers() {
  try {
    const response = await fetch(`${MAKERS_ENDPOINT}?page=0&size=100`, {
      method: "GET",
      headers: buildHeaders()
    });

    if (!response.ok) {
      throw new Error("No se pudieron cargar los makers.");
    }

    const pageData = await response.json();
    const makers = pageData.content || [];

    makers.forEach((maker) => {
      const option = document.createElement("option");
      option.value = maker.id ?? "";
      option.textContent = maker.name ?? "Maker";
      makerIdSelect.appendChild(option);
    });
  } catch (error) {
    console.error("Error cargando makers:", error);
    showFeedback("No se pudieron cargar los makers. Verifica la API.", "error");
  }
}

function updateDescriptionCounter() {
  const length = descriptionInput.value.length;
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
  return `forrajeria/products/${sanitizedFileName}`;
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
    const response = await fetch(PRODUCTS_ENDPOINT, {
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
        "No se pudo registrar el producto.";
      throw new Error(apiMessage);
    }

    showFeedback("Producto registrado correctamente.", "success");

    setTimeout(() => {
      goTo(ROUTES.productsList);
    }, 900);
  } catch (error) {
    console.error("Error registrando producto:", error);
    showFeedback(error.message || "No se pudo registrar el producto.", "error");
  } finally {
    setSubmittingState(false);
  }
}

function getFormData() {
  return {
    productName: productNameInput.value.trim(),
    productAgeStage: productAgeStageSelect.value.trim(),
    productType: productTypeSelect.value.trim(),
    productSize: productSizeSelect.value.trim(),
    productFlavor: productFlavorInput.value.trim(),
    productProtein: productProteinInput.value.trim(),
    productWeight: productWeightInput.value.trim(),
    productPrice: productPriceInput.value.trim(),
    makerId: makerIdSelect.value.trim(),
    imageKey: imageKeyInput.value.trim(),
    description: descriptionInput.value.trim()
  };
}

function buildCreatePayload(data) {
  return {
    productName: data.productName,
    productAgeStage: data.productAgeStage,
    productFlavor: data.productFlavor,
    productProtein: data.productProtein,
    productWeight: data.productWeight,
    productSize: data.productSize,
    productType: data.productType,
    productPrice: Number(data.productPrice).toFixed(2),
    description: data.description,
    imageKey: data.imageKey,
    makerId: Number(data.makerId)
  };
}

function validateForm(data) {
  let isValid = true;

  if (!data.productName) {
    setFieldError(productNameError, "El nombre del producto es obligatorio.");
    isValid = false;
  }

  if (!data.productAgeStage) {
    setFieldError(productAgeStageError, "Debes seleccionar una etapa.");
    isValid = false;
  }

  if (!data.productType) {
    setFieldError(productTypeError, "Debes seleccionar un tipo de producto.");
    isValid = false;
  }

  if (!data.productSize) {
    setFieldError(productSizeError, "Debes seleccionar un tamaño.");
    isValid = false;
  }

  if (!data.productFlavor) {
    setFieldError(productFlavorError, "El sabor es obligatorio.");
    isValid = false;
  }

  if (!data.productProtein) {
    setFieldError(productProteinError, "La proteína es obligatoria.");
    isValid = false;
  } else if (!isValidProtein(data.productProtein)) {
    setFieldError(productProteinError, "Formato inválido. Ej: 21% o 21 %");
    isValid = false;
  }

  if (!data.productWeight) {
    setFieldError(productWeightError, "El peso es obligatorio.");
    isValid = false;
  } else if (!isValidWeight(data.productWeight)) {
    setFieldError(productWeightError, "Formato inválido. Ej: 20 Kg., 21.5 Kg., 1/2 Kg., 200 grs.");
    isValid = false;
  }

  if (!data.productPrice) {
    setFieldError(productPriceError, "El precio es obligatorio.");
    isValid = false;
  } else if (!isValidPrice(data.productPrice)) {
    setFieldError(productPriceError, "Debe ser mayor a 0 y tener hasta 2 decimales.");
    isValid = false;
  }

  if (!data.makerId) {
    setFieldError(makerIdError, "Debes seleccionar un maker.");
    isValid = false;
  } else if (Number(data.makerId) <= 0) {
    setFieldError(makerIdError, "El maker debe ser un número positivo.");
    isValid = false;
  }

  if (!data.imageKey) {
    setFieldError(imageKeyError, "Debes ingresar o corregir manualmente un imageKey válido.");
    isValid = false;
  }

  if (data.description && data.description.length > 500) {
    setFieldError(descriptionError, "La descripción no puede superar los 500 caracteres.");
    isValid = false;
  }

  return isValid;
}

function isValidProtein(value) {
  const regex = /^(?:100|[0-9]{1,2})\s?%$/;
  return regex.test(value);
}

function isValidWeight(value) {
  const regex = /^(\d+(\.\d+)?|\d+\/\d+)\s?(kg|Kg|KG|gr|grs|g|G|GRS)\.?$/;
  return regex.test(value);
}

function isValidPrice(value) {
  const numeric = Number(value);
  const regex = /^\d{1,6}(\.\d{1,2})?$/;
  return regex.test(value) && !Number.isNaN(numeric) && numeric > 0;
}

function formatEnumLabel(value) {
  if (!value) return "-";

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
  clearFieldError(productNameError);
  clearFieldError(productAgeStageError);
  clearFieldError(productTypeError);
  clearFieldError(productSizeError);
  clearFieldError(productFlavorError);
  clearFieldError(productProteinError);
  clearFieldError(productWeightError);
  clearFieldError(productPriceError);
  clearFieldError(makerIdError);
  clearFieldError(imageKeyError);
  clearFieldError(descriptionError);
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
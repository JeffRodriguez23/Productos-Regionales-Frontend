const DEV_MODE = true;

const ROUTES = {
  moduleDashboard: "/Pages/Forrajeria/dashboard-forrajeria.html",
  productsList: "/Pages/Forrajeria/Product/products-list.html",
  productDetail: "/Pages/Forrajeria/Product/product-detail.html",
  login: "/login.html"
};

const API_BASE_URL = "http://localhost:8080";
const PRODUCTS_ENDPOINT = `${API_BASE_URL}/api/forrajeria/admin/products`;
const MAKERS_ENDPOINT = `${API_BASE_URL}/api/forrajeria/admin/makers`;
const PRODUCT_META_ENDPOINT = `${API_BASE_URL}/api/forrajeria/admin/products/meta`;

const form = document.getElementById("productEditForm");

const productNameInput = document.getElementById("productName");
const productAgeStageSelect = document.getElementById("productAgeStage");
const productTypeSelect = document.getElementById("productType");
const productSizeSelect = document.getElementById("productSize");
const productFlavorInput = document.getElementById("productFlavor");
const productProteinInput = document.getElementById("productProtein");
const productWeightInput = document.getElementById("productWeight");
const productPriceInput = document.getElementById("productPrice");
const idMakerSelect = document.getElementById("idMaker");
const imageKeyInput = document.getElementById("imageKey");
const productDescriptionInput = document.getElementById("productDescription");
const descriptionCounter = document.getElementById("descriptionCounter");

const imageFileInput = document.getElementById("imageFile");
const imagePreview = document.getElementById("imagePreview");
const imagePreviewPlaceholder = document.getElementById("imagePreviewPlaceholder");
const imageFileName = document.getElementById("imageFileName");

const backDetailButton = document.getElementById("backDetailButton");
const backListButton = document.getElementById("backListButton");
const restoreFormButton = document.getElementById("restoreFormButton");
const submitFormButton = document.getElementById("submitFormButton");
const feedbackBox = document.getElementById("feedbackBox");
const currentProductSummary = document.getElementById("currentProductSummary");

const productNameError = document.getElementById("productNameError");
const productAgeStageError = document.getElementById("productAgeStageError");
const productTypeError = document.getElementById("productTypeError");
const productSizeError = document.getElementById("productSizeError");
const productFlavorError = document.getElementById("productFlavorError");
const productProteinError = document.getElementById("productProteinError");
const productWeightError = document.getElementById("productWeightError");
const productPriceError = document.getElementById("productPriceError");
const idMakerError = document.getElementById("idMakerError");
const imageKeyError = document.getElementById("imageKeyError");
const productDescriptionError = document.getElementById("productDescriptionError");

let currentProductId = null;
let originalFormState = null;

document.addEventListener("DOMContentLoaded", async () => {
  if (!DEV_MODE) {
    protectRoute();
  }

  const productId = getProductIdFromQuery();
  if (!productId) {
    showFeedback("No se encontró un ID de producto válido para editar.", "error");
    disableForm();
    return;
  }

  currentProductId = productId;

  bindEvents();
  updateDescriptionCounter();

  try {
    await initializeProductMeta();
    await loadMakers();
    await loadProductData(productId);
  } catch (error) {
    console.error("Error inicializando edición:", error);
    showFeedback("No se pudo inicializar la edición del producto.", "error");
    disableForm();
  }
});

function bindEvents() {
  form?.addEventListener("submit", handleSubmit);

  backDetailButton?.addEventListener("click", () => {
    if (!currentProductId) return;
    goTo(`${ROUTES.productDetail}?id=${currentProductId}`);
  });

  backListButton?.addEventListener("click", () => goTo(ROUTES.productsList));
  restoreFormButton?.addEventListener("click", restoreOriginalValues);

  imageFileInput?.addEventListener("change", handleImageSelection);

  productDescriptionInput?.addEventListener("input", () => {
    updateDescriptionCounter();
    clearFieldError(productDescriptionError);
  });

  productNameInput?.addEventListener("input", () => clearFieldError(productNameError));
  productAgeStageSelect?.addEventListener("change", () => clearFieldError(productAgeStageError));
  productTypeSelect?.addEventListener("change", () => clearFieldError(productTypeError));
  productSizeSelect?.addEventListener("change", () => clearFieldError(productSizeError));
  productFlavorInput?.addEventListener("input", () => clearFieldError(productFlavorError));
  productProteinInput?.addEventListener("input", () => clearFieldError(productProteinError));
  productWeightInput?.addEventListener("input", () => clearFieldError(productWeightError));
  productPriceInput?.addEventListener("input", () => clearFieldError(productPriceError));
  idMakerSelect?.addEventListener("change", () => clearFieldError(idMakerError));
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
      idMakerSelect.appendChild(option);
    });
  } catch (error) {
    console.error("Error cargando makers:", error);
    showFeedback("No se pudieron cargar los makers. Verifica la API.", "error");
  }
}

async function loadProductData(productId) {
  try {
    const response = await fetch(`${PRODUCTS_ENDPOINT}/${productId}`, {
      method: "GET",
      headers: buildHeaders()
    });

    if (!response.ok) {
      throw new Error("No se pudo cargar el producto a editar.");
    }

    const product = await response.json();
    applyProductDataToForm(product);
    originalFormState = getFormData();
    renderSummary(product);
  } catch (error) {
    console.error("Error cargando producto:", error);
    showFeedback(error.message || "No se pudo cargar el producto.", "error");
    disableForm();
  }
}

function applyProductDataToForm(product) {
  productNameInput.value = product.productName || "";
  productAgeStageSelect.value = product.productAgeStage || "";
  productTypeSelect.value = product.productType || "";
  productSizeSelect.value = product.productSize || "";
  productFlavorInput.value = product.productFlavor || "";
  productProteinInput.value = product.productProtein || "";
  productWeightInput.value = product.productWeight || "";
  productPriceInput.value = normalizePriceInput(product.productPrice);
  imageKeyInput.value = product.imageUrl || "";
  productDescriptionInput.value = product.productDescription || "";

  setMakerSelectionByName(product.nameMaker || "");
  updateDescriptionCounter();
  renderCurrentImage(product.imageUrl || "");
}

function setMakerSelectionByName(makerName) {
  const options = Array.from(idMakerSelect.options);
  const match = options.find(
    (option) => option.textContent.trim().toLowerCase() === makerName.trim().toLowerCase()
  );

  if (match) {
    idMakerSelect.value = match.value;
  }
}

function renderCurrentImage(imageUrl) {
  if (imageUrl) {
    imagePreview.src = imageUrl;
    imagePreview.classList.add("show");
    imagePreviewPlaceholder.classList.add("hide");
    imageFileName.textContent = "Imagen actual cargada";
  } else {
    resetImageSelection();
  }
}

function renderSummary(product) {
  currentProductSummary.innerHTML = `
    <li>ID: ${product.id ?? "--"}</li>
    <li>Nombre: ${product.productName ?? "--"}</li>
    <li>Maker: ${product.nameMaker ?? "--"}</li>
    <li>Precio: ${formatPrice(product.productPrice)}</li>
  `;
}

function updateDescriptionCounter() {
  const length = productDescriptionInput.value.length;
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

function getProductIdFromQuery() {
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

function handleImageSelection(event) {
  const file = event.target.files?.[0];

  if (!file) {
    return;
  }

  if (!file.type.startsWith("image/")) {
    setFieldError(imageKeyError, "Debes seleccionar un archivo de imagen válido.");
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

function resetImageSelection() {
  if (imageFileInput) {
    imageFileInput.value = "";
  }

  imagePreview.src = "";
  imagePreview.classList.remove("show");
  imagePreviewPlaceholder.classList.remove("hide");
  imageFileName.textContent = "Ningún archivo seleccionado";
}

function restoreOriginalValues() {
  if (!originalFormState) return;

  productNameInput.value = originalFormState.productName;
  productAgeStageSelect.value = originalFormState.productAgeStage;
  productTypeSelect.value = originalFormState.productType;
  productSizeSelect.value = originalFormState.productSize;
  productFlavorInput.value = originalFormState.productFlavor;
  productProteinInput.value = originalFormState.productProtein;
  productWeightInput.value = originalFormState.productWeight;
  productPriceInput.value = originalFormState.productPrice;
  idMakerSelect.value = originalFormState.idMaker;
  imageKeyInput.value = originalFormState.imageKey;
  productDescriptionInput.value = originalFormState.productDescription;

  updateDescriptionCounter();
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
    showFeedback("Revisa los campos marcados antes de guardar los cambios.", "error");
    return;
  }

  const payload = buildUpdatePayload(formData);

  setSubmittingState(true);

  try {
    const response = await fetch(`${PRODUCTS_ENDPOINT}/${currentProductId}`, {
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
        "No se pudo actualizar el producto.";
      throw new Error(apiMessage);
    }

    showFeedback("Producto actualizado correctamente.", "success");

    setTimeout(() => {
      goTo(`${ROUTES.productDetail}?id=${currentProductId}`);
    }, 900);
  } catch (error) {
    console.error("Error actualizando producto:", error);
    showFeedback(error.message || "No se pudo actualizar el producto.", "error");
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
    idMaker: idMakerSelect.value.trim(),
    imageKey: imageKeyInput.value.trim(),
    productDescription: productDescriptionInput.value.trim()
  };
}

function buildUpdatePayload(data) {
  return {
    productName: data.productName,
    productAgeStage: data.productAgeStage,
    productFlavor: data.productFlavor,
    productProtein: data.productProtein,
    productWeight: data.productWeight,
    productSize: data.productSize,
    productType: data.productType,
    productPrice: Number(data.productPrice).toFixed(2),
    productDescription: data.productDescription,
    imageKey: data.imageKey,
    idMaker: Number(data.idMaker)
  };
}

function validateForm(data) {
  let isValid = true;

  if (data.productName && data.productName.length > 20) {
    setFieldError(productNameError, "El nombre no puede tener más de 20 caracteres.");
    isValid = false;
  }

  if (data.productFlavor && data.productFlavor.length > 20) {
    setFieldError(productFlavorError, "El sabor no puede tener más de 20 caracteres.");
    isValid = false;
  }

  if (data.productProtein && !isValidProtein(data.productProtein)) {
    setFieldError(productProteinError, "Formato inválido. Ej: 21% o 21 %");
    isValid = false;
  }

  if (data.productWeight && !isValidWeight(data.productWeight)) {
    setFieldError(productWeightError, "Formato inválido. Ej: 20 Kg., 21.5 Kg., 1/2 Kg., 200 grs.");
    isValid = false;
  }

  if (data.productPrice && !isValidPrice(data.productPrice)) {
    setFieldError(productPriceError, "Debe ser mayor a 0 y tener hasta 2 decimales.");
    isValid = false;
  }

  if (data.idMaker && Number(data.idMaker) <= 0) {
    setFieldError(idMakerError, "El maker debe ser un número positivo.");
    isValid = false;
  }

  if (data.productDescription && data.productDescription.length > 500) {
    setFieldError(productDescriptionError, "La descripción no puede superar los 500 caracteres.");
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

function normalizePriceInput(value) {
  if (value === null || value === undefined || value === "") {
    return "";
  }

  const number = Number(value);
  if (Number.isNaN(number)) {
    return "";
  }

  return number.toFixed(2);
}

function formatEnumLabel(value) {
  if (!value) return "-";

  return value
    .toLowerCase()
    .replace(/_/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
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
  clearFieldError(idMakerError);
  clearFieldError(imageKeyError);
  clearFieldError(productDescriptionError);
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
  const elements = form?.querySelectorAll("input, select, textarea, button");
  elements?.forEach((element) => {
    element.disabled = true;
  });
}
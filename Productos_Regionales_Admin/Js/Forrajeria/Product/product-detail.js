const DEV_MODE = true;

const ROUTES = {
  moduleDashboard: "/Pages/Forrajeria/dashboard-forrajeria.html",
  productsList: "/Pages/Forrajeria/Product/products-list.html",
  productEdit: "/Pages/Forrajeria/Product/product-edit.html",
  login: "/login.html"
};

const API_BASE_URL = "http://localhost:8080";
const PRODUCTS_ENDPOINT = `${API_BASE_URL}/api/forrajeria/admin/products`;

const backListButton = document.getElementById("backListButton");
const backModuleButton = document.getElementById("backModuleButton");
const editProductButton = document.getElementById("editProductButton");
const deleteProductButton = document.getElementById("deleteProductButton");
const feedbackBox = document.getElementById("feedbackBox");

const productImage = document.getElementById("productImage");
const imagePlaceholder = document.getElementById("imagePlaceholder");

const productIdBadge = document.getElementById("productIdBadge");
const productTypeBadge = document.getElementById("productTypeBadge");

const productName = document.getElementById("productName");
const productMaker = document.getElementById("productMaker");
const productDescription = document.getElementById("productDescription");
const productPrice = document.getElementById("productPrice");
const productListPrice = document.getElementById("productListPrice");

const fieldProductName = document.getElementById("fieldProductName");
const fieldProductAgeStage = document.getElementById("fieldProductAgeStage");
const fieldProductType = document.getElementById("fieldProductType");
const fieldProductSize = document.getElementById("fieldProductSize");
const fieldProductFlavor = document.getElementById("fieldProductFlavor");
const fieldProductProtein = document.getElementById("fieldProductProtein");
const fieldProductWeight = document.getElementById("fieldProductWeight");
const fieldProductMaker = document.getElementById("fieldProductMaker");
const fieldProductPrice = document.getElementById("fieldProductPrice");
const fieldProductListPrice = document.getElementById("fieldProductListPrice");
const fieldProductDescription = document.getElementById("fieldProductDescription");
const fieldProductImageUrl = document.getElementById("fieldProductImageUrl");

let currentProductId = null;
let currentProductName = "";

document.addEventListener("DOMContentLoaded", async () => {
  if (!DEV_MODE) {
    protectRoute();
  }

  bindEvents();

  const productId = getProductIdFromQuery();
  if (!productId) {
    renderLoadError("No se encontró un ID de producto válido en la URL.");
    return;
  }

  currentProductId = productId;
  await fetchProductById(productId);
});

function bindEvents() {
  backListButton?.addEventListener("click", () => goTo(ROUTES.productsList));
  backModuleButton?.addEventListener("click", () => goTo(ROUTES.moduleDashboard));

  editProductButton?.addEventListener("click", () => {
    if (!currentProductId) return;
    goTo(`${ROUTES.productEdit}?id=${currentProductId}`);
  });

  deleteProductButton?.addEventListener("click", handleDeleteProduct);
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

function getProductIdFromQuery() {
  const params = new URLSearchParams(window.location.search);
  const id = params.get("id");

  if (!id || Number.isNaN(Number(id)) || Number(id) <= 0) {
    return null;
  }

  return Number(id);
}

async function fetchProductById(id) {
  try {
    const response = await fetch(`${PRODUCTS_ENDPOINT}/${id}`, {
      method: "GET",
      headers: buildHeaders()
    });

    if (!response.ok) {
      throw new Error("No se pudo obtener el detalle del producto.");
    }

    const data = await response.json();
    currentProductName = data.productName || "Producto";
    renderProduct(data);
  } catch (error) {
    console.error("Error cargando producto:", error);
    renderLoadError(error.message || "No se pudo cargar el detalle del producto.");
  }
}

function renderProduct(product) {
  hideFeedback();

  const safeName = product.productName || "-";
  const safeMaker = product.nameMaker || "-";
  const safeDescription = product.productDescription || "Sin descripción disponible.";
  const safeType = formatEnumLabel(product.productType || "-");

  productIdBadge.textContent = `ID: ${product.id ?? "--"}`;
  productTypeBadge.textContent = `Tipo: ${safeType}`;

  productName.textContent = safeName;
  productMaker.textContent = `Maker: ${safeMaker}`;
  productDescription.textContent = safeDescription;
  productPrice.textContent = formatPrice(product.productPrice);
  productListPrice.textContent = `Precio de lista: ${formatPrice(product.productListPrice)}`;

  fieldProductName.textContent = safeName;
  fieldProductAgeStage.textContent = formatEnumLabel(product.productAgeStage || "-");
  fieldProductType.textContent = safeType;
  fieldProductSize.textContent = formatEnumLabel(product.productSize || "-");
  fieldProductFlavor.textContent = product.productFlavor || "-";
  fieldProductProtein.textContent = product.productProtein || "-";
  fieldProductWeight.textContent = product.productWeight || "-";
  fieldProductMaker.textContent = safeMaker;
  fieldProductPrice.textContent = formatPrice(product.productPrice);
  fieldProductListPrice.textContent = formatPrice(product.productListPrice);
  fieldProductDescription.textContent = safeDescription;
  fieldProductImageUrl.textContent = product.imageUrl || "-";

  renderProductImage(product.imageUrl);
}

function renderProductImage(imageUrl) {
  if (imageUrl) {
    productImage.src = imageUrl;
    productImage.classList.add("show");
    imagePlaceholder.classList.add("hide");
  } else {
    productImage.src = "";
    productImage.classList.remove("show");
    imagePlaceholder.classList.remove("hide");
  }
}

async function handleDeleteProduct() {
  if (!currentProductId) return;

  const confirmed = window.confirm(
    `¿Deseas eliminar el producto "${currentProductName}"? Esta acción no se puede deshacer.`
  );

  if (!confirmed) return;

  try {
    const response = await fetch(`${PRODUCTS_ENDPOINT}/${currentProductId}`, {
      method: "DELETE",
      headers: buildHeaders()
    });

    if (!response.ok) {
      throw new Error("No se pudo eliminar el producto.");
    }

    showFeedback("Producto eliminado correctamente. Redirigiendo al listado...", "success");

    setTimeout(() => {
      goTo(ROUTES.productsList);
    }, 900);
  } catch (error) {
    console.error("Error eliminando producto:", error);
    showFeedback(error.message || "No se pudo eliminar el producto.", "error");
  }
}

function renderLoadError(message) {
  showFeedback(message, "error");

  productName.textContent = "No se pudo cargar el producto";
  productMaker.textContent = "Maker: --";
  productDescription.textContent = "Verifica el ID o la conexión con la API.";
  productPrice.textContent = "$ --";
  productListPrice.textContent = "Precio de lista: --";
}

function formatEnumLabel(value) {
  if (!value || value === "-") return "-";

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

function showFeedback(message, type) {
  feedbackBox.textContent = message;
  feedbackBox.className = `feedback-box show ${type}`;
}

function hideFeedback() {
  feedbackBox.textContent = "";
  feedbackBox.className = "feedback-box";
}
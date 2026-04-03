const DEV_MODE = true;

const ROUTES = {
  moduleDashboard: "/Pages/Legumbreria/dashboard-legumbreria.html",
  categoriesList: "/Pages/Legumbreria/Categories/categories-list.html",
  login: "/Pages/Auth/login.html"
};

const API_BASE_URL = "http://localhost:8080";
const API_ADMIN_BASE = `${API_BASE_URL}/api/legumbreria/admin`;
const CATEGORIES_ENDPOINT = `${API_ADMIN_BASE}/categories`;

const form = document.getElementById("categoryCreateForm");

const categoryNameInput = document.getElementById("categoryName");
const categoryNameError = document.getElementById("categoryNameError");
const nameCounter = document.getElementById("nameCounter");

const backListButton = document.getElementById("backListButton");
const backModuleButton = document.getElementById("backModuleButton");
const resetFormButton = document.getElementById("resetFormButton");
const submitFormButton = document.getElementById("submitFormButton");
const feedbackBox = document.getElementById("feedbackBox");

document.addEventListener("DOMContentLoaded", () => {
  if (!DEV_MODE) {
    protectRoute();
  }

  bindEvents();
  updateNameCounter();
});

function bindEvents() {
  form?.addEventListener("submit", handleSubmit);

  backListButton?.addEventListener("click", () => goTo(ROUTES.categoriesList));
  backModuleButton?.addEventListener("click", () => goTo(ROUTES.moduleDashboard));
  resetFormButton?.addEventListener("click", handleResetForm);

  categoryNameInput?.addEventListener("input", () => {
    clearFieldError(categoryNameError);
    updateNameCounter();
  });
}

function updateNameCounter() {
  const length = categoryNameInput.value.length;
  nameCounter.textContent = `${length} / 50`;
}

function handleResetForm() {
  form.reset();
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
    showFeedback("Revisa el nombre de la categoría antes de confirmar el registro.", "error");
    return;
  }

  setSubmittingState(true);

  try {
    const response = await fetch(CATEGORIES_ENDPOINT, {
      method: "POST",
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
        "No se pudo registrar la categoría.";

      throw new Error(apiMessage);
    }

    showFeedback("Categoría registrada correctamente.", "success");

    setTimeout(() => {
      goTo(ROUTES.categoriesList);
    }, 900);
  } catch (error) {
    console.error("Error registrando categoría:", error);
    showFeedback(error.message || "No se pudo registrar la categoría.", "error");
  } finally {
    setSubmittingState(false);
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
  } else if (data.categoryName.length < 4) {
    setFieldError(categoryNameError, "El nombre debe tener al menos 4 caracteres.");
    isValid = false;
  } else if (data.categoryName.length > 50) {
    setFieldError(categoryNameError, "El nombre no puede superar los 50 caracteres.");
    isValid = false;
  }

  return isValid;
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

function setSubmittingState(isSubmitting) {
  submitFormButton.disabled = isSubmitting;
  submitFormButton.textContent = isSubmitting ? "Registrando..." : "Confirmar registro";
  resetFormButton.disabled = isSubmitting;
}
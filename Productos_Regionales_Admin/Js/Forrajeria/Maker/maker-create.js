const DEV_MODE = true;

const ROUTES = {
  moduleDashboard: "/Pages/Forrajeria/dashboard-forrajeria.html",
  makersList: "/Pages/Forrajeria/Maker/makers-list.html",
  login: "/login.html"
};

const API_BASE_URL = "http://localhost:8080";
const MAKERS_ENDPOINT = `${API_BASE_URL}/api/forrajeria/admin/makers`;

const form = document.getElementById("makerCreateForm");

const nameMakerInput = document.getElementById("nameMaker");

const backListButton = document.getElementById("backListButton");
const backModuleButton = document.getElementById("backModuleButton");
const resetFormButton = document.getElementById("resetFormButton");
const submitFormButton = document.getElementById("submitFormButton");
const feedbackBox = document.getElementById("feedbackBox");

const nameMakerError = document.getElementById("nameMakerError");

document.addEventListener("DOMContentLoaded", () => {
  if (!DEV_MODE) {
    protectRoute();
  }

  bindEvents();
});

function bindEvents() {
  form?.addEventListener("submit", handleSubmit);

  backListButton?.addEventListener("click", () => goTo(ROUTES.makersList));
  backModuleButton?.addEventListener("click", () => goTo(ROUTES.moduleDashboard));
  resetFormButton?.addEventListener("click", handleResetForm);

  nameMakerInput?.addEventListener("input", () => clearFieldError(nameMakerError));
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
}

async function handleSubmit(event) {
  event.preventDefault();

  hideFeedback();
  clearAllErrors();

  const formData = getFormData();
  const isValid = validateForm(formData);

  if (!isValid) {
    showFeedback("Revisa el campo antes de guardar el maker.", "error");
    return;
  }

  const payload = buildCreatePayload(formData);

  setSubmittingState(true);

  try {
    const response = await fetch(MAKERS_ENDPOINT, {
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
        "No se pudo registrar el maker.";
      throw new Error(apiMessage);
    }

    showFeedback("Maker registrado correctamente.", "success");

    setTimeout(() => {
      goTo(ROUTES.makersList);
    }, 900);
  } catch (error) {
    console.error("Error registrando maker:", error);
    showFeedback(error.message || "No se pudo registrar el maker.", "error");
  } finally {
    setSubmittingState(false);
  }
}

function getFormData() {
  return {
    nameMaker: nameMakerInput.value.trim()
  };
}

function buildCreatePayload(data) {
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
  submitFormButton.textContent = isSubmitting ? "Guardando..." : "Guardar maker";
  resetFormButton.disabled = isSubmitting;
}
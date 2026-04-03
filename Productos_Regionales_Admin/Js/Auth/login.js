const API_BASE_URL = "https://api.tusitio.com";
const LOGIN_ENDPOINT = "/auth/login";
const DASHBOARD_URL = "/dashboard-home.html";

const loginForm = document.getElementById("loginForm");
const emailInput = document.getElementById("email");
const passwordInput = document.getElementById("password");
const rememberMeInput = document.getElementById("rememberMe");
const togglePasswordButton = document.getElementById("togglePassword");
const messageBox = document.getElementById("messageBox");
const loginButton = document.getElementById("loginButton");

const emailError = document.getElementById("emailError");
const passwordError = document.getElementById("passwordError");

document.addEventListener("DOMContentLoaded", () => {
  restoreRememberedEmail();
  bindEvents();
});

function bindEvents() {
  togglePasswordButton.addEventListener("click", togglePasswordVisibility);
  loginForm.addEventListener("submit", handleLoginSubmit);

  emailInput.addEventListener("input", () => {
    clearFieldError(emailError);
    hideMessageBox();
  });

  passwordInput.addEventListener("input", () => {
    clearFieldError(passwordError);
    hideMessageBox();
  });
}

function togglePasswordVisibility() {
  const isHidden = passwordInput.type === "password";
  passwordInput.type = isHidden ? "text" : "password";
  togglePasswordButton.textContent = isHidden ? "Ocultar" : "Ver";
}

async function handleLoginSubmit(event) {
  event.preventDefault();

  hideMessageBox();
  clearAllFieldErrors();

  const formData = getFormData();
  const isValid = validateForm(formData);

  if (!isValid) {
    showMessage("Revisa los campos del formulario.", "error");
    return;
  }

  setLoadingState(true);

  try {
    const responseData = await loginRequest(formData);

    const token = extractToken(responseData);

    if (!token) {
      throw new Error("La API no devolvió un token válido.");
    }

    saveSession(token, responseData, formData.rememberMe);
    saveRememberedEmail(formData.email, formData.rememberMe);

    showMessage("Inicio de sesión exitoso. Redirigiendo...", "success");

    setTimeout(() => {
      window.location.href = DASHBOARD_URL;
    }, 900);
  } catch (error) {
    console.error("Error de login:", error);
    showMessage(resolveLoginErrorMessage(error), "error");
  } finally {
    setLoadingState(false);
  }
}

function getFormData() {
  return {
    email: emailInput.value.trim(),
    password: passwordInput.value.trim(),
    rememberMe: rememberMeInput.checked
  };
}

function validateForm({ email, password }) {
  let isValid = true;

  if (!email) {
    setFieldError(emailError, "El correo electrónico es obligatorio.");
    isValid = false;
  } else if (!isValidEmail(email)) {
    setFieldError(emailError, "Ingresa un correo válido. Ej: usuario@rya.com");
    isValid = false;
  }

  if (!password) {
    setFieldError(passwordError, "La contraseña es obligatoria.");
    isValid = false;
  } else if (!isValidPassword(password)) {
    setFieldError(
      passwordError,
      "La contraseña debe tener al menos 6 caracteres, una mayúscula y un número."
    );
    isValid = false;
  }

  return isValid;
}

function isValidEmail(email) {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

function isValidPassword(password) {
  const passwordRegex = /^(?=.*[A-Z])(?=.*\d).{6,}$/;
  return passwordRegex.test(password);
}

async function loginRequest({ email, password }) {
  const response = await fetch(`${API_BASE_URL}${LOGIN_ENDPOINT}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      email,
      password
    })
  });

  let data = null;

  try {
    data = await response.json();
  } catch (jsonError) {
    data = null;
  }

  if (!response.ok) {
    const apiMessage =
      data?.message ||
      data?.error ||
      data?.detail ||
      "Credenciales inválidas o error de autenticación.";

    throw new Error(apiMessage);
  }

  return data;
}

function extractToken(responseData) {
  return (
    responseData?.token ||
    responseData?.jwt ||
    responseData?.accessToken ||
    responseData?.access_token ||
    null
  );
}

function saveSession(token, responseData, rememberMe) {
  const storage = rememberMe ? localStorage : sessionStorage;

  clearPreviousSession();

  storage.setItem("admin_token", token);
  storage.setItem("admin_authenticated", "true");

  if (responseData?.user) {
    storage.setItem("admin_user", JSON.stringify(responseData.user));
  }

  if (responseData?.role) {
    storage.setItem("admin_role", responseData.role);
  }
}

function clearPreviousSession() {
  localStorage.removeItem("admin_token");
  localStorage.removeItem("admin_authenticated");
  localStorage.removeItem("admin_user");
  localStorage.removeItem("admin_role");

  sessionStorage.removeItem("admin_token");
  sessionStorage.removeItem("admin_authenticated");
  sessionStorage.removeItem("admin_user");
  sessionStorage.removeItem("admin_role");
}

function saveRememberedEmail(email, rememberMe) {
  if (rememberMe) {
    localStorage.setItem("remembered_admin_email", email);
  } else {
    localStorage.removeItem("remembered_admin_email");
  }
}

function restoreRememberedEmail() {
  const rememberedEmail = localStorage.getItem("remembered_admin_email");

  if (rememberedEmail) {
    emailInput.value = rememberedEmail;
    rememberMeInput.checked = true;
  }
}

function resolveLoginErrorMessage(error) {
  if (!navigator.onLine) {
    return "No tienes conexión a internet. Verifica tu red.";
  }

  return error.message || "Ocurrió un error inesperado al iniciar sesión.";
}

function setFieldError(element, message) {
  element.textContent = message;
}

function clearFieldError(element) {
  element.textContent = "";
}

function clearAllFieldErrors() {
  clearFieldError(emailError);
  clearFieldError(passwordError);
}

function showMessage(message, type) {
  messageBox.textContent = message;
  messageBox.className = `message-box show ${type}`;
}

function hideMessageBox() {
  messageBox.textContent = "";
  messageBox.className = "message-box";
}

function setLoadingState(isLoading) {
  loginButton.disabled = isLoading;
  loginButton.textContent = isLoading ? "Validando..." : "Iniciar sesión";
}
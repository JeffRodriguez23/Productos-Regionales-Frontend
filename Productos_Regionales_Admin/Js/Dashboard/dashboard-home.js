const LOGIN_PAGE_URL = "/Pages/login.html";
const FORRAJERIA_DASHBOARD_URL = "/Pages/Forrajeria/dashboard-forrajeria.html";
const LEGUMBRERIA_DASHBOARD_URL = "/Pages/Legumbreria/dashboard-legumbreria.html";

const forrajeriaCard = document.getElementById("forrajeriaCard");
const legumbreriaCard = document.getElementById("legumbreriaCard");
const logoutButton = document.getElementById("logoutButton");

document.addEventListener("DOMContentLoaded", () => {
 // protectDashboard();
  bindEvents();
});

function bindEvents() {
  forrajeriaCard.addEventListener("click", () => {
    goToPage(FORRAJERIA_DASHBOARD_URL);
  });

  legumbreriaCard.addEventListener("click", () => {
    goToPage(LEGUMBRERIA_DASHBOARD_URL);
  });

  forrajeriaCard.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      goToPage(FORRAJERIA_DASHBOARD_URL);
    }
  });

  legumbreriaCard.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      goToPage(LEGUMBRERIA_DASHBOARD_URL);
    }
  });

  logoutButton.addEventListener("click", handleLogout);
}

function protectDashboard() {
  const token = getStoredToken();

  if (!token) {
    window.location.href = LOGIN_PAGE_URL;
  }
}

function getStoredToken() {
  return (
    localStorage.getItem("admin_token") ||
    sessionStorage.getItem("admin_token")
  );
}

function handleLogout() {
  localStorage.removeItem("admin_token");
  localStorage.removeItem("admin_authenticated");
  localStorage.removeItem("admin_user");
  localStorage.removeItem("admin_role");

  sessionStorage.removeItem("admin_token");
  sessionStorage.removeItem("admin_authenticated");
  sessionStorage.removeItem("admin_user");
  sessionStorage.removeItem("admin_role");

  window.location.href = LOGIN_PAGE_URL;
}

function goToPage(url) {
  window.location.href = url;
}
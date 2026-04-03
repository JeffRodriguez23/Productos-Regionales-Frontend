const DEV_MODE = true;

const ROUTES = {
  dashboardHome: "/Pages/Dashboard/dashboard-home.html",
  groceriesList: "/Pages/Legumbreria/Groceries/groceries-list.html",
  groceryCreate: "/Pages/Legumbreria/Groceries/grocery-create.html",
  categoriesList: "/Pages/Legumbreria/Categories/categories-list.html",
  login: "/Pages/Auth/login.html"
};

const API_BASE_URL = "http://localhost:8080";
const API_ADMIN_BASE = `${API_BASE_URL}/api/legumbreria/admin`;

const GROCERIES_ENDPOINT = `${API_ADMIN_BASE}/groceries`;
const GROCERIES_META_ENDPOINT = `${API_ADMIN_BASE}/groceries/meta`;
const CATEGORIES_ENDPOINT = `${API_ADMIN_BASE}/categories`;

const backDashboardButton = document.getElementById("backDashboardButton");
const logoutButton = document.getElementById("logoutButton");

const manageGroceriesCard = document.getElementById("manageGroceriesCard");
const createGroceryCard = document.getElementById("createGroceryCard");
const manageCategoriesCard = document.getElementById("manageCategoriesCard");

const quickGroceriesButton = document.getElementById("quickGroceriesButton");
const quickCreateButton = document.getElementById("quickCreateButton");
const quickCategoriesButton = document.getElementById("quickCategoriesButton");

const groceriesMetric = document.getElementById("groceriesMetric");
const categoriesMetric = document.getElementById("categoriesMetric");
const specificationsMetric = document.getElementById("specificationsMetric");

document.addEventListener("DOMContentLoaded", async () => {
  if (!DEV_MODE) {
    protectRoute();
  }

  bindEvents();
  await loadDashboardMetrics();
});

function bindEvents() {
  backDashboardButton?.addEventListener("click", () => goTo(ROUTES.dashboardHome));
  logoutButton?.addEventListener("click", handleLogout);

  manageGroceriesCard?.addEventListener("click", () => goTo(ROUTES.groceriesList));
  createGroceryCard?.addEventListener("click", () => goTo(ROUTES.groceryCreate));
  manageCategoriesCard?.addEventListener("click", () => goTo(ROUTES.categoriesList));

  manageGroceriesCard?.addEventListener("keydown", handleCardKeyboard);
  createGroceryCard?.addEventListener("keydown", handleCardKeyboard);
  manageCategoriesCard?.addEventListener("keydown", handleCardKeyboard);

  quickGroceriesButton?.addEventListener("click", () => goTo(ROUTES.groceriesList));
  quickCreateButton?.addEventListener("click", () => goTo(ROUTES.groceryCreate));
  quickCategoriesButton?.addEventListener("click", () => goTo(ROUTES.categoriesList));
}

function handleCardKeyboard(event) {
  if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    event.currentTarget.click();
  }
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

async function loadDashboardMetrics() {
  try {
    const [groceriesResponse, categoriesResponse, specificationsResponse] = await Promise.all([
      fetch(`${GROCERIES_ENDPOINT}?page=0&size=1`, {
        method: "GET",
        headers: buildHeaders()
      }),
      fetch(`${CATEGORIES_ENDPOINT}?page=0&size=1`, {
        method: "GET",
        headers: buildHeaders()
      }),
      fetch(GROCERIES_META_ENDPOINT, {
        method: "GET",
        headers: buildHeaders()
      })
    ]);

    if (!groceriesResponse.ok || !categoriesResponse.ok || !specificationsResponse.ok) {
      throw new Error("No se pudieron cargar las métricas del dashboard.");
    }

    const groceriesPage = await groceriesResponse.json();
    const categoriesPage = await categoriesResponse.json();
    const specifications = await specificationsResponse.json();

    groceriesMetric.textContent = groceriesPage.totalElements ?? "--";
    categoriesMetric.textContent = categoriesPage.totalElements ?? "--";
    specificationsMetric.textContent = Array.isArray(specifications)
      ? specifications.length
      : "--";
  } catch (error) {
    console.error("Error cargando métricas de legumbrería:", error);
    groceriesMetric.textContent = "--";
    categoriesMetric.textContent = "--";
    specificationsMetric.textContent = "--";
  }
}

function handleLogout() {
  localStorage.removeItem("admin_token");
  sessionStorage.removeItem("admin_token");
  window.location.href = ROUTES.login;
}

function goTo(route) {
  window.location.href = route;
}
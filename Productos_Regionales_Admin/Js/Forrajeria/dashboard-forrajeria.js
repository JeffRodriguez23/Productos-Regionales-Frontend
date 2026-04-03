const DEV_MODE = true;

const ROUTES = {
  dashboardHome: "/Pages/Dashboard/dashboard-home.html",
  productsList: "/Pages/Forrajeria/Product/products-list.html",
  productCreate: "/Pages/Forrajeria/Product/product-create.html",
  makersList: "/Pages/Forrajeria/Maker/makers-list.html",
  batchDashboard: "/Pages/Forrajeria/batch-dashboard.html",
  login: "/login.html"
};

const API = {
  products: "https://api.tusitio.com/api/forrajeria/admin/products",
  makers: "https://api.tusitio.com/api/forrajeria/admin/makers"
};

const logoutButton = document.getElementById("logoutButton");
const backDashboardButton = document.getElementById("backDashboardButton");

const goProductsCard = document.getElementById("goProductsCard");
const goCreateProductCard = document.getElementById("goCreateProductCard");
const goMakersCard = document.getElementById("goMakersCard");
const goBatchCard = document.getElementById("goBatchCard");

const quickProductsButton = document.getElementById("quickProductsButton");
const quickCreateButton = document.getElementById("quickCreateButton");
const quickMakersButton = document.getElementById("quickMakersButton");

const productsCount = document.getElementById("productsCount");
const makersCount = document.getElementById("makersCount");

document.addEventListener("DOMContentLoaded", async () => {
  if (!DEV_MODE) {
    protectRoute();
  }

  bindEvents();
  await loadModuleSummary();
});

function bindEvents() {
  bindNavigation(goProductsCard, ROUTES.productsList);
  bindNavigation(goCreateProductCard, ROUTES.productCreate);
  bindNavigation(goMakersCard, ROUTES.makersList);
  bindNavigation(goBatchCard, ROUTES.batchDashboard);

  quickProductsButton?.addEventListener("click", () => goTo(ROUTES.productsList));
  quickCreateButton?.addEventListener("click", () => goTo(ROUTES.productCreate));
  quickMakersButton?.addEventListener("click", () => goTo(ROUTES.makersList));

  backDashboardButton?.addEventListener("click", () => goTo(ROUTES.dashboardHome));
  logoutButton?.addEventListener("click", handleLogout);
}

function bindNavigation(element, route) {
  if (!element) return;

  element.addEventListener("click", () => goTo(route));

  element.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      goTo(route);
    }
  });
}

function goTo(route) {
  window.location.href = route;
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

function handleLogout() {
  localStorage.removeItem("admin_token");
  localStorage.removeItem("admin_authenticated");
  localStorage.removeItem("admin_user");
  localStorage.removeItem("admin_role");

  sessionStorage.removeItem("admin_token");
  sessionStorage.removeItem("admin_authenticated");
  sessionStorage.removeItem("admin_user");
  sessionStorage.removeItem("admin_role");

  if (!DEV_MODE) {
    window.location.href = ROUTES.login;
  }
}

async function loadModuleSummary() {
  try {
    const [productsData, makersData] = await Promise.all([
      fetchPage(API.products),
      fetchPage(API.makers)
    ]);

    productsCount.textContent = resolvePageCount(productsData);
    makersCount.textContent = resolvePageCount(makersData);
  } catch (error) {
    console.error("Error cargando resumen del módulo:", error);
    productsCount.textContent = "--";
    makersCount.textContent = "--";
  }
}

async function fetchPage(url) {
  const headers = {
    "Content-Type": "application/json"
  };

  const token = getToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${url}?page=0&size=1`, {
    method: "GET",
    headers
  });

  if (!response.ok) {
    throw new Error("No se pudo cargar el resumen.");
  }

  return response.json();
}

function resolvePageCount(pageData) {
  if (typeof pageData?.totalElements === "number") {
    return pageData.totalElements;
  }

  if (Array.isArray(pageData?.content)) {
    return pageData.content.length;
  }

  return "--";
}
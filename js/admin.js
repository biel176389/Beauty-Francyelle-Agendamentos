import {
  supabase,
  signInAdmin,
  signOut,
  getAuthorizedAdmin
} from "./supabaseClient.js";

const loginPanel = document.querySelector("#login-panel");
const dashboardPanel = document.querySelector("#dashboard-panel");
const loginForm = document.querySelector("#login-form");
const loginFeedback = document.querySelector("#login-feedback");
const dashboardFeedback = document.querySelector("#dashboard-feedback");
const logoutButton = document.querySelector("#logout-button");

function showDashboard() {
  loginPanel.hidden = true;
  dashboardPanel.hidden = false;
}

function showLogin() {
  dashboardPanel.hidden = true;
  loginPanel.hidden = false;
}

loginForm.addEventListener("submit", async event => {
  event.preventDefault();
  const submitButton = loginForm.querySelector('button[type="submit"]');
  const formData = new FormData(loginForm);
  const email = String(formData.get("email") || "").trim();
  const password = String(formData.get("password") || "");

  submitButton.disabled = true;
  loginFeedback.textContent = "Validando acesso...";

  try {
    await signInAdmin(email, password);
    loginFeedback.textContent = "";
    showDashboard();
  } catch (error) {
    console.error("Falha no login administrativo:", error);
    loginFeedback.textContent = error.message || "Não foi possível entrar. Confira seus dados.";
  } finally {
    submitButton.disabled = false;
  }
});

logoutButton.addEventListener("click", async () => {
  logoutButton.disabled = true;
  try {
    await signOut();
    dashboardFeedback.textContent = "";
    showLogin();
  } catch (error) {
    dashboardFeedback.textContent = "Não foi possível encerrar a sessão. Tente novamente.";
  } finally {
    logoutButton.disabled = false;
  }
});

async function restoreSession() {
  try {
    const user = await getAuthorizedAdmin();
    if (user) showDashboard();
    else showLogin();
  } catch (error) {
    console.error("Falha ao validar sessão:", error);
    showLogin();
  }
}

supabase.auth.onAuthStateChange((event, session) => {
  if (event === "SIGNED_OUT" || !session) showLogin();
});

restoreSession();
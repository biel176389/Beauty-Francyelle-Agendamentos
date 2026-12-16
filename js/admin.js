import {
  supabase,
  signInAdmin,
  signOut,
  getAuthorizedAdmin
} from "./js/supabaseClient.js";

const loginPanel = document.querySelector("#login-panel");
const dashboardPanel = document.querySelector("#dashboard-panel");
const loginForm = document.querySelector("#login-form");
const loginFeedback = document.querySelector("#login-feedback");
const dashboardFeedback = document.querySelector("#dashboard-feedback");
const logoutButton = document.querySelector("#logout-button");
const refreshButton = document.querySelector("#refresh-button");
const adminEmail = document.querySelector("#admin-email");

const statToday = document.querySelector("#stat-today");
const statUpcoming = document.querySelector("#stat-upcoming");
const statClients = document.querySelector("#stat-clients");
const statServices = document.querySelector("#stat-services");
const appointmentsList = document.querySelector("#appointments-list");
const agendaPeriod = document.querySelector("#agenda-period");

function showDashboard(user) {
  loginPanel.hidden = true;
  dashboardPanel.hidden = false;
  adminEmail.textContent = user?.email || "";
  loadDashboard();
}

function showLogin() {
  dashboardPanel.hidden = true;
  loginPanel.hidden = false;
  adminEmail.textContent = "";
}

function localDayBounds(date = new Date()) {
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const end = new Date(start);
  end.setDate(end.getDate() + 1);
  return { start: start.toISOString(), end: end.toISOString() };
}

function formatDateTime(value) {
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short"
  }).format(new Date(value));
}

function createAppointmentItem(appointment) {
  const item = document.createElement("article");
  item.className = "appointment-item";

  const time = document.createElement("div");
  time.className = "appointment-time";
  time.textContent = formatDateTime(appointment.start_at);

  const details = document.createElement("div");
  details.className = "appointment-details";
  const client = document.createElement("strong");
  client.textContent = appointment.clients?.full_name || "Cliente não identificado";
  const service = document.createElement("span");
  service.textContent = appointment.services?.name || "Serviço não identificado";
  details.append(client, service);

  const status = document.createElement("span");
  status.className = "appointment-status";
  status.textContent = ({
    pending: "Pendente",
    confirmed: "Confirmado",
    completed: "Concluído",
    cancelled: "Cancelado",
    canceled: "Cancelado",
    no_show: "Não compareceu"
  })[appointment.status] || appointment.status || "Sem status";

  item.append(time, details, status);
  return item;
}

async function loadDashboard() {
  if (refreshButton) refreshButton.disabled = true;
  dashboardFeedback.textContent = "Atualizando informações...";
  appointmentsList.replaceChildren();

  try {
    const now = new Date();
    const { start, end } = localDayBounds(now);
    const nextWeek = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 7).toISOString();

    const [todayResult, upcomingResult, clientsResult, servicesResult, appointmentsResult] = await Promise.all([
      supabase.from("appointments").select("id", { count: "exact", head: true }).gte("start_at", start).lt("start_at", end).not("status", "in", '("cancelled","canceled")'),
      supabase.from("appointments").select("id", { count: "exact", head: true }).gte("start_at", end).lt("start_at", nextWeek).not("status", "in", '("cancelled","canceled")'),
      supabase.from("clients").select("id", { count: "exact", head: true }),
      supabase.from("services").select("id", { count: "exact", head: true }).eq("is_active", true),
      supabase.from("appointments")
        .select("id,start_at,end_at,status,total_price,clients(full_name,whatsapp),services(name)")
        .gte("start_at", now.toISOString())
        .lt("start_at", nextWeek)
        .not("status", "in", '("cancelled","canceled")')
        .order("start_at", { ascending: true })
        .limit(8)
    ]);

    const errors = [todayResult, upcomingResult, clientsResult, servicesResult, appointmentsResult].filter(result => result.error);
    if (errors.length) throw errors[0].error;

    statToday.textContent = String(todayResult.count ?? 0);
    statUpcoming.textContent = String(upcomingResult.count ?? 0);
    statClients.textContent = String(clientsResult.count ?? 0);
    statServices.textContent = String(servicesResult.count ?? 0);

    const appointments = appointmentsResult.data ?? [];
    appointmentsList.replaceChildren();
    if (!appointments.length) {
      const empty = document.createElement("p");
      empty.className = "state-message";
      empty.textContent = "Nenhum atendimento previsto para os próximos dias.";
      appointmentsList.append(empty);
    } else {
      appointments.forEach(appointment => appointmentsList.append(createAppointmentItem(appointment)));
    }

    agendaPeriod.textContent = "Próximos 7 dias";
    dashboardFeedback.textContent = "Dados atualizados com sucesso.";
  } catch (error) {
    console.error("Falha ao carregar painel:", error);
    dashboardFeedback.textContent = "Não foi possível carregar os dados. Verifique a conexão e as permissões do banco.";
    const message = document.createElement("p");
    message.className = "state-message";
    message.textContent = error.message || "Erro ao consultar os dados.";
    appointmentsList.replaceChildren(message);
  } finally {
    if (refreshButton) refreshButton.disabled = false;
  }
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
    const user = await signInAdmin(email, password);
    loginFeedback.textContent = "";
    showDashboard(user);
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

refreshButton.addEventListener("click", loadDashboard);

async function restoreSession() {
  try {
    const user = await getAuthorizedAdmin();
    if (user) showDashboard(user);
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
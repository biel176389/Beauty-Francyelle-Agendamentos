import {
  supabase,
  signInAdmin,
  signOut,
  getAuthorizedAdmin
} from "./supabaseClient.js";

const $ = (selector) => document.querySelector(selector);
const loginPanel = $("#login-panel");
const dashboardPanel = $("#dashboard-panel");
const loginForm = $("#login-form");
const loginFeedback = $("#login-feedback");
const dashboardFeedback = $("#dashboard-feedback");
const logoutButton = $("#logout-button");
const refreshButton = $("#refresh-button");
const adminEmail = $("#admin-email");
const statToday = $("#stat-today");
const statUpcoming = $("#stat-upcoming");
const statClients = $("#stat-clients");
const statServices = $("#stat-services");
const appointmentsList = $("#appointments-list");
const agendaPeriod = $("#agenda-period");

const serviceForm = $("#service-form");
const servicesList = $("#services-list");
const serviceFormFeedback = $("#service-form-feedback");
const saveServiceButton = $("#save-service-button");

function showDashboard(user) {
  loginPanel.hidden = true;
  dashboardPanel.hidden = false;
  adminEmail.textContent = user?.email || "";
  loadDashboard();
  loadServices();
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

function formatPrice(value) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL"
  }).format(Number(value || 0));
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
      supabase.from("appointments").select("id", { count: "exact", head: true }).gte("start_at", start).lt("start_at", end).neq("status", "cancelled"),
      supabase.from("appointments").select("id", { count: "exact", head: true }).gte("start_at", end).lt("start_at", nextWeek).neq("status", "cancelled"),
      supabase.from("clients").select("id", { count: "exact", head: true }),
      supabase.from("services").select("id", { count: "exact", head: true }).eq("is_active", true),
      supabase.from("appointments")
        .select("id,start_at,end_at,status,total_price,clients(full_name,whatsapp),services(name)")
        .gte("start_at", now.toISOString())
        .lt("start_at", nextWeek)
        .neq("status", "cancelled")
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

function resetServiceForm() {
  serviceForm.reset();
  $("#service-id").value = "";
  serviceFormFeedback.textContent = "";
  saveServiceButton.textContent = "Salvar serviço";
  serviceForm.hidden = true;
}

function openServiceForm(service = null) {
  serviceForm.reset();
  $("#service-id").value = service?.id || "";
  $("#service-name").value = service?.name || "";
  $("#service-price").value = service?.price ?? "";
  $("#service-duration").value = service?.duration_minutes ?? "";
  $("#service-description").value = service?.description || "";
  $("#service-image").value = service?.image_url || "";
  $("#service-preparation").value = service?.preparation_instructions || "";
  $("#service-cancellation").value = service?.cancellation_policy || "";
  serviceFormFeedback.textContent = "";
  saveServiceButton.textContent = service ? "Salvar alterações" : "Cadastrar serviço";
  serviceForm.hidden = false;
  serviceForm.scrollIntoView({ behavior: "smooth", block: "start" });
  $("#service-name").focus({ preventScroll: true });
}

function createServiceCard(service) {
  const card = document.createElement("article");
  card.className = "service-item";
  const main = document.createElement("div");
  main.className = "service-item-main";
  const heading = document.createElement("div");
  heading.className = "service-item-heading";
  const name = document.createElement("strong");
  name.textContent = service.name;
  const state = document.createElement("span");
  state.className = service.is_active ? "service-state is-active" : "service-state";
  state.textContent = service.is_active ? "Ativo" : "Inativo";
  heading.append(name, state);
  const meta = document.createElement("p");
  meta.className = "service-meta";
  meta.textContent = formatPrice(service.price) + " · " + service.duration_minutes + " min";
  const description = document.createElement("p");
  description.className = "service-description";
  description.textContent = service.description || "Sem descrição.";
  main.append(heading, meta, description);

  const actions = document.createElement("div");
  actions.className = "service-actions";
  const edit = document.createElement("button");
  edit.type = "button";
  edit.className = "button button-quiet";
  edit.textContent = "Editar";
  edit.addEventListener("click", () => openServiceForm(service));
  const toggle = document.createElement("button");
  toggle.type = "button";
  toggle.className = "button button-quiet";
  toggle.textContent = service.is_active ? "Desativar" : "Ativar";
  toggle.addEventListener("click", () => toggleService(service));
  actions.append(edit, toggle);
  card.append(main, actions);
  return card;
}

async function loadServices() {
  servicesList.replaceChildren();
  const loading = document.createElement("p");
  loading.className = "state-message";
  loading.textContent = "Carregando serviços...";
  servicesList.append(loading);
  try {
    const { data, error } = await supabase
      .from("services")
      .select("id,name,description,image_url,price,duration_minutes,preparation_instructions,cancellation_policy,is_active,created_at")
      .order("name", { ascending: true });
    if (error) throw error;
    servicesList.replaceChildren();
    if (!data?.length) {
      const empty = document.createElement("p");
      empty.className = "state-message";
      empty.textContent = "Nenhum serviço cadastrado. Use “Novo serviço” para adicionar o primeiro procedimento.";
      servicesList.append(empty);
      return;
    }
    data.forEach(service => servicesList.append(createServiceCard(service)));
  } catch (error) {
    console.error("Falha ao carregar serviços:", error);
    const message = document.createElement("p");
    message.className = "state-message";
    message.textContent = error.message || "Não foi possível carregar os serviços.";
    servicesList.replaceChildren(message);
  }
}

async function toggleService(service) {
  const action = service.is_active ? "desativar" : "ativar";
  if (!window.confirm("Deseja " + action + " o serviço “" + service.name + "”?")) return;
  try {
    const { error } = await supabase.from("services")
      .update({ is_active: !service.is_active, updated_at: new Date().toISOString() })
      .eq("id", service.id);
    if (error) throw error;
    dashboardFeedback.textContent = "Status do serviço atualizado.";
    await Promise.all([loadServices(), loadDashboard()]);
  } catch (error) {
    console.error("Falha ao alterar serviço:", error);
    dashboardFeedback.textContent = error.message || "Não foi possível alterar o serviço.";
  }
}

serviceForm.addEventListener("submit", async event => {
  event.preventDefault();
  const id = $("#service-id").value;
  const name = $("#service-name").value.trim();
  const price = Number($("#service-price").value);
  const duration = Number($("#service-duration").value);
  if (!name || !Number.isFinite(price) || price < 0 || !Number.isInteger(duration) || duration <= 0) {
    serviceFormFeedback.textContent = "Confira o nome, o preço e a duração informados.";
    return;
  }

  const payload = {
    name,
    price,
    duration_minutes: duration,
    description: $("#service-description").value.trim() || null,
    image_url: $("#service-image").value.trim() || null,
    preparation_instructions: $("#service-preparation").value.trim() || null,
    cancellation_policy: $("#service-cancellation").value.trim() || null,
    updated_at: new Date().toISOString()
  };
  saveServiceButton.disabled = true;
  serviceFormFeedback.textContent = "Salvando serviço...";
  try {
    const query = id
      ? supabase.from("services").update(payload).eq("id", id)
      : supabase.from("services").insert({ ...payload, is_active: true });
    const { error } = await query;
    if (error) throw error;
    resetServiceForm();
    dashboardFeedback.textContent = id ? "Serviço atualizado com sucesso." : "Serviço cadastrado com sucesso.";
    await Promise.all([loadServices(), loadDashboard()]);
  } catch (error) {
    console.error("Falha ao salvar serviço:", error);
    serviceFormFeedback.textContent = error.message || "Não foi possível salvar. Verifique os dados e tente novamente.";
  } finally {
    saveServiceButton.disabled = false;
  }
});

$("#new-service-button").addEventListener("click", () => openServiceForm());
$("#cancel-service-button").addEventListener("click", resetServiceForm);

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

refreshButton.addEventListener("click", () => {
  loadDashboard();
  loadServices();
});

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

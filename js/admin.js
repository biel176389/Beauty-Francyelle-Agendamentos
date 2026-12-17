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
const imageInput = $("#service-images");
const imageDropzone = $("#service-image-dropzone");
const imagePreview = $("#service-image-preview");
const imageCount = $("#service-image-count");
const MAX_SERVICE_IMAGES = 5;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
let existingServiceImages = [];
let originalServiceImages = [];
let selectedServiceFiles = [];

function showDashboard(user) {
  loginPanel.hidden = true;
  dashboardPanel.hidden = false;
  adminEmail.textContent = user?.email || "";
  loadDashboard();
  loadServices();
  loadScheduleSettings();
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
  existingServiceImages = [];
  originalServiceImages = [];
  selectedServiceFiles = [];
  renderServiceImagePreviews();
  serviceFormFeedback.textContent = "";
  saveServiceButton.textContent = "Salvar serviço";
  serviceForm.hidden = true;
}

function renderServiceImagePreviews() {
  imagePreview.replaceChildren();
  const entries = [
    ...existingServiceImages.map(url => ({ type: "url", value: url })),
    ...selectedServiceFiles.map(file => ({ type: "file", value: file }))
  ];
  entries.forEach((entry, index) => {
    const item = document.createElement("div");
    item.className = "image-preview-item";
    const image = document.createElement("img");
    image.alt = "Foto " + (index + 1) + " do serviço";
    image.src = entry.type === "url" ? entry.value : URL.createObjectURL(entry.value);
    if (entry.type === "file") image.onload = () => URL.revokeObjectURL(image.src);
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "image-remove-button";
    remove.textContent = "×";
    remove.setAttribute("aria-label", "Remover foto " + (index + 1));
    remove.addEventListener("click", () => {
      if (entry.type === "url") existingServiceImages = existingServiceImages.filter((url, i) => i !== existingServiceImages.indexOf(url));
      else selectedServiceFiles.splice(selectedServiceFiles.indexOf(entry.value), 1);
      renderServiceImagePreviews();
    });
    item.append(image, remove);
    imagePreview.append(item);
  });
  const total = entries.length;
  imageCount.textContent = total + " de " + MAX_SERVICE_IMAGES + " fotos selecionadas.";
  imageInput.disabled = total >= MAX_SERVICE_IMAGES;
  imageDropzone.classList.toggle("is-full", total >= MAX_SERVICE_IMAGES);
}

function addServiceImages(fileList) {
  const files = Array.from(fileList || []);
  for (const file of files) {
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      serviceFormFeedback.textContent = "Formato não permitido: " + file.name + ". Use JPG, PNG ou WebP.";
      continue;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      serviceFormFeedback.textContent = file.name + " ultrapassa o limite de 5 MB.";
      continue;
    }
    if (existingServiceImages.length + selectedServiceFiles.length >= MAX_SERVICE_IMAGES) {
      serviceFormFeedback.textContent = "Cada serviço pode ter no máximo 5 fotos.";
      break;
    }
    selectedServiceFiles.push(file);
  }
  imageInput.value = "";
  renderServiceImagePreviews();
}

function compressServiceImage(file) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    const objectUrl = URL.createObjectURL(file);
    image.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const scale = Math.min(1, 1800 / Math.max(image.width, image.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      const context = canvas.getContext("2d");
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      canvas.toBlob(blob => {
        if (!blob) return reject(new Error("Não foi possível otimizar uma das imagens."));
        resolve(blob);
      }, "image/webp", 0.82);
    };
    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Uma das imagens não pôde ser lida."));
    };
    image.src = objectUrl;
  });
}

function getStoragePath(publicUrl) {
  const marker = "/storage/v1/object/public/service-images/";
  const index = publicUrl.indexOf(marker);
  return index < 0 ? null : decodeURIComponent(publicUrl.slice(index + marker.length));
}

async function uploadServiceImages(serviceId) {
  const uploadedUrls = [];
  try {
    for (const file of selectedServiceFiles) {
      const blob = await compressServiceImage(file);
      if (blob.size > MAX_IMAGE_BYTES) throw new Error("Uma imagem otimizada ainda ultrapassa 5 MB.");
      const path = serviceId + "/" + crypto.randomUUID() + ".webp";
      const { error } = await supabase.storage.from("service-images").upload(path, blob, {
        contentType: "image/webp",
        cacheControl: "31536000",
        upsert: false
      });
      if (error) throw error;
      const { data } = supabase.storage.from("service-images").getPublicUrl(path);
      uploadedUrls.push(data.publicUrl);
    }
    return uploadedUrls;
  } catch (error) {
    await removeServiceImages(uploadedUrls);
    throw error;
  }
}

async function removeServiceImages(urls) {
  const paths = urls.map(getStoragePath).filter(Boolean);
  if (!paths.length) return;
  const { error } = await supabase.storage.from("service-images").remove(paths);
  if (error) console.warn("Não foi possível remover algumas fotos antigas:", error);
}

$("#choose-service-images").addEventListener("click", () => imageInput.click());
imageInput.addEventListener("change", () => addServiceImages(imageInput.files));
imageDropzone.addEventListener("click", event => {
  if (event.target.closest("button")) return;
  imageInput.click();
});
imageDropzone.addEventListener("dragover", event => {
  event.preventDefault();
  imageDropzone.classList.add("is-dragging");
});
imageDropzone.addEventListener("dragleave", () => imageDropzone.classList.remove("is-dragging"));
imageDropzone.addEventListener("drop", event => {
  event.preventDefault();
  imageDropzone.classList.remove("is-dragging");
  addServiceImages(event.dataTransfer.files);
});

function openServiceForm(service = null) {
  serviceForm.reset();
  $("#service-id").value = service?.id || "";
  $("#service-name").value = service?.name || "";
  $("#service-price").value = service?.price ?? "";
  $("#service-duration").value = service?.duration_minutes ?? "";
  $("#service-description").value = service?.description || "";
  existingServiceImages = Array.isArray(service?.image_urls) && service.image_urls.length ? [...service.image_urls] : (service?.image_url ? [service.image_url] : []);
  originalServiceImages = [...existingServiceImages];
  selectedServiceFiles = [];
  renderServiceImagePreviews();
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
      .select("id,name,description,image_url,image_urls,price,duration_minutes,preparation_instructions,cancellation_policy,is_active,created_at")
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

  if (existingServiceImages.length + selectedServiceFiles.length > MAX_SERVICE_IMAGES) {
    serviceFormFeedback.textContent = "Cada serviço pode ter no máximo 5 fotos.";
    return;
  }
  saveServiceButton.disabled = true;
  serviceFormFeedback.textContent = "Salvando serviço e fotos...";
  let uploadedUrls = [];
  const serviceImagesBeforeSave = [...originalServiceImages];
  try {
    let serviceId = id;
    if (!serviceId) {
      const { data, error } = await supabase.from("services")
        .insert({
          name, price, duration_minutes: duration,
          description: $("#service-description").value.trim() || null,
          image_url: null, image_urls: [],
          preparation_instructions: $("#service-preparation").value.trim() || null,
          cancellation_policy: $("#service-cancellation").value.trim() || null,
          is_active: true
        })
        .select("id").single();
      if (error) throw error;
      serviceId = data.id;
    }

    uploadedUrls = await uploadServiceImages(serviceId);
    const finalImages = [...existingServiceImages, ...uploadedUrls];
    const payload = {
      name, price, duration_minutes: duration,
      description: $("#service-description").value.trim() || null,
      image_urls: finalImages,
      image_url: finalImages[0] || null,
      preparation_instructions: $("#service-preparation").value.trim() || null,
      cancellation_policy: $("#service-cancellation").value.trim() || null,
      updated_at: new Date().toISOString()
    };
    const { error } = await supabase.from("services").update(payload).eq("id", serviceId);
    if (error) throw error;

    const retained = new Set(finalImages);
    const removed = (serviceImagesBeforeSave || []).filter(url => !retained.has(url));
    await removeServiceImages(removed);
    resetServiceForm();
    dashboardFeedback.textContent = id ? "Serviço atualizado com sucesso." : "Serviço cadastrado com sucesso.";
    await Promise.all([loadServices(), loadDashboard()]);
  } catch (error) {
    if (uploadedUrls.length) await removeServiceImages(uploadedUrls);
    console.error("Falha ao salvar serviço:", error);
    serviceFormFeedback.textContent = error.message || "Não foi possível salvar. Verifique os dados e tente novamente.";
  } finally {
    saveServiceButton.disabled = false;
  }
});

$("#new-service-button").addEventListener("click", () => openServiceForm());
$("#cancel-service-button").addEventListener("click", resetServiceForm);


const WEEKDAYS = ["Domingo","Segunda-feira","Terça-feira","Quarta-feira","Quinta-feira","Sexta-feira","Sábado"];
const availabilityList = $("#availability-list");
const blockedDateList = $("#blocked-date-list");
const availabilityForm = $("#availability-form");
const blockedDateForm = $("#blocked-date-form");
const blockedAllDay = $("#blocked-all-day");
const blockedTimeFields = $("#blocked-time-fields");

function showEmptyList(container, message) {
  const p = document.createElement("p");
  p.className = "state-message";
  p.textContent = message;
  container.replaceChildren(p);
}
function createScheduleRow(title, subtitle, active, onToggle, onDelete) {
  const row = document.createElement("article");
  row.className = "schedule-row";
  const info = document.createElement("div");
  info.className = "schedule-row-info";
  const strong = document.createElement("strong");
  strong.textContent = title;
  const small = document.createElement("span");
  small.textContent = subtitle + (active ? "" : " · Inativo");
  info.append(strong, small);
  const actions = document.createElement("div");
  actions.className = "schedule-row-actions";
  const toggle = document.createElement("button");
  toggle.type = "button";
  toggle.className = "button button-quiet";
  toggle.textContent = active ? "Desativar" : "Ativar";
  toggle.addEventListener("click", onToggle);
  const remove = document.createElement("button");
  remove.type = "button";
  remove.className = "button button-quiet";
  remove.textContent = "Excluir";
  remove.addEventListener("click", onDelete);
  actions.append(toggle, remove);
  row.append(info, actions);
  return row;
}
async function loadScheduleSettings() {
  availabilityList.replaceChildren();
  blockedDateList.replaceChildren();
  try {
    const [availabilityResult, blockedResult] = await Promise.all([
      supabase.from("availability_rules").select("id,day_of_week,start_time,end_time,slot_interval_minutes,is_active").order("day_of_week").order("start_time"),
      supabase.from("blocked_dates").select("id,block_date,start_time,end_time,reason,is_active").order("block_date")
    ]);
    if (availabilityResult.error) throw availabilityResult.error;
    if (blockedResult.error) throw blockedResult.error;
    availabilityList.replaceChildren();
    if (!availabilityResult.data?.length) showEmptyList(availabilityList,"Nenhum horário semanal configurado.");
    else availabilityResult.data.forEach(rule => {
      const time = value => String(value).slice(0,5);
      availabilityList.append(createScheduleRow(
        WEEKDAYS[rule.day_of_week],
        time(rule.start_time) + "–" + time(rule.end_time) + " · intervalos de " + rule.slot_interval_minutes + " min",
        rule.is_active,
        async () => {
          const {error}=await supabase.from("availability_rules").update({is_active:!rule.is_active}).eq("id",rule.id);
          if(error) return alert("Não foi possível alterar: "+error.message);
          loadScheduleSettings();
        },
        async () => {
          if(!confirm("Excluir este horário semanal?")) return;
          const {error}=await supabase.from("availability_rules").delete().eq("id",rule.id);
          if(error) return alert("Não foi possível excluir: "+error.message);
          loadScheduleSettings();
        }
      ));
    });
    blockedDateList.replaceChildren();
    if (!blockedResult.data?.length) showEmptyList(blockedDateList,"Nenhuma data bloqueada.");
    else blockedResult.data.forEach(block => {
      const date = new Date(block.block_date+"T12:00:00");
      const label = new Intl.DateTimeFormat("pt-BR",{dateStyle:"long"}).format(date);
      const period = block.start_time && block.end_time
        ? String(block.start_time).slice(0,5)+"–"+String(block.end_time).slice(0,5)
        : "Dia inteiro";
      blockedDateList.append(createScheduleRow(
        label,
        period + (block.reason ? " · "+block.reason : ""),
        block.is_active,
        async () => {
          const {error}=await supabase.from("blocked_dates").update({is_active:!block.is_active}).eq("id",block.id);
          if(error) return alert("Não foi possível alterar: "+error.message);
          loadScheduleSettings();
        },
        async () => {
          if(!confirm("Excluir este bloqueio?")) return;
          const {error}=await supabase.from("blocked_dates").delete().eq("id",block.id);
          if(error) return alert("Não foi possível excluir: "+error.message);
          loadScheduleSettings();
        }
      ));
    });
  } catch(error) {
    console.error("Falha ao carregar configurações da agenda:",error);
    showEmptyList(availabilityList,"Erro ao carregar horários: "+error.message);
    showEmptyList(blockedDateList,"Erro ao carregar bloqueios: "+error.message);
  }
}
blockedAllDay.addEventListener("change", () => {
  blockedTimeFields.hidden = blockedAllDay.checked;
  $("#blocked-start").required = !blockedAllDay.checked;
  $("#blocked-end").required = !blockedAllDay.checked;
});
availabilityForm.addEventListener("submit", async event => {
  event.preventDefault();
  const day=Number($("#availability-day").value);
  const start=$("#availability-start").value;
  const end=$("#availability-end").value;
  const interval=Number($("#availability-interval").value);
  const feedback=$("#availability-feedback");
  if(!start || !end || end<=start) { feedback.textContent="O horário final precisa ser posterior ao inicial."; return; }
  const button=availabilityForm.querySelector('button[type="submit"]');
  button.disabled=true; feedback.textContent="Salvando horário...";
  try {
    const {error}=await supabase.from("availability_rules").insert({
      day_of_week:day,start_time:start,end_time:end,slot_interval_minutes:interval,is_active:true
    });
    if(error) throw error;
    availabilityForm.reset();
    $("#availability-interval").value="30";
    feedback.textContent="Horário semanal adicionado.";
    await loadScheduleSettings();
  } catch(error) {
    feedback.textContent=error.message || "Não foi possível salvar o horário.";
  } finally { button.disabled=false; }
});
blockedDateForm.addEventListener("submit", async event => {
  event.preventDefault();
  const date=$("#blocked-date").value;
  const allDay=blockedAllDay.checked;
  const start=$("#blocked-start").value;
  const end=$("#blocked-end").value;
  const feedback=$("#blocked-feedback");
  if(!date) { feedback.textContent="Informe a data."; return; }
  if(!allDay && (!start || !end || end<=start)) { feedback.textContent="Informe um período válido; o fim deve ser posterior ao início."; return; }
  const button=blockedDateForm.querySelector('button[type="submit"]');
  button.disabled=true; feedback.textContent="Salvando bloqueio...";
  try {
    const {error}=await supabase.from("blocked_dates").insert({
      block_date:date,start_time:allDay?null:start,end_time:allDay?null:end,
      reason:$("#blocked-reason").value.trim() || null,is_active:true
    });
    if(error) throw error;
    blockedDateForm.reset();
    blockedAllDay.checked=true; blockedTimeFields.hidden=true;
    $("#blocked-start").required=false; $("#blocked-end").required=false;
    feedback.textContent="Data bloqueada com sucesso.";
    await loadScheduleSettings();
  } catch(error) {
    feedback.textContent=error.message || "Não foi possível bloquear a data.";
  } finally { button.disabled=false; }
});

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

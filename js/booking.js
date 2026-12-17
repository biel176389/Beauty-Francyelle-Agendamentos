import { getActiveServices, formatPrice } from "./servicesDb.js";

const list = document.querySelector("#services-list");
const feedback = document.querySelector("#services-feedback");

function createServiceCard(service) {
  const article = document.createElement("article");
  article.className = "service-card";

  const title = document.createElement("h3");
  title.textContent = service.name;

  const description = document.createElement("p");
  description.className = "service-description";
  description.textContent = service.description || "Atendimento realizado com cuidado e atenção aos detalhes.";

  const photos = Array.isArray(service.image_urls) && service.image_urls.length
    ? service.image_urls
    : (service.image_url ? [service.image_url] : []);
  if (photos.length) {
    const gallery = document.createElement("div");
    gallery.className = "service-gallery";
    photos.slice(0, 5).forEach((url, index) => {
      const image = document.createElement("img");
      image.src = url;
      image.alt = "Foto " + (index + 1) + " de " + service.name;
      image.loading = "lazy";
      gallery.append(image);
    });
    article.append(gallery);
  }

  const meta = document.createElement("div");
  meta.className = "service-meta";

  const price = document.createElement("span");
  price.className = "service-price";
  price.textContent = formatPrice(service.price);

  const duration = document.createElement("span");
  duration.className = "service-duration";
  duration.textContent = service.duration_minutes ? service.duration_minutes + " min" : "";

  meta.append(price, duration);
  article.append(title, description, meta);
  return article;
}

async function loadServices() {
  try {
    const services = await getActiveServices();
    list.replaceChildren();

    if (!services.length) {
      const empty = document.createElement("p");
      empty.className = "state-message";
      empty.textContent = "Nenhum serviço está disponível no momento. Entre em contato para mais informações.";
      list.append(empty);
      return;
    }

    services.forEach(service => list.append(createServiceCard(service)));
  } catch (error) {
    console.error("Falha ao carregar serviços:", error);
    list.replaceChildren();
    const message = document.createElement("p");
    message.className = "state-message";
    message.textContent = "Não foi possível carregar os serviços agora. Tente novamente mais tarde.";
    list.append(message);
    feedback.textContent = "Verifique a conexão e as permissões de leitura pública da tabela services.";
  }
}

loadServices();
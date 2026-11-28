const STORAGE_KEY = "tdmxp_api_base_url";

const startRegisterBtn = document.querySelector("#start-register-btn");
const cancelRegisterBtn = document.querySelector("#cancel-register-btn");
const registerSection = document.querySelector("#register-section");
const modeBadge = document.querySelector("#mode-badge");

const toggleConfigButton = document.querySelector("#toggle-api-config");
const configPanel = document.querySelector("#api-config-panel");
const apiUrlInput = document.querySelector("#api-url-input");
const saveApiButton = document.querySelector("#save-api-url");

const registerForm = document.querySelector("#register-form");
const registerSuccess = document.querySelector("#register-success");
const registerError = document.querySelector("#register-error");
const successSummary = document.querySelector("#success-summary");
const successRegions = document.querySelector("#success-regions");
const newRegisterButton = document.querySelector("#new-register-btn");
const addRegionButton = document.querySelector("#add-region-btn");
const regionsList = document.querySelector("#regions-list");

const regNameInput = document.querySelector("#reg-name");
const regEmailInput = document.querySelector("#reg-email");
const regPasswordInput = document.querySelector("#reg-password");

let apiOnline = false;

function getApiBaseUrl() {
  const saved = localStorage.getItem(STORAGE_KEY);
  return saved ? saved.trim().replace(/\/+$/, "") : "";
}

function setApiBaseUrl(url) {
  const clean = (url || "").trim().replace(/\/+$/, "");
  if (clean) {
    localStorage.setItem(STORAGE_KEY, clean);
  } else {
    localStorage.removeItem(STORAGE_KEY);
  }
}

function setMode(isLive) {
  apiOnline = isLive;
  if (isLive) {
    modeBadge.textContent = "API conectada";
    modeBadge.className = "badge badge-ok";
  } else {
    modeBadge.textContent = "Modo demonstração";
    modeBadge.className = "badge badge-demo";
  }
}

function createRegionRow() {
  const wrapper = document.createElement("div");
  wrapper.className = "region-item";
  wrapper.innerHTML = `
    <div class="region-grid">
      <div class="field">
        <label>Cidade</label>
        <input type="text" class="reg-city" required placeholder="Ex.: João Pessoa">
      </div>
      <div class="field">
        <label>UF</label>
        <input type="text" class="reg-uf" maxlength="2" required placeholder="PB">
      </div>
      <div class="field">
        <label>CEP (opcional)</label>
        <input type="text" class="reg-cep" maxlength="9" placeholder="58000-000">
      </div>
      <div class="field">
        <label>Categoria (opcional)</label>
        <select class="reg-category">
          <option value="">Todas as categorias</option>
          <option value="TEMPESTADE">Tempestade</option>
          <option value="INUNDACAO">Inundação</option>
          <option value="DESLIZAMENTO">Deslizamento</option>
          <option value="QUEDA_DE_ENERGIA">Queda de energia</option>
          <option value="AGUA">Água</option>
          <option value="OUTRO">Outro</option>
        </select>
      </div>
    </div>
    <div class="region-top-actions">
      <button type="button" class="btn btn-ghost btn-sm remove-region-btn">Remover região</button>
    </div>
  `;

  wrapper.querySelector(".reg-uf").addEventListener("input", (e) => {
    e.target.value = e.target.value.toUpperCase();
  });

  wrapper.querySelector(".remove-region-btn").addEventListener("click", () => {
    wrapper.remove();
  });

  return wrapper;
}

function collectRegions() {
  const rows = [...regionsList.querySelectorAll(".region-item")];
  return rows.map((row) => {
    const cidade = row.querySelector(".reg-city").value.trim();
    const uf = row.querySelector(".reg-uf").value.trim().toUpperCase();
    const cepRaw = row.querySelector(".reg-cep").value.trim();
    const categoryRaw = row.querySelector(".reg-category").value.trim();

    return {
      cidade,
      uf,
      cep: cepRaw || null,
      categoryFilter: categoryRaw || null
    };
  });
}

function showRegistrationDone(name, email, regions, modeLabel) {
  registerForm.classList.add("hidden");
  registerError.classList.add("hidden");
  registerSuccess.classList.remove("hidden");

  successSummary.textContent =
      `Olá, ${name}! Seu cadastro foi concluído (${modeLabel}) e todos os avisos das regiões abaixo serão sinalizados no e-mail ${email}.`;

  successRegions.innerHTML = regions
      .map((r) => {
        const catLabel = r.categoryFilter ? r.categoryFilter.replaceAll("_", " ") : "Todas as categorias";
        return `<li><strong>${r.cidade} / ${r.uf}</strong> — ${catLabel}</li>`;
      })
      .join("");
}

async function submitRegistration(event) {
  event.preventDefault();
  registerError.classList.add("hidden");

  const name = regNameInput.value.trim();
  const email = regEmailInput.value.trim().toLowerCase();
  const password = regPasswordInput.value;
  const regions = collectRegions();

  if (!name || !email || !password || regions.length === 0) {
    registerError.textContent = "Preencha nome, e-mail, senha e pelo menos uma região.";
    registerError.classList.remove("hidden");
    return;
  }

  const primaryRegion = regions[0];
  const baseUrl = getApiBaseUrl();

  if (!apiOnline) {
    showRegistrationDone(name, email, regions, "confirmação local");
    return;
  }

  try {
    const userRes = await fetch(`${baseUrl}/api/users`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        email,
        password,
        city: primaryRegion.cidade,
        state: primaryRegion.uf
      })
    });

    if (!userRes.ok) {
      const msg = await userRes.text();
      throw new Error(msg || `Falha ao cadastrar usuário (${userRes.status})`);
    }

    const createdUser = await userRes.json();
    const userId = createdUser.id;

    for (const region of regions) {
      const subRes = await fetch(`${baseUrl}/api/subscriptions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId,
          locationName: `${region.cidade}/${region.uf}`,
          cep: region.cep,
          cidade: region.cidade,
          uf: region.uf,
          categoryFilter: region.categoryFilter
        })
      });

      if (!subRes.ok) {
        const msg = await subRes.text();
        throw new Error(msg || `Falha ao vincular região ${region.cidade}/${region.uf}`);
      }
    }

    showRegistrationDone(name, email, regions, "sincronizado com a API");
  } catch (err) {
    registerError.textContent = `Não foi possível concluir o cadastro na API: ${err.message}`;
    registerError.classList.remove("hidden");
  }
}

async function checkApi() {
  const baseUrl = getApiBaseUrl();
  try {
    const response = await fetch(`${baseUrl}/api/health`);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    setMode(true);
  } catch (_) {
    setMode(false);
  }
}

startRegisterBtn.addEventListener("click", () => {
  registerSection.classList.remove("hidden");
  registerSuccess.classList.add("hidden");
  registerForm.classList.remove("hidden");
  checkApi();
  registerSection.scrollIntoView({ behavior: "smooth" });
});

cancelRegisterBtn.addEventListener("click", () => {
  registerSection.classList.add("hidden");
});

addRegionButton.addEventListener("click", () => {
  regionsList.appendChild(createRegionRow());
});

registerForm.addEventListener("submit", submitRegistration);

newRegisterButton.addEventListener("click", () => {
  registerForm.reset();
  const extraRows = [...regionsList.querySelectorAll(".region-item")].slice(1);
  extraRows.forEach((row) => row.remove());
  registerSuccess.classList.add("hidden");
  registerForm.classList.remove("hidden");
});

toggleConfigButton.addEventListener("click", () => {
  apiUrlInput.value = getApiBaseUrl();
  configPanel.classList.toggle("hidden");
});

saveApiButton.addEventListener("click", () => {
  setApiBaseUrl(apiUrlInput.value);
  configPanel.classList.add("hidden");
  checkApi();
});

document.querySelector(".reg-uf").addEventListener("input", (e) => {
  e.target.value = e.target.value.toUpperCase();
});

checkApi();
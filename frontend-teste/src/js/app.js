const startRegisterBtn = document.querySelector("#start-register-btn");
const cancelRegisterBtn = document.querySelector("#cancel-register-btn");
const registerSection = document.querySelector("#register-section");

const registerForm = document.querySelector("#register-form");
const registerSuccess = document.querySelector("#register-success");
const registerError = document.querySelector("#register-error");
const successSummary = document.querySelector("#success-summary");
const successRegions = document.querySelector("#success-regions");
const newRegisterButton = document.querySelector("#new-register-btn");
const addRegionButton = document.querySelector("#add-region-btn");
const regionsList = document.querySelector("#regions-list");

const updateRegionBox = document.querySelector("#update-region-box");
const updateRegionForm = document.querySelector("#update-region-form");
const updateEmailInfo = document.querySelector("#update-email-info");
const updateError = document.querySelector("#update-error");
const backToRegisterBtn = document.querySelector("#back-to-register-btn");

const updCityInput = document.querySelector("#upd-city");
const updUfInput = document.querySelector("#upd-uf");
const updCepInput = document.querySelector("#upd-cep");
const updCategorySelect = document.querySelector("#upd-category");

const regNameInput = document.querySelector("#reg-name");
const regEmailInput = document.querySelector("#reg-email");
const regPasswordInput = document.querySelector("#reg-password");

let existingUserEmail = "";
let existingUserName = "";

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

function openUpdateRegionTab(name, email, prefillRegion) {
    existingUserEmail = email;
    existingUserName = name || "Usuário";

    registerForm.classList.add("hidden");
    registerError.classList.add("hidden");
    registerSuccess.classList.add("hidden");
    updateError.classList.add("hidden");

    updateEmailInfo.textContent =
        `O e-mail ${email} já possui cadastro ativo. Informe abaixo a nova região que deseja acompanhar para receber os avisos.`;

    if (prefillRegion) {
        updCityInput.value = prefillRegion.cidade || "";
        updUfInput.value = prefillRegion.uf || "";
        updCepInput.value = prefillRegion.cep || "";
        updCategorySelect.value = prefillRegion.categoryFilter || "";
    }

    updateRegionBox.classList.remove("hidden");
}

async function fetchAllUserRegions(userId, fallbackRegions) {
    try {
        const res = await fetch(`/api/subscriptions/user/${userId}`);
        if (!res.ok) return fallbackRegions;
        const data = await res.json();
        if (Array.isArray(data) && data.length > 0) {
            return data;
        }
    } catch (_) {
        // fallback caso a rota ainda não esteja disponível
    }
    return fallbackRegions;
}

function showRegistrationDone(name, email, allRegions) {
    registerForm.classList.add("hidden");
    registerError.classList.add("hidden");
    updateRegionBox.classList.add("hidden");
    registerSuccess.classList.remove("hidden");

    successSummary.textContent =
        `Olá, ${name}! Seu cadastro foi concluído e todos os avisos das regiões abaixo serão sinalizados no e-mail ${email}:`;

    successRegions.innerHTML = allRegions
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

    try {
        const userRes = await fetch("/api/users", {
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

        if (userRes.status === 409) {
            openUpdateRegionTab(name, email, primaryRegion);
            return;
        }

        if (!userRes.ok) {
            const text = await userRes.text();
            if (text.toLowerCase().includes("cadastrado")) {
                openUpdateRegionTab(name, email, primaryRegion);
                return;
            }
            throw new Error(text || `Falha ao cadastrar usuário (${userRes.status})`);
        }

        const createdUser = await userRes.json();
        const userId = createdUser.id;

        for (const region of regions) {
            const subRes = await fetch("/api/subscriptions", {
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

        const allRegions = await fetchAllUserRegions(userId, regions);
        showRegistrationDone(name, email, allRegions);
    } catch (err) {
        registerError.textContent = `Não foi possível concluir o cadastro: ${err.message}`;
        registerError.classList.remove("hidden");
    }
}

async function submitRegionUpdate(event) {
    event.preventDefault();
    updateError.classList.add("hidden");

    const novaRegiao = {
        cidade: updCityInput.value.trim(),
        uf: updUfInput.value.trim().toUpperCase(),
        cep: updCepInput.value.trim() || null,
        categoryFilter: updCategorySelect.value.trim() || null
    };

    if (!novaRegiao.cidade || !novaRegiao.uf) {
        updateError.textContent = "Informe a cidade e a UF da nova região.";
        updateError.classList.remove("hidden");
        return;
    }

    try {
        const userRes = await fetch(`/api/users/by-email?email=${encodeURIComponent(existingUserEmail)}`);
        if (!userRes.ok) {
            throw new Error("Não foi possível localizar o usuário pelo e-mail informado.");
        }
        const user = await userRes.json();

        const subRes = await fetch("/api/subscriptions", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                userId: user.id,
                locationName: `${novaRegiao.cidade}/${novaRegiao.uf}`,
                cep: novaRegiao.cep,
                cidade: novaRegiao.cidade,
                uf: novaRegiao.uf,
                categoryFilter: novaRegiao.categoryFilter
            })
        });

        if (!subRes.ok) {
            const msg = await subRes.text();
            throw new Error(msg || "Falha ao adicionar a nova região.");
        }

        const allRegions = await fetchAllUserRegions(user.id, [novaRegiao]);
        showRegistrationDone(user.name || existingUserName, existingUserEmail, allRegions);
    } catch (err) {
        updateError.textContent = err.message;
        updateError.classList.remove("hidden");
    }
}

startRegisterBtn.addEventListener("click", () => {
    registerSection.classList.remove("hidden");
    registerSuccess.classList.add("hidden");
    updateRegionBox.classList.add("hidden");
    registerForm.classList.remove("hidden");
    registerSection.scrollIntoView({ behavior: "smooth" });
});

cancelRegisterBtn.addEventListener("click", () => {
    registerSection.classList.add("hidden");
});

backToRegisterBtn.addEventListener("click", () => {
    updateRegionBox.classList.add("hidden");
    registerForm.classList.remove("hidden");
});

addRegionButton.addEventListener("click", () => {
    regionsList.appendChild(createRegionRow());
});

registerForm.addEventListener("submit", submitRegistration);
updateRegionForm.addEventListener("submit", submitRegionUpdate);

newRegisterButton.addEventListener("click", () => {
    registerForm.reset();
    const extraRows = [...regionsList.querySelectorAll(".region-item")].slice(1);
    extraRows.forEach((row) => row.remove());
    registerSuccess.classList.add("hidden");
    updateRegionBox.classList.add("hidden");
    registerForm.classList.remove("hidden");
});

document.querySelector(".reg-uf").addEventListener("input", (e) => {
    e.target.value = e.target.value.toUpperCase();
});

updUfInput.addEventListener("input", (e) => {
    e.target.value = e.target.value.toUpperCase();
});
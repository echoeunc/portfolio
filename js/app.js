(function () {
  const BASE_PATH = document.body.dataset.basePath || ".";
  const PAGE = document.body.dataset.page || "home";

  let currentLang = resolveInitialLang();
  let activeKeyword = "all";
  let currentData = null;

  function resolveInitialLang() {
    const params = new URLSearchParams(window.location.search);
    const urlLang = params.get("lang");
    if (urlLang === "en" || urlLang === "ko") {
      localStorage.setItem("portfolio_lang", urlLang);
      return urlLang;
    }
    const saved = localStorage.getItem("portfolio_lang");
    if (saved === "en" || saved === "ko") return saved;

    const browserLang = (navigator.language || "").toLowerCase();
    return browserLang.startsWith("ko") ? "ko" : "en";
  }

  async function loadLanguage(lang) {
    currentLang = lang;
    localStorage.setItem("portfolio_lang", lang);
    document.documentElement.lang = lang;

    // Keep URL ?lang= in sync if already present
    const url = new URL(window.location.href);
    if (url.searchParams.has("lang")) {
      url.searchParams.set("lang", lang);
      window.history.replaceState({}, "", url);
    }

    // Update active state on toggle buttons
    document.querySelectorAll(".lang-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.lang === lang);
    });

    try {
      const res = await fetch(`${BASE_PATH}/data/${lang}.json`);
      if (!res.ok) throw new Error(`Failed to load ${lang}.json`);
      currentData = await res.json();
      renderGlobal(currentData);
      if (PAGE === "home") renderHome(currentData);
      if (PAGE === "resume") renderResume(currentData);
    } catch (err) {
      console.error(err);
    }
  }

  function renderGlobal(data) {
    document.title =
      PAGE === "resume"
        ? `${data.nav.resume} — ${data.profile.name}`
        : `${data.profile.name} — ${data.profile.role}`;

    document.getElementById("nav-brand").textContent = data.profile.name;
    document.getElementById("nav-experience").textContent = data.nav.experience;
    document.getElementById("nav-resume").textContent = data.nav.resume;

    document.getElementById("footer-note").textContent = data.footer.note;
    document.getElementById("footer-linkedin").href = data.profile.linkedin;
    document.getElementById("footer-github").href = data.profile.github;

    const copyBtn = document.getElementById("copy-email-btn");
    copyBtn.textContent = data.profile.email;
    copyBtn.onclick = () => copyEmail(data.profile.email, data.footer.copiedToast);
  }

  function renderHome(data) {
    document.getElementById("hero-eyebrow").textContent = data.hero.eyebrow;
    document.getElementById("hero-title").textContent = data.hero.title;
    document.getElementById("hero-subtitle").textContent = data.hero.subtitle;

    document.getElementById("cta-resume").textContent = data.hero.ctaResume;
    const linkedinCta = document.getElementById("cta-linkedin");
    linkedinCta.textContent = data.hero.ctaLinkedin;
    linkedinCta.href = data.profile.linkedin;

    const tilCta = document.getElementById("cta-til");
    tilCta.textContent = data.hero.ctaTil;
    tilCta.href = data.profile.til;

    document.getElementById("exp-heading").textContent = data.experience.heading;
    document.getElementById("exp-desc").textContent = data.experience.description;

    renderKeywordFilters(data);
    renderProjects(data);
  }

  function renderKeywordFilters(data) {
    const container = document.getElementById("keyword-filters");
    const allPill = { id: "all", label: data.experience.allLabel };
    const items = [allPill, ...data.keywords];

    container.innerHTML = items
      .map(
        (kw) => `
        <button
          type="button"
          role="tab"
          aria-selected="${activeKeyword === kw.id}"
          class="filter-pill ${activeKeyword === kw.id ? "active" : ""}"
          data-keyword="${kw.id}"
        >
          ${kw.label}
        </button>`
      )
      .join("");

    container.querySelectorAll(".filter-pill").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeKeyword = btn.dataset.keyword;
        renderKeywordFilters(currentData);
        renderProjects(currentData);
      });
    });
  }

  function renderProjects(data) {
    const grid = document.getElementById("projects-grid");
    const keywordMap = Object.fromEntries(data.keywords.map((k) => [k.id, k.label]));

    const filtered =
      activeKeyword === "all"
        ? data.projects
        : data.projects.filter((p) => p.keywords.includes(activeKeyword));

    grid.innerHTML = filtered
      .map((project, idx) => {
        const tagsHtml = project.keywords
          .map((k) => `<span class="tag">${keywordMap[k] || k}</span>`)
          .join("");

        const detailsHtml = project.details
          ? `
            <button type="button" class="details-toggle" data-target="detail-${idx}" aria-expanded="false">
              ${data.experience.labels.moreDetails}
            </button>
            <div class="details-content" id="detail-${idx}">
              <p>${project.details}</p>
            </div>`
          : "";

        return `
          <article class="project-card">
            <div class="project-meta-row">
              <h3 class="project-title">${project.title}</h3>
              <span class="project-company">${project.company} · ${project.period}</span>
            </div>
            <div class="project-tags">${tagsHtml}</div>
            <div class="project-body">
              <p><strong class="label">${data.experience.labels.problem}:</strong> ${project.problem}</p>
              <p><strong class="label">${data.experience.labels.action}:</strong> ${project.action}</p>
              <div class="impact-box">
                <strong class="label">${data.experience.labels.impact}:</strong> ${project.impact}
              </div>
            </div>
            ${detailsHtml}
          </article>`;
      })
      .join("");

    grid.querySelectorAll(".details-toggle").forEach((btn) => {
      btn.addEventListener("click", () => {
        const panel = document.getElementById(btn.dataset.target);
        const isOpen = panel.classList.toggle("open");
        btn.setAttribute("aria-expanded", String(isOpen));
        btn.textContent = isOpen
          ? data.experience.labels.hideDetails
          : data.experience.labels.moreDetails;
      });
    });
  }

  function renderResume(data) {
    const r = data.resume;
    document.getElementById("resume-name").textContent = data.profile.name;
    document.getElementById("resume-role").textContent = data.profile.role;
    document.getElementById("resume-meta").textContent =
      `${data.profile.location} · ${data.profile.email}`;

    const pdfBtn = document.getElementById("download-pdf-btn");
    pdfBtn.textContent = r.downloadPdfLabel;
    pdfBtn.href = `${BASE_PATH}/${r.pdfPath}`;

    document.getElementById("print-btn").textContent = r.printLabel;

    const container = document.getElementById("resume-content");
    container.innerHTML = `
      <section class="resume-section">
        <h2 class="resume-section-title">${r.sections.summary}</h2>
        <p>${r.summary}</p>
      </section>

      <section class="resume-section">
        <h2 class="resume-section-title">${r.sections.experience}</h2>
        ${r.experiences
          .map(
            (exp) => `
          <div class="resume-item">
            <div class="resume-item-header">
              <span class="resume-item-title">${exp.role} — ${exp.company}</span>
              <span class="resume-item-date">${exp.period}</span>
            </div>
            <div class="resume-item-sub">${exp.location}</div>
            <ul class="resume-bullets">
              ${exp.bullets.map((b) => `<li>${b}</li>`).join("")}
            </ul>
          </div>`
          )
          .join("")}
      </section>

      <section class="resume-section">
        <h2 class="resume-section-title">${r.sections.projects}</h2>
        ${r.projectsAndActivities
          .map(
            (item) => `
          <div class="resume-item">
            <div class="resume-item-header">
              <span class="resume-item-title">${item.title}</span>
              <span class="resume-item-date">${item.period}</span>
            </div>
            <p class="resume-item-sub">${item.description}</p>
          </div>`
          )
          .join("")}
      </section>

      <section class="resume-section">
        <h2 class="resume-section-title">${r.sections.education}</h2>
        ${r.education
          .map(
            (edu) => `
          <div class="resume-item">
            <div class="resume-item-header">
              <span class="resume-item-title">${edu.school}</span>
              <span class="resume-item-date">${edu.period}</span>
            </div>
            <div class="resume-item-sub">${edu.degree}</div>
          </div>`
          )
          .join("")}
      </section>

      <section class="resume-section">
        <h2 class="resume-section-title">${r.sections.certifications}</h2>
        <ul class="resume-bullets">
          ${r.certifications.map((c) => `<li>${c}</li>`).join("")}
        </ul>
      </section>

      <section class="resume-section">
        <h2 class="resume-section-title">${r.sections.skills}</h2>
        <div class="skills-grid">
          ${r.skills
            .map((s) => `<div><strong>${s.category}:</strong> ${s.items}</div>`)
            .join("")}
        </div>
      </section>
    `;
  }

  function copyEmail(email, message) {
    navigator.clipboard.writeText(email).then(() => {
      const toast = document.getElementById("toast");
      toast.textContent = message;
      toast.classList.add("show");
      setTimeout(() => toast.classList.remove("show"), 2000);
    });
  }

  // Bind language switcher buttons
  document.querySelectorAll(".lang-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (btn.dataset.lang !== currentLang) {
        loadLanguage(btn.dataset.lang);
      }
    });
  });

  loadLanguage(currentLang);
})();
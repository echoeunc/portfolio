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

    const url = new URL(window.location.href);
    if (url.searchParams.has("lang")) {
      url.searchParams.set("lang", lang);
      window.history.replaceState({}, "", url);
    }

    document.querySelectorAll(".lang-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.lang === lang);
    });

    try {
      const res = await fetch(`${BASE_PATH}/data/${lang}.json`);
      if (!res.ok) throw new Error(`Failed to load ${lang}.json`);
      currentData = await res.json();
      renderGlobal(currentData);
      if (PAGE === "home") renderHome(currentData);
      if (PAGE === "til") renderTil(currentData);
    } catch (err) {
      console.error(err);
    }
  }

  function renderGlobal(data) {
    document.title =
      PAGE === "til"
        ? `${data.nav.til} — ${data.profile.name}`
        : `${data.profile.name} — ${data.profile.role}`;

    document.getElementById("nav-brand").textContent = data.profile.name;
    document.getElementById("nav-portfolio").textContent = data.nav.portfolio;
    document.getElementById("nav-til").textContent = data.nav.til;

    const navResume = document.getElementById("nav-resume");
    navResume.textContent = data.nav.resume;
    navResume.href = `${BASE_PATH}/${data.profile.resumePdf}`;

    const navLinkedin = document.getElementById("nav-linkedin");
    navLinkedin.textContent = data.nav.linkedin;
    navLinkedin.href = data.profile.linkedin;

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

    const ctaResume = document.getElementById("cta-resume");
    ctaResume.textContent = data.hero.ctaResume;
    ctaResume.href = `${BASE_PATH}/${data.profile.resumePdf}`;

    const linkedinCta = document.getElementById("cta-linkedin");
    linkedinCta.textContent = data.hero.ctaLinkedin;
    linkedinCta.href = data.profile.linkedin;

    document.getElementById("cta-til").textContent = data.hero.ctaTil;

    document.getElementById("exp-heading").textContent = data.experience.heading;
    document.getElementById("exp-desc").textContent = data.experience.description;

    renderKeywordFilters(data);
    renderProjects(data);
  }

  function renderKeywordFilters(data) {
    const container = document.getElementById("keyword-filters");
    const items = [{ id: "all", label: data.experience.allLabel }, ...data.keywords];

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

  async function renderTil(data) {
    document.getElementById("til-heading").textContent = data.til.heading;
    document.getElementById("til-desc").textContent = data.til.description;

    const feed = document.getElementById("til-feed");
    if (feed.dataset.loaded === "true") return;

    try {
      const res = await fetch("./posts.json");
      const posts = await res.json();

      const renderedPosts = await Promise.all(
        posts.map(async (post) => {
          const mdRes = await fetch(`./posts/${post.file}`);
          const mdText = await mdRes.text();
          const html = window.marked ? window.marked.parse(mdText) : mdText;
          const tagsHtml = (post.tags || [])
            .map((t) => `<span class="tag">${t}</span>`)
            .join("");

          return `
            <article class="til-card">
              <div class="til-meta">
                <time datetime="${post.date}">${post.date}</time>
                <div class="project-tags">${tagsHtml}</div>
              </div>
              <h2 class="til-title">${post.title}</h2>
              <div class="markdown-body">${html}</div>
            </article>`;
        })
      );

      feed.innerHTML = renderedPosts.join("");
      feed.dataset.loaded = "true";
    } catch (err) {
      console.error(err);
      feed.innerHTML = `<p class="section-desc">Unable to load TIL posts.</p>`;
    }
  }

  function copyEmail(email, message) {
    navigator.clipboard.writeText(email).then(() => {
      const toast = document.getElementById("toast");
      toast.textContent = message;
      toast.classList.add("show");
      setTimeout(() => toast.classList.remove("show"), 2000);
    });
  }

  document.querySelectorAll(".lang-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (btn.dataset.lang !== currentLang) {
        loadLanguage(btn.dataset.lang);
      }
    });
  });

  loadLanguage(currentLang);
})();
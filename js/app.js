(() => {
  "use strict";

  // ---------- Storage helpers ----------
  const store = {
    get(key, fallback) {
      try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
    },
    set(key, value) {
      try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* ignore */ }
    }
  };

  const JOB_TYPES = ["Full-time", "Part-time", "Remote", "Internship", "Contract"];
  const COLORS = ["#4f46e5", "#0ea5e9", "#16a34a", "#f59e0b", "#db2777", "#7c3aed", "#0d9488", "#ea580c"];

  // ---------- State ----------
  const state = {
    jobs: [],
    saved: new Set(store.get("jh_saved", [])),
    applied: store.get("jh_applied", {}), // { jobId: {name, email, ...} }
    view: "all",
    filters: { keyword: "", location: "", types: new Set(), category: "", experience: "", minSalary: 0 },
    sort: "newest",
    activeJobId: null
  };

  function loadJobs() {
    const posted = store.get("jh_posted", []).map(j => ({
      ...j,
      postedDaysAgo: Math.floor((Date.now() - j.postedAt) / 86400000)
    }));
    state.jobs = [...posted, ...SEED_JOBS];
  }

  // ---------- DOM ----------
  const $ = sel => document.querySelector(sel);
  const jobList = $("#jobList");

  const escapeHtml = str => String(str).replace(/[&<>"']/g, c => (
    { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]
  ));

  const colorFor = name => COLORS[[...name].reduce((a, c) => a + c.charCodeAt(0), 0) % COLORS.length];

  const postedLabel = d => d <= 0 ? "Today" : d === 1 ? "1 day ago" : `${d} days ago`;

  function showToast(msg) {
    const t = $("#toast");
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(showToast.timer);
    showToast.timer = setTimeout(() => t.classList.remove("show"), 2500);
  }

  // ---------- Filters UI ----------
  function renderFilterOptions() {
    $("#typeFilters").innerHTML = JOB_TYPES.map(t =>
      `<label><input type="checkbox" value="${t}" ${state.filters.types.has(t) ? "checked" : ""}/> ${t}</label>`
    ).join("");

    const categories = [...new Set(state.jobs.map(j => j.category))].sort();
    const sel = $("#categoryFilter");
    const current = sel.value;
    sel.innerHTML = `<option value="">All categories</option>` +
      categories.map(c => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join("");
    sel.value = current;
  }

  // ---------- Filtering & sorting ----------
  function getVisibleJobs() {
    const f = state.filters;
    const kw = f.keyword.toLowerCase();
    const loc = f.location.toLowerCase();

    let jobs = state.jobs.filter(j => {
      if (state.view === "saved" && !state.saved.has(j.id)) return false;
      if (state.view === "applied" && !state.applied[j.id]) return false;
      if (kw && ![j.title, j.company, ...j.skills].some(v => v.toLowerCase().includes(kw))) return false;
      if (loc && !j.location.toLowerCase().includes(loc)) return false;
      if (f.types.size && !f.types.has(j.type)) return false;
      if (f.category && j.category !== f.category) return false;
      if (f.experience && j.experience !== f.experience) return false;
      if (j.salary < f.minSalary) return false;
      return true;
    });

    const sorters = {
      newest: (a, b) => a.postedDaysAgo - b.postedDaysAgo,
      salaryHigh: (a, b) => b.salary - a.salary,
      salaryLow: (a, b) => a.salary - b.salary
    };
    return jobs.sort(sorters[state.sort]);
  }

  // ---------- Rendering ----------
  function jobCard(j) {
    const saved = state.saved.has(j.id);
    return `
      <article class="job-card" data-id="${j.id}">
        <div class="company-logo" style="background:${colorFor(j.company)}">${escapeHtml(j.company[0].toUpperCase())}</div>
        <div class="job-info">
          <h3>${escapeHtml(j.title)}</h3>
          <div class="company">${escapeHtml(j.company)} · ${escapeHtml(j.location)}</div>
          <div class="tags">
            <span class="tag">${escapeHtml(j.type)}</span>
            <span class="tag gray">${escapeHtml(j.experience)}</span>
            ${j.skills.slice(0, 3).map(s => `<span class="tag gray">${escapeHtml(s)}</span>`).join("")}
            ${state.applied[j.id] ? `<span class="tag" style="background:#dcfce7;color:#16a34a">Applied</span>` : ""}
          </div>
        </div>
        <div class="job-side">
          <button class="save-btn ${saved ? "saved" : ""}" data-save="${j.id}" title="${saved ? "Unsave" : "Save"} job">${saved ? "★" : "☆"}</button>
          <span class="salary">₹${j.salary} LPA</span>
          <span class="posted">${postedLabel(j.postedDaysAgo)}</span>
        </div>
      </article>`;
  }

  function render() {
    const jobs = getVisibleJobs();
    const titles = { all: "All Jobs", saved: "Saved Jobs", applied: "Applied Jobs" };
    $("#resultsTitle").textContent = titles[state.view];
    $("#resultsCount").textContent = `${jobs.length} job${jobs.length === 1 ? "" : "s"}`;
    $("#savedCount").textContent = state.saved.size;
    $("#appliedCount").textContent = Object.keys(state.applied).length;

    jobList.innerHTML = jobs.length
      ? jobs.map(jobCard).join("")
      : `<div class="empty"><h3>No jobs found</h3><p>Try adjusting your search or filters.</p></div>`;
  }

  function openDetail(id) {
    const j = state.jobs.find(x => x.id === id);
    if (!j) return;
    state.activeJobId = id;
    const applied = !!state.applied[id];
    const saved = state.saved.has(id);
    $("#detailBody").innerHTML = `
      <div style="display:flex;gap:14px;align-items:center">
        <div class="company-logo" style="background:${colorFor(j.company)}">${escapeHtml(j.company[0].toUpperCase())}</div>
        <div>
          <h2 style="margin:0">${escapeHtml(j.title)}</h2>
          <div class="company">${escapeHtml(j.company)} · ${escapeHtml(j.location)}</div>
        </div>
      </div>
      <div class="tags">
        <span class="tag">${escapeHtml(j.type)}</span>
        <span class="tag gray">${escapeHtml(j.category)}</span>
        <span class="tag gray">${escapeHtml(j.experience)} level</span>
        <span class="tag gray">Posted ${postedLabel(j.postedDaysAgo).toLowerCase()}</span>
      </div>
      <div class="detail-section"><h4>Salary</h4><p class="salary">₹${j.salary} LPA</p></div>
      <div class="detail-section"><h4>Job Description</h4><p>${escapeHtml(j.description)}</p></div>
      <div class="detail-section"><h4>Required Skills</h4>
        <div class="tags">${j.skills.map(s => `<span class="tag">${escapeHtml(s)}</span>`).join("")}</div>
      </div>
      <div class="detail-actions">
        <button class="btn btn-primary" id="detailApply" ${applied ? "disabled" : ""}>${applied ? "✓ Applied" : "Apply Now"}</button>
        <button class="btn btn-outline" id="detailSave">${saved ? "★ Saved" : "☆ Save Job"}</button>
      </div>`;
    openModal("detailModal");
  }

  // ---------- Modals ----------
  function openModal(id) { $("#" + id).classList.add("open"); document.body.style.overflow = "hidden"; }
  function closeModal(id) {
    $("#" + id).classList.remove("open");
    if (!document.querySelector(".modal.open")) document.body.style.overflow = "";
  }

  // ---------- Actions ----------
  function toggleSave(id) {
    if (state.saved.has(id)) { state.saved.delete(id); showToast("Removed from saved jobs"); }
    else { state.saved.add(id); showToast("Job saved"); }
    store.set("jh_saved", [...state.saved]);
    render();
  }

  function startApply(id) {
    const j = state.jobs.find(x => x.id === id);
    state.activeJobId = id;
    $("#applyJobTitle").textContent = `${j.title} at ${j.company}`;
    $("#applyForm").reset();
    $("#applyError").textContent = "";
    closeModal("detailModal");
    openModal("applyModal");
  }

  // ---------- Events ----------
  function bindEvents() {
    $("#searchForm").addEventListener("submit", e => {
      e.preventDefault();
      state.filters.keyword = $("#keyword").value.trim();
      state.filters.location = $("#location").value.trim();
      render();
    });
    // live search
    ["#keyword", "#location"].forEach(sel => $(sel).addEventListener("input", () => {
      state.filters.keyword = $("#keyword").value.trim();
      state.filters.location = $("#location").value.trim();
      render();
    }));

    $("#typeFilters").addEventListener("change", e => {
      const v = e.target.value;
      e.target.checked ? state.filters.types.add(v) : state.filters.types.delete(v);
      render();
    });
    $("#categoryFilter").addEventListener("change", e => { state.filters.category = e.target.value; render(); });
    $("#experienceFilter").addEventListener("change", e => { state.filters.experience = e.target.value; render(); });
    $("#salaryFilter").addEventListener("input", e => {
      state.filters.minSalary = Number(e.target.value);
      $("#salaryValue").textContent = e.target.value;
      render();
    });
    $("#sortBy").addEventListener("change", e => { state.sort = e.target.value; render(); });

    $("#clearFilters").addEventListener("click", () => {
      state.filters = { keyword: "", location: "", types: new Set(), category: "", experience: "", minSalary: 0 };
      $("#keyword").value = ""; $("#location").value = "";
      $("#categoryFilter").value = ""; $("#experienceFilter").value = "";
      $("#salaryFilter").value = 0; $("#salaryValue").textContent = "0";
      renderFilterOptions();
      render();
    });

    document.querySelectorAll(".nav-btn").forEach(btn => btn.addEventListener("click", () => {
      document.querySelectorAll(".nav-btn").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      state.view = btn.dataset.view;
      render();
    }));

    jobList.addEventListener("click", e => {
      const saveBtn = e.target.closest("[data-save]");
      if (saveBtn) { e.stopPropagation(); toggleSave(Number(saveBtn.dataset.save)); return; }
      const card = e.target.closest(".job-card");
      if (card) openDetail(Number(card.dataset.id));
    });

    $("#detailBody").addEventListener("click", e => {
      if (e.target.id === "detailApply") startApply(state.activeJobId);
      if (e.target.id === "detailSave") { toggleSave(state.activeJobId); openDetail(state.activeJobId); }
    });

    // Close modals
    document.querySelectorAll(".modal").forEach(m => {
      m.addEventListener("click", e => {
        if (e.target === m || e.target.hasAttribute("data-close")) closeModal(m.id);
      });
    });
    document.addEventListener("keydown", e => {
      if (e.key === "Escape") document.querySelectorAll(".modal.open").forEach(m => closeModal(m.id));
    });

    // Apply form
    $("#applyForm").addEventListener("submit", e => {
      e.preventDefault();
      const form = e.target;
      if (!form.checkValidity()) {
        const bad = form.querySelector(":invalid");
        $("#applyError").textContent = `Please enter a valid ${bad.closest("label").firstChild.textContent.trim().toLowerCase()}.`;
        bad.focus();
        return;
      }
      const data = Object.fromEntries(new FormData(form));
      state.applied[state.activeJobId] = { ...data, appliedAt: Date.now() };
      store.set("jh_applied", state.applied);
      closeModal("applyModal");
      showToast("Application submitted successfully!");
      render();
    });

    // Post job
    $("#postJobBtn").addEventListener("click", () => {
      $("#postForm").reset();
      $("#postError").textContent = "";
      openModal("postModal");
    });
    $("#postForm").addEventListener("submit", e => {
      e.preventDefault();
      const form = e.target;
      if (!form.checkValidity()) {
        $("#postError").textContent = "Please fill in all required fields.";
        form.querySelector(":invalid").focus();
        return;
      }
      const d = Object.fromEntries(new FormData(form));
      const job = {
        id: Date.now(),
        title: d.title.trim(),
        company: d.company.trim(),
        location: d.location.trim(),
        type: d.type,
        category: d.category.trim(),
        experience: d.experience,
        salary: Number(d.salary),
        skills: d.skills.split(",").map(s => s.trim()).filter(Boolean),
        description: d.description.trim(),
        postedAt: Date.now()
      };
      const posted = store.get("jh_posted", []);
      posted.unshift(job);
      store.set("jh_posted", posted);
      loadJobs();
      renderFilterOptions();
      closeModal("postModal");
      showToast("Job posted successfully!");
      render();
    });
  }

  // ---------- Init ----------
  $("#year").textContent = new Date().getFullYear();
  loadJobs();
  renderFilterOptions();
  bindEvents();
  render();
})();

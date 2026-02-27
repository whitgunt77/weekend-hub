/* Weekend Hub — Vanilla JS + LocalStorage
   Features:
   - Events (create, RSVP, delete)
   - Announcements (post, remove, clear)
   - Resources (add link, remove, clear)
   - Search + filter
   - Theme toggle (remembers preference)
*/

const STORAGE_KEYS = {
    events: "weekendHub:events",
    announcements: "weekendHub:announcements",
    resources: "weekendHub:resources",
    theme: "weekendHub:theme",
};

const $ = (sel) => document.querySelector(sel);

const els = {
    themeBtn: $("#themeBtn"),
    toast: $("#toast"),

    searchInput: $("#searchInput"),
    filterSelect: $("#filterSelect"),
    resetBtn: $("#resetBtn"),

    eventsList: $("#eventsList"),
    eventsEmpty: $("#eventsEmpty"),

    statEvents: $("#statEvents"),
    statRsvps: $("#statRsvps"),
    statAnnouncements: $("#statAnnouncements"),

    eventForm: $("#eventForm"),
    seedBtn: $("#seedBtn"),

    announceForm: $("#announceForm"),
    announceText: $("#announceText"),
    announcementsList: $("#announcementsList"),
    announcementsEmpty: $("#announcementsEmpty"),
    clearAnnouncementsBtn: $("#clearAnnouncementsBtn"),

    resourceForm: $("#resourceForm"),
    resourceLabel: $("#resourceLabel"),
    resourceUrl: $("#resourceUrl"),
    resourcesList: $("#resourcesList"),
    resourcesEmpty: $("#resourcesEmpty"),
    clearResourcesBtn: $("#clearResourcesBtn"),
};

function uid() {
    return Math.random().toString(16).slice(2) + Date.now().toString(16);
}

function loadJSON(key, fallback) {
    try {
        const raw = localStorage.getItem(key);
        if (!raw) return fallback;
        return JSON.parse(raw);
    } catch {
        return fallback;
    }
}

function saveJSON(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
}

function formatDateTime(dateStr, timeStr) {
    // dateStr: YYYY-MM-DD, timeStr: HH:MM
    const d = new Date(`${dateStr}T${timeStr}:00`);
    if (Number.isNaN(d.getTime())) return `${dateStr} ${timeStr}`;
    return d.toLocaleString(undefined, {
        weekday: "short",
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
    });
}

function isUpcoming(dateStr, timeStr) {
    const d = new Date(`${dateStr}T${timeStr}:00`);
    return d.getTime() >= Date.now();
}

function toast(msg) {
    els.toast.textContent = msg;
    els.toast.hidden = false;
    clearTimeout(toast._t);
    toast._t = setTimeout(() => {
        els.toast.hidden = true;
    }, 2200);
}

let state = {
    events: loadJSON(STORAGE_KEYS.events, []),
    announcements: loadJSON(STORAGE_KEYS.announcements, []),
    resources: loadJSON(STORAGE_KEYS.resources, []),
    theme: localStorage.getItem(STORAGE_KEYS.theme) || null,
};

// --- Theme ---
function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem(STORAGE_KEYS.theme, theme);
    state.theme = theme;
}

function initTheme() {
    if (state.theme) {
        applyTheme(state.theme);
        return;
    }

    const prefersLight = window.matchMedia?.("(prefers-color-scheme: light)")?.matches;
    applyTheme(prefersLight ? "light" : "dark");
}

els.themeBtn.addEventListener("click", () => {
    const current = document.documentElement.getAttribute("data-theme") || "dark";
    applyTheme(current === "dark" ? "light" : "dark");
    toast(`Theme: ${document.documentElement.getAttribute("data-theme")}`);
});

// --- Events ---
function setEvents(next) {
    state.events = next;
    saveJSON(STORAGE_KEYS.events, next);
    render();
}

function addEvent(evt) {
    setEvents([evt, ...state.events]);
}

function deleteEvent(id) {
    setEvents(state.events.filter((e) => e.id !== id));
}

function toggleRsvp(id) {
    const next = state.events.map((e) => {
        if (e.id !== id) return e;
        const going = !e.going;
        const rsvps = going ? e.rsvps + 1 : Math.max(0, e.rsvps - 1);
        return { ...e, going, rsvps };
    });
    setEvents(next);
}

function sortEventsForDisplay(events) {
    // upcoming first, then past; within each sort by datetime ascending
    const copy = [...events];
    copy.sort((a, b) => {
        const aTime = new Date(`${a.date}T${a.time}:00`).getTime();
        const bTime = new Date(`${b.date}T${b.time}:00`).getTime();
        const aUp = aTime >= Date.now();
        const bUp = bTime >= Date.now();
        if (aUp !== bUp) return aUp ? -1 : 1;
        return aTime - bTime;
    });
    return copy;
}

function eventCard(e) {
    const when = formatDateTime(e.date, e.time);
    const upcoming = isUpcoming(e.date, e.time);

    const wrapper = document.createElement("article");
    wrapper.className = "event";
    wrapper.setAttribute("data-id", e.id);

    wrapper.innerHTML = `
    <div class="event-top">
      <div>
        <h3 class="event-title">${escapeHTML(e.title)}</h3>
        <p class="event-meta">
          <span>${escapeHTML(when)}</span> •
          <span>${escapeHTML(e.typeLabel)}</span> •
          <span>Host: ${escapeHTML(e.host)}</span>
          ${!upcoming ? ' • <span aria-label="Past event">(Past)</span>' : ""}
        </p>
      </div>
      <span class="badge" title="Event type">${escapeHTML(e.typeLabel)}</span>
    </div>
    ${e.notes ? `<p class="event-notes">${escapeHTML(e.notes)}</p>` : ""}
    <div class="event-actions">
      <button class="btn ${e.going ? "btn-primary" : "btn-ghost"}" type="button" data-action="rsvp">
        ${e.going ? "✅ Going" : "RSVP"}
        <span class="muted">(${e.rsvps})</span>
      </button>
      <button class="btn btn-ghost" type="button" data-action="copy">Copy details</button>
      <button class="btn btn-danger" type="button" data-action="delete">Delete</button>
    </div>
  `;

    wrapper.addEventListener("click", async (ev) => {
        const btn = ev.target.closest("button");
        if (!btn) return;

        const action = btn.dataset.action;
        if (action === "delete") {
            deleteEvent(e.id);
            toast("Event deleted");
        } else if (action === "rsvp") {
            toggleRsvp(e.id);
            toast(e.going ? "RSVP removed" : "RSVP added");
        } else if (action === "copy") {
            const text = `${e.title}\n${when}\nType: ${e.typeLabel}\nHost: ${e.host}\n${e.notes ? `Notes: ${e.notes}` : ""}`.trim();
            try {
                await navigator.clipboard.writeText(text);
                toast("Copied to clipboard");
            } catch {
                toast("Copy failed (browser blocked it)");
            }
        }
    });

    return wrapper;
}

// --- Announcements ---
function setAnnouncements(next) {
    state.announcements = next;
    saveJSON(STORAGE_KEYS.announcements, next);
    render();
}

function addAnnouncement(text) {
    const a = { id: uid(), text, createdAt: Date.now() };
    setAnnouncements([a, ...state.announcements]);
}

function removeAnnouncement(id) {
    setAnnouncements(state.announcements.filter((a) => a.id !== id));
}

function clearAnnouncements() {
    setAnnouncements([]);
}

// --- Resources ---
function setResources(next) {
    state.resources = next;
    saveJSON(STORAGE_KEYS.resources, next);
    render();
}

function addResource(label, url) {
    const r = { id: uid(), label, url, createdAt: Date.now() };
    setResources([r, ...state.resources]);
}

function removeResource(id) {
    setResources(state.resources.filter((r) => r.id !== id));
}

function clearResources() {
    setResources([]);
}

// --- Search / Filter ---
function getVisibleEvents() {
    const q = (els.searchInput.value || "").trim().toLowerCase();
    const filter = els.filterSelect.value;

    const myName = ($("#host")?.value || "").trim().toLowerCase();

    let list = sortEventsForDisplay(state.events);

    if (q) {
        list = list.filter((e) => {
            const hay = `${e.title} ${e.host} ${e.typeLabel} ${e.notes || ""}`.toLowerCase();
            return hay.includes(q);
        });
    }

    if (filter === "upcoming") {
        list = list.filter((e) => isUpcoming(e.date, e.time));
    }

    if (filter === "hosting") {
        if (!myName) return [];
        list = list.filter((e) => e.host.toLowerCase() === myName);
    }

    return list;
}

// --- Render ---
function renderStats() {
    els.statEvents.textContent = String(state.events.length);
    const totalRsvps = state.events.reduce((sum, e) => sum + (e.rsvps || 0), 0);
    els.statRsvps.textContent = String(totalRsvps);
    els.statAnnouncements.textContent = String(state.announcements.length);
}

function renderEvents() {
    const visible = getVisibleEvents();

    els.eventsList.innerHTML = "";
    if (visible.length === 0) {
        els.eventsEmpty.hidden = false;
        return;
    }
    els.eventsEmpty.hidden = true;
    for (const e of visible) els.eventsList.appendChild(eventCard(e));
}

function renderAnnouncements() {
    els.announcementsList.innerHTML = "";

    if (state.announcements.length === 0) {
        els.announcementsEmpty.hidden = false;
        return;
    }
    els.announcementsEmpty.hidden = true;

    for (const a of state.announcements) {
        const chip = document.createElement("div");
        chip.className = "chip";
        chip.innerHTML = `
      <span class="chip-text">${escapeHTML(a.text)}</span>
      <button type="button" aria-label="Remove announcement">×</button>
    `;
        chip.querySelector("button").addEventListener("click", () => {
            removeAnnouncement(a.id);
            toast("Announcement removed");
        });
        els.announcementsList.appendChild(chip);
    }
}

function renderResources() {
    els.resourcesList.innerHTML = "";

    if (state.resources.length === 0) {
        els.resourcesEmpty.hidden = false;
        return;
    }
    els.resourcesEmpty.hidden = true;

    for (const r of state.resources) {
        const li = document.createElement("li");
        li.className = "resource-item";
        li.innerHTML = `
      <a href="${escapeAttr(r.url)}" target="_blank" rel="noreferrer">
        <strong>${escapeHTML(r.label)}</strong>
        <span class="muted"> — ${escapeHTML(trimUrl(r.url))}</span>
      </a>
      <button class="btn btn-ghost" type="button" aria-label="Remove resource">Remove</button>
    `;
        li.querySelector("button").addEventListener("click", () => {
            removeResource(r.id);
            toast("Resource removed");
        });
        els.resourcesList.appendChild(li);
    }
}

function render() {
    renderStats();
    renderEvents();
    renderAnnouncements();
    renderResources();
}

// --- Forms ---
els.eventForm.addEventListener("submit", (e) => {
    e.preventDefault();

    const data = new FormData(els.eventForm);
    const title = String(data.get("title") || "").trim();
    const host = String(data.get("host") || "").trim();
    const date = String(data.get("date") || "").trim();
    const time = String(data.get("time") || "").trim();
    const type = String(data.get("type") || "cowork");
    const notes = String(data.get("notes") || "").trim();

    if (!title || !host || !date || !time) {
        toast("Please fill out title, host, date, and time");
        return;
    }

    const typeLabel = {
        cowork: "Co-working",
        study: "Study session",
        review: "Code review swap",
        workshop: "Mini workshop",
        hangout: "Hangout",
    }[type] || "Event";

    const evt = {
        id: uid(),
        title,
        host,
        date,
        time,
        type,
        typeLabel,
        notes,
        rsvps: 0,
        going: false,
        createdAt: Date.now(),
    };

    addEvent(evt);
    els.eventForm.reset();
    toast("Event created");
});

els.announceForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const text = (els.announceText.value || "").trim();
    if (!text) return;
    addAnnouncement(text);
    els.announceText.value = "";
    toast("Announcement posted");
});

els.clearAnnouncementsBtn.addEventListener("click", () => {
    clearAnnouncements();
    toast("Announcements cleared");
});

els.resourceForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const label = (els.resourceLabel.value || "").trim();
    const url = (els.resourceUrl.value || "").trim();

    if (!label || !url) return;

    try {
        // validates url
        new URL(url);
    } catch {
        toast("Please enter a valid URL");
        return;
    }

    addResource(label, url);
    els.resourceLabel.value = "";
    els.resourceUrl.value = "";
    toast("Resource added");
});

els.clearResourcesBtn.addEventListener("click", () => {
    clearResources();
    toast("Resources cleared");
});

// --- Search / Filter ---
els.searchInput.addEventListener("input", renderEvents);
els.filterSelect.addEventListener("change", renderEvents);

els.resetBtn.addEventListener("click", () => {
    els.searchInput.value = "";
    els.filterSelect.value = "all";
    renderEvents();
    toast("Filters reset");
});

// --- Seed sample content ---
els.seedBtn.addEventListener("click", () => {
    if (state.events.length || state.announcements.length || state.resources.length) {
        toast("Sample not added (your hub already has content)");
        return;
    }

    const now = new Date();
    const plusHours = (h) => new Date(now.getTime() + h * 60 * 60 * 1000);

    const toDate = (d) => d.toISOString().slice(0, 10);
    const toTime = (d) => d.toTimeString().slice(0, 5);

    const e1Time = plusHours(18);
    const e2Time = plusHours(28);

    const sampleEvents = [
        {
            id: uid(),
            title: "CSS Grid Co-working Sprint",
            host: "Whitneyy",
            date: toDate(e1Time),
            time: toTime(e1Time),
            type: "cowork",
            typeLabel: "Co-working",
            notes: "Bring one layout you want to improve. We'll do a quick before/after review at the end.",
            rsvps: 3,
            going: false,
            createdAt: Date.now(),
        },
        {
            id: uid(),
            title: "Portfolio Review Swap (30 mins each)",
            host: "Alex",
            date: toDate(e2Time),
            time: toTime(e2Time),
            type: "review",
            typeLabel: "Code review swap",
            notes: "Pair up, share GitHub pages, leave 2 wins + 1 improvement suggestion.",
            rsvps: 5,
            going: false,
            createdAt: Date.now(),
        },
    ];

    const sampleAnnouncements = [
        { id: uid(), text: "Drop your project link in chat if you want feedback!", createdAt: Date.now() },
        { id: uid(), text: "Remember: small, shippable wins > big unfinished dreams.", createdAt: Date.now() },
    ];

    const sampleResources = [
        { id: uid(), label: "MDN: CSS Grid", url: "https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_grid_layout", createdAt: Date.now() },
        { id: uid(), label: "WebAIM Contrast Checker", url: "https://webaim.org/resources/contrastchecker/", createdAt: Date.now() },
    ];

    setEvents(sampleEvents);
    setAnnouncements(sampleAnnouncements);
    setResources(sampleResources);

    toast("Sample content added");
});

// --- Helpers ---
function trimUrl(url) {
    try {
        const u = new URL(url);
        return u.host + u.pathname.replace(/\/$/, "");
    } catch {
        return url;
    }
}

function escapeHTML(str) {
    return String(str)
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#039;");
}

function escapeAttr(str) {
    // for attributes like href
    return escapeHTML(str).replaceAll("`", "&#096;");
}

// --- Init ---
initTheme();
render();
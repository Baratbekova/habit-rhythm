(() => {
  const STORAGE_KEY = "habit-rhythm-v1";
  const $ = (selector) => document.querySelector(selector);
  const habitList = $("#habitList");
  const modal = $("#modalBackdrop");
  const form = $("#habitForm");
  const toast = $("#toast");
  const dayNames = ["Вс", "Пн", "Вт", "Ср", "Чт", "Пт", "Сб"];
  const today = new Date();
  const todayKey = dateKey(today);

  function dateKey(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  function offsetDate(daysAgo) {
    const date = new Date(today);
    date.setDate(date.getDate() - daysAgo);
    return dateKey(date);
  }

  function demoHabits() {
    return [
      { id: "read", name: "Почитать 10 страниц", emoji: "📚", time: "Вечер", days: [0,1,2,3,4,5,6], logs: { [offsetDate(0)]: true, [offsetDate(1)]: true, [offsetDate(2)]: true, [offsetDate(3)]: false, [offsetDate(4)]: true, [offsetDate(5)]: true, [offsetDate(6)]: false } },
      { id: "water", name: "Выпить стакан воды", emoji: "💧", time: "Утро", days: [0,1,2,3,4,5,6], logs: { [offsetDate(0)]: true, [offsetDate(1)]: true, [offsetDate(2)]: false, [offsetDate(3)]: true, [offsetDate(4)]: true, [offsetDate(5)]: false, [offsetDate(6)]: true } },
      { id: "stretch", name: "Немного потянуться", emoji: "🧘", time: "Утро", days: [1,2,3,4,5,6,0], logs: { [offsetDate(1)]: true, [offsetDate(2)]: true, [offsetDate(3)]: true, [offsetDate(4)]: false, [offsetDate(5)]: true } },
      { id: "walk", name: "Прогуляться на свежем воздухе", emoji: "🚶", time: "День", days: [1,2,3,4,5,6,0], logs: { [offsetDate(1)]: true, [offsetDate(2)]: false, [offsetDate(3)]: true, [offsetDate(4)]: true, [offsetDate(5)]: false } },
      { id: "english", name: "Повторить английские слова", emoji: "🎧", time: "Когда получится", days: [1,2,3,4,5], logs: { [offsetDate(1)]: true, [offsetDate(2)]: true, [offsetDate(3)]: false, [offsetDate(4)]: true } },
    ];
  }

  function loadHabits() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (error) {
      console.warn("Не получилось прочитать сохранённые привычки.", error);
    }
    return demoHabits();
  }

  let habits = loadHabits();
  let activeFilter = "all";
  let toastTimer;

  function saveHabits() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(habits));
    } catch (error) {
      console.warn("Не получилось сохранить привычки.", error);
      showToast("Браузер не смог сохранить изменения");
    }
  }

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
  }

  function weekDates() {
    const monday = new Date(today);
    const daysSinceMonday = (today.getDay() + 6) % 7;
    monday.setDate(today.getDate() - daysSinceMonday);
    return Array.from({ length: 7 }, (_, index) => {
      const date = new Date(monday);
      date.setDate(monday.getDate() + index);
      return date;
    });
  }

  function render() {
    const todaysHabits = habits.filter((habit) => (habit.days || []).includes(today.getDay()));
    const doneCount = todaysHabits.filter((habit) => habit.logs?.[todayKey]).length;
    const visibleHabits = todaysHabits.filter((habit) => {
      if (activeFilter === "todo") return !habit.logs?.[todayKey];
      if (activeFilter === "done") return Boolean(habit.logs?.[todayKey]);
      return true;
    });

    $("#headerDate").textContent = new Intl.DateTimeFormat("ru-RU", { weekday: "long", day: "numeric", month: "long" }).format(today);
    $(".section-eyebrow").textContent = `${new Intl.DateTimeFormat("ru-RU", { weekday: "long" }).format(today).toLocaleUpperCase("ru-RU")} · ТВОЙ ПЛАН`;
    $("#todayLabel").textContent = new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "short" }).format(today);
    $("#totalToday").textContent = String(todaysHabits.length);
    $("#totalSmall").textContent = String(todaysHabits.length);
    $("#doneToday").textContent = String(doneCount);
    $("#allCount").textContent = String(todaysHabits.length);
    $("#doneMessage").textContent = doneCount === todaysHabits.length && doneCount > 0 ? "Ты сегодня молодец ✨" : doneCount > 0 ? "Хорошее начало — так держать" : "Начни с одного шага";
    $("#streakCount").textContent = String(calculateStreak());

    habitList.innerHTML = visibleHabits.map((habit) => renderHabit(habit)).join("");
    $("#emptyState").classList.toggle("hidden", visibleHabits.length > 0);
    habitList.classList.toggle("hidden", visibleHabits.length === 0);
    renderWeek();
  }

  function renderHabit(habit) {
    const completed = Boolean(habit.logs?.[todayKey]);
    const lastSeven = Array.from({ length: 7 }, (_, index) => {
      const key = offsetDate(6 - index);
      const label = dayNames[new Date(`${key}T12:00:00`).getDay()][0];
      return `<span class="day-dot ${habit.logs?.[key] ? "checked" : ""}" title="${escapeHtml(key)}">${label}</span>`;
    }).join("");
    return `<article class="habit-item ${completed ? "is-done" : ""}" data-id="${escapeHtml(habit.id)}">
      <div class="habit-emoji" aria-hidden="true">${escapeHtml(habit.emoji || "⭐")}</div>
      <div class="habit-info"><h3 class="habit-title">${escapeHtml(habit.name)}</h3><div class="habit-meta"><span>${escapeHtml(habit.time || "Когда получится")}</span><i></i><span>${completed ? "Уже сделано" : "Твой маленький шаг"}</span></div></div>
      <div class="habit-days" aria-label="Отметки за последние семь дней">${lastSeven}</div>
      <button class="done-button ${completed ? "completed" : ""}" data-action="toggle" aria-label="${completed ? "Снять отметку" : "Отметить выполненной"}" aria-pressed="${completed}">${completed ? "✓" : "✓"}</button>
      <button class="delete-habit" data-action="delete">Удалить привычку</button>
    </article>`;
  }

  function renderWeek() {
    const dates = weekDates();
    let total = 0;
    const chart = dates.map((date) => {
      const key = dateKey(date);
      const count = habits.filter((habit) => (habit.days || []).includes(date.getDay()) && habit.logs?.[key]).length;
      total += count;
      const max = Math.max(1, habits.filter((habit) => (habit.days || []).includes(date.getDay())).length);
      const height = count ? Math.max(12, Math.round((count / max) * 100)) : 3;
      return `<div class="chart-day ${key === todayKey ? "today" : ""}" title="${escapeHtml(key)}: ${count} отметок"><div class="chart-track"><div class="chart-fill" style="height:${height}%"></div></div><span class="chart-label">${dayNames[date.getDay()]}</span></div>`;
    }).join("");
    $("#weekChart").innerHTML = chart;
    $("#weekTotal").textContent = String(total);
  }

  function calculateStreak() {
    const completedDates = new Set();
    habits.forEach((habit) => Object.entries(habit.logs || {}).forEach(([key, done]) => { if (done) completedDates.add(key); }));
    const startAt = completedDates.has(todayKey) ? 0 : 1;
    let streak = 0;
    for (let offset = startAt; offset < 366; offset += 1) {
      if (completedDates.has(offsetDate(offset))) streak += 1;
      else break;
    }
    return streak;
  }

  function showToast(message) {
    toast.textContent = message;
    toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("show"), 2300);
  }

  function openModal() {
    modal.classList.remove("hidden");
    document.body.style.overflow = "hidden";
    setTimeout(() => $("#habitName").focus(), 20);
  }

  function closeModal() {
    modal.classList.add("hidden");
    document.body.style.overflow = "";
    form.reset();
  }

  $("#openModal").addEventListener("click", openModal);
  $("#emptyAdd").addEventListener("click", openModal);
  $("#closeModal").addEventListener("click", closeModal);
  modal.addEventListener("click", (event) => { if (event.target === modal) closeModal(); });
  document.addEventListener("keydown", (event) => { if (event.key === "Escape" && !modal.classList.contains("hidden")) closeModal(); });

  document.querySelectorAll(".filter-tab").forEach((button) => button.addEventListener("click", () => {
    activeFilter = button.dataset.filter;
    document.querySelectorAll(".filter-tab").forEach((tab) => tab.classList.toggle("selected", tab === button));
    render();
  }));

  habitList.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-action]");
    const card = event.target.closest(".habit-item");
    if (!button || !card) return;
    const habit = habits.find((item) => item.id === card.dataset.id);
    if (!habit) return;
    if (button.dataset.action === "toggle") {
      habit.logs ||= {};
      habit.logs[todayKey] = !habit.logs[todayKey];
      saveHabits();
      render();
      showToast(habit.logs[todayKey] ? "Отлично! Ещё один шаг сделан ✨" : "Отметку можно вернуть в любой момент");
    }
    if (button.dataset.action === "delete") {
      habits = habits.filter((item) => item.id !== habit.id);
      saveHabits();
      render();
      showToast("Привычка удалена");
    }
  });

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const data = new FormData(form);
    const name = String(data.get("name") || "").trim();
    const days = data.getAll("days").map(Number);
    if (!name || days.length === 0) {
      showToast("Выбери хотя бы один день недели");
      return;
    }
    habits.unshift({
      id: `habit-${Date.now()}-${Math.random().toString(16).slice(2, 7)}`,
      name,
      emoji: String(data.get("emoji") || "⭐"),
      time: String(data.get("time") || "Когда получится"),
      days,
      logs: {},
    });
    saveHabits();
    activeFilter = "all";
    document.querySelectorAll(".filter-tab").forEach((tab) => tab.classList.toggle("selected", tab.dataset.filter === "all"));
    closeModal();
    render();
    showToast("Привычка добавлена — начинаем в своём ритме 🌱");
  });

  render();
})();

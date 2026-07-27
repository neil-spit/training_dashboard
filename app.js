// LA Marathon 2027 Dashboard logic
// Loads plan.json and activities.json from /data, computes weekly actuals,
// and renders charts + tables. Pure vanilla JS, no build step needed.

const RACE_DATE = new Date("2027-03-07T00:00:00Z");

async function loadJSON(path) {
  const res = await fetch(path + "?t=" + Date.now()); // cache-bust
  if (!res.ok) throw new Error("Failed to load " + path);
  return res.json();
}

function daysUntil(date) {
  const now = new Date();
  const diff = date.getTime() - now.getTime();
  return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
}

function getWeekForDate(plan, isoDateStr) {
  const d = new Date(isoDateStr);
  return plan.weeks.find(w => {
    const ws = new Date(w.start_date);
    const we = new Date(w.end_date);
    we.setHours(23, 59, 59);
    return d >= ws && d <= we;
  });
}

function aggregateActualsByWeek(plan, activities) {
  const runsOnly = activities.filter(a => a.type === "Run");
  const weekTotals = {};
  runsOnly.forEach(a => {
    const wk = getWeekForDate(plan, a.start_date);
    if (!wk) return;
    if (!weekTotals[wk.week]) weekTotals[wk.week] = { totalKm: 0, longestKm: 0 };
    weekTotals[wk.week].totalKm += a.distance_km;
    weekTotals[wk.week].longestKm = Math.max(weekTotals[wk.week].longestKm, a.distance_km);
  });
  return weekTotals;
}

function currentWeekInfo(plan) {
  const today = new Date().toISOString().split("T")[0];
  return getWeekForDate(plan, today);
}

function renderSummaryCards(plan, activities, weekTotals) {
  const container = document.getElementById("summaryCards");
  const days = daysUntil(RACE_DATE);
  const weeks = (days / 7).toFixed(1);
  const cw = currentWeekInfo(plan);
  const totalKmSoFar = Object.values(weekTotals).reduce((s, w) => s + w.totalKm, 0);
  const runsCount = activities.filter(a => a.type === "Run").length;

  const cards = [
    { value: days, label: "Days to Race Day" },
    { value: weeks, label: "Weeks to Race Day" },
    { value: cw ? cw.phase : "-", label: "Current Phase" },
    { value: totalKmSoFar.toFixed(0) + " km", label: "Total Logged (Runs)" },
    { value: runsCount, label: "Runs Logged" },
  ];

  container.innerHTML = cards.map(c =>
    `<div class="card"><div class="value">${c.value}</div><div class="label">${c.label}</div></div>`
  ).join("");
}

function renderCountdown() {
  const days = daysUntil(RACE_DATE);
  document.getElementById("countdown").textContent = `${days} days until race day - March 7, 2027`;
}

function renderWeeklyChart(plan, weekTotals) {
  const labels = plan.weeks.map(w => `W${w.week}`);
  const planned = plan.weeks.map(w => w.target_weekly_km || 0);
  const actual = plan.weeks.map(w => weekTotals[w.week] ? Math.round(weekTotals[w.week].totalKm) : null);

  new Chart(document.getElementById("weeklyChart"), {
    type: "bar",
    data: {
      labels,
      datasets: [
        { label: "Planned (km)", data: planned, backgroundColor: "rgba(77,171,247,0.5)" },
        { label: "Actual (km)", data: actual, backgroundColor: "rgba(255,107,53,0.8)" },
      ],
    },
    options: {
      responsive: true,
      scales: {
        x: { ticks: { color: "#9a9ea8" }, grid: { color: "#2a2d3a" } },
        y: { ticks: { color: "#9a9ea8" }, grid: { color: "#2a2d3a" } },
      },
      plugins: { legend: { labels: { color: "#e8e9ed" } } },
    },
  });
}

function renderLongRunChart(plan, weekTotals) {
  const labels = plan.weeks.map(w => `W${w.week}`);
  const plannedLR = plan.weeks.map(w => w.target_long_run_km);
  const actualLR = plan.weeks.map(w => weekTotals[w.week] ? Math.round(weekTotals[w.week].longestKm) : null);

  new Chart(document.getElementById("longRunChart"), {
    type: "line",
    data: {
      labels,
      datasets: [
        { label: "Planned Long Run (km)", data: plannedLR, borderColor: "#4dabf7", tension: 0.25, fill: false },
        { label: "Actual Longest Run (km)", data: actualLR, borderColor: "#ff6b35", tension: 0.25, fill: false },
      ],
    },
    options: {
      responsive: true,
      scales: {
        x: { ticks: { color: "#9a9ea8" }, grid: { color: "#2a2d3a" } },
        y: { ticks: { color: "#9a9ea8" }, grid: { color: "#2a2d3a" } },
      },
      plugins: { legend: { labels: { color: "#e8e9ed" } } },
    },
  });
}

function renderThisWeek(plan) {
  const cw = currentWeekInfo(plan);
  const box = document.getElementById("thisWeekBox");
  if (!cw) {
    box.innerHTML = "No plan data for current date (you may be before week 1 or after race day).";
    return;
  }
  box.innerHTML = `
    <p><strong>Week ${cw.week} (${cw.phase})</strong> &mdash; ${cw.start_date} to ${cw.end_date}</p>
    <p><strong>Target long run:</strong> ${cw.target_long_run_km} km</p>
    <p><strong>Target weekly volume:</strong> ${cw.target_weekly_km ? cw.target_weekly_km + " km" : "Race week"}</p>
    <p><strong>Notes:</strong> ${cw.notes}</p>
  `;
}

function renderActivityTable(activities) {
  const tbody = document.querySelector("#activityTable tbody");
  const recent = activities.slice(0, 15);
  tbody.innerHTML = recent.map(a => `
    <tr>
      <td>${a.start_date ? a.start_date.split("T")[0] : "-"}</td>
      <td>${a.name || "-"}</td>
      <td>${a.type || "-"}</td>
      <td>${a.distance_km ?? "-"}</td>
      <td>${a.avg_pace_min_per_km ?? "-"}</td>
      <td>${a.avg_hr ?? "-"}</td>
    </tr>
  `).join("");
}

async function init() {
  renderCountdown();
  try {
    const [plan, activityData] = await Promise.all([
      loadJSON("data/plan.json"),
      loadJSON("data/activities.json"),
    ]);
    const activities = activityData.activities || [];
    const weekTotals = aggregateActualsByWeek(plan, activities);

    renderSummaryCards(plan, activities, weekTotals);
    renderWeeklyChart(plan, weekTotals);
    renderLongRunChart(plan, weekTotals);
    renderThisWeek(plan);
    renderActivityTable(activities);

    document.getElementById("lastUpdated").textContent =
      "Strava data last synced: " + (activityData.last_updated || "unknown");
  } catch (err) {
    document.getElementById("thisWeekBox").innerHTML =
      "Could not load data. Make sure data/activities.json and data/plan.json exist. Error: " + err.message;
    console.error(err);
  }
}

init();

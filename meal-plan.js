"use strict";

const DAYS = ["월", "화", "수", "목", "금", "토", "일"];
const MEALS = ["점심", "저녁"];
const GROUPS = ["고기", "생선", "달걀", "콩류"];
const DAY_MS = 86_400_000;
const HOUR_MS = 3_600_000;
const SEOUL_OFFSET = 9 * HOUR_MS;
const CATALOG = [
  ["닭고기 채소볶음", "고기", true],
  ["소불고기 덮밥", "고기", true],
  ["돼지고기 김치찜", "고기", true],
  ["닭다리 간장구이", "고기", false],
  ["소고기 가지덮밥", "고기", true],
  ["돼지고기 버섯볶음", "고기", true],
  ["닭고기 양배추 덮밥", "고기", true],
  ["고등어구이", "생선", false],
  ["삼치 채소조림", "생선", true],
  ["연어구이", "생선", false],
  ["갈치 무조림", "생선", true],
  ["대구 토마토찜", "생선", true],
  ["가자미 감자조림", "생선", true],
  ["연어 채소덮밥", "생선", true],
  ["채소 달걀 비빔밥", "달걀", true],
  ["토마토 달걀볶음", "달걀", true],
  ["버섯 오믈렛", "달걀", false],
  ["달걀 채소볶음밥", "달걀", true],
  ["시금치 달걀 프리타타", "달걀", true],
  ["달걀 양배추 덮밥", "달걀", true],
  ["달걀 감자구이", "달걀", false],
  ["두부 채소덮밥", "콩류", true],
  ["병아리콩 토마토 카레", "콩류", true],
  ["두부 버섯조림", "콩류", false],
  ["렌틸콩 채소스튜", "콩류", true],
  ["두부 부추전", "콩류", true],
  ["검은콩 채소 버거", "콩류", true],
  ["두부 가지볶음", "콩류", true]
].map(([name, group, vegetables]) => ({ name, group, vegetables }));

const rows = document.querySelector("#week-rows");
const hero = document.querySelector(".hero");
const announcement = document.querySelector("#announcement");
const storageStatus = document.querySelector("#storage-status");
const retryStorage = storageStatus.querySelector("button");
const storage = window.createMealPlanStorage();
const catalogByName = new Map(CATALOG.map(meal => [meal.name, meal]));
const slots = [];
let weekKey;
let plan;
let history;
let todayIndex;
let displayedDay;
let revision = null;
let storageBusy = false;

function updateStorageStatus(message, retry = false) {
  storageStatus.hidden = !message;
  storageStatus.querySelector("[role=status]").textContent = message;
  retryStorage.hidden = !retry;
  for (const slot of slots) {
    slot.replace.disabled = Boolean(storage && (storageBusy || revision === null));
    slot.undo.disabled = slot.replace.disabled;
  }
}

async function loadSavedWeek(successMessage = "") {
  const week = weekKey;
  storageBusy = true;
  revision = null;
  updateStorageStatus("식단표를 불러오는 중이에요.");
  try {
    const saved = await storage.load(new Date(week).toISOString().slice(0, 10), plan.map(meal => meal.name));
    if (week !== weekKey) return;
    const meals = saved.meals.map(name => catalogByName.get(name));
    if (meals.length !== 14 || meals.some(meal => !meal) || new Set(meals).size !== 14) {
      throw new Error("Invalid stored meal plan");
    }
    plan = meals;
    history = Array(plan.length).fill(null);
    revision = saved.revision;
    renderToday();
    renderWeek();
    storageBusy = false;
    updateStorageStatus(successMessage);
  } catch (error) {
    if (week !== weekKey) return;
    console.error("Could not load the weekly meal plan", error);
    storageBusy = false;
    updateStorageStatus("저장된 식단표를 불러오지 못했어요.", true);
  }
}

function getDateContext(now = Date.now()) {
  const seoul = new Date(now + SEOUL_OFFSET);
  const day = Date.UTC(seoul.getUTCFullYear(), seoul.getUTCMonth(), seoul.getUTCDate());
  const index = (seoul.getUTCDay() + 6) % 7;
  return { day, monday: day - index * DAY_MS, index };
}

function weeklyOrder(monday) {
  let seed = (monday / DAY_MS) >>> 0;
  const order = [...CATALOG];

  for (let index = order.length - 1; index > 0; index--) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const swap = seed % (index + 1);
    [order[index], order[swap]] = [order[swap], order[index]];
  }
  return order;
}

function createPlan(monday) {
  const order = weeklyOrder(monday);
  const offset = (monday / DAY_MS % GROUPS.length + GROUPS.length) % GROUPS.length;
  const pairings = [[0, 1], [2, 3], [1, 2], [3, 0], [0, 2], [3, 1], [2, 0]];
  const used = new Set();

  return pairings.flatMap(([lunch, dinner]) => [lunch, dinner].map((groupIndex, mealIndex) => {
    const group = GROUPS[(groupIndex + offset) % GROUPS.length];
    const available = order.filter(meal => meal.group === group && !used.has(meal));
    const meal = mealIndex === 0 ? available.find(item => item.vegetables) ?? available[0] : available[0];
    used.add(meal);
    return meal;
  }));
}

function formatDate(timestamp, long = false) {
  const date = new Date(timestamp);
  const month = date.getUTCMonth() + 1;
  const day = date.getUTCDate();
  return long ? `${month}월 ${day}일` : `${month}.${day}`;
}

function tags(meal) {
  return meal.vegetables ? `${meal.group} · 채소 포함` : meal.group;
}

function renderToday() {
  document.querySelector("#today-date").textContent = `${formatDate(displayedDay, true)} ${DAYS[todayIndex]}요일`;
  for (const [index, key] of ["lunch", "dinner"].entries()) {
    const meal = plan[todayIndex * 2 + index];
    document.querySelector(`#today-${key}`).textContent = meal.name;
    document.querySelector(`#today-${key}-tags`).textContent = tags(meal);
  }
}

function renderSlot(index, message = "") {
  const slot = slots[index];
  const meal = plan[index];
  slot.name.textContent = meal.name;
  slot.tags.textContent = tags(meal);
  const past = Math.floor(index / 2) < todayIndex;
  slot.replace.hidden = past;
  slot.undo.hidden = past || !history[index];
  slot.replace.disabled = Boolean(storage && (storageBusy || revision === null));
  slot.undo.disabled = slot.replace.disabled;
  slot.notice.textContent = message;
  slot.notice.hidden = !message;
}

function renderWeek() {
  rows.replaceChildren();
  slots.length = 0;
  const end = weekKey + 6 * DAY_MS;
  const startYear = new Date(weekKey).getUTCFullYear();
  const endYear = new Date(end).getUTCFullYear();
  const endPrefix = endYear === startYear ? "" : `${endYear}년 `;
  document.querySelector("#week-date").textContent =
    `${startYear}년 ${formatDate(weekKey, true)} – ${endPrefix}${formatDate(end, true)}`;

  DAYS.forEach((day, dayIndex) => {
    const isToday = dayIndex === todayIndex;
    const date = weekKey + dayIndex * DAY_MS;
    const row = document.createElement("div");
    row.className = isToday ? "row today-row" : "row";
    row.setAttribute("role", "row");
    row.innerHTML = `
      <div class="day" role="rowheader"${isToday ? ' aria-current="date"' : ""}>
        <strong>${day}<span class="sr-only">요일</span></strong>
        <time datetime="${new Date(date).toISOString().slice(0, 10)}">${formatDate(date)}</time>
        ${isToday ? '<span class="today-label">오늘</span>' : dayIndex < todayIndex ? '<span class="past-label">지난 식단</span>' : ""}
      </div>`;

    MEALS.forEach((meal, mealIndex) => {
      const index = dayIndex * 2 + mealIndex;
      const cell = document.createElement("div");
      cell.setAttribute("role", "cell");
      cell.innerHTML = `
        <strong class="meal-name"></strong>
        <p class="tags"></p>
        <div class="actions">
          <button class="action" type="button" data-action="replace" data-index="${index}" aria-label="${day}요일 ${meal} 메뉴 바꾸기">바꾸기</button>
          <button class="action" type="button" data-action="undo" data-index="${index}" aria-label="${day}요일 ${meal} 메뉴 되돌리기" hidden>되돌리기</button>
        </div>
        <p class="notice" hidden></p>`;
      slots.push({
        name: cell.querySelector(".meal-name"),
        tags: cell.querySelector(".tags"),
        replace: cell.querySelector('[data-action="replace"]'),
        undo: cell.querySelector('[data-action="undo"]'),
        notice: cell.querySelector(".notice")
      });
      renderSlot(index);
      row.append(cell);
    });
    rows.append(row);
  });
}

function selectReplacement(index) {
  const previous = plan[index];
  const otherMeal = plan[index ^ 1];
  const reserved = new Set(history.filter((_, slot) => slot !== index));
  const counts = new Map(GROUPS.map(group => [group, 0]));
  plan.forEach((meal, slot) => {
    if (slot !== index) counts.set(meal.group, counts.get(meal.group) + 1);
  });

  function score(meal) {
    return (meal.group !== otherMeal.group ? 20 : 0)
      + (meal.vegetables || !previous.vegetables ? 5 : 0)
      + (meal.group === previous.group ? 3 : 0)
      - counts.get(meal.group);
  }

  return weeklyOrder(weekKey)
    .filter(meal => !plan.includes(meal) && !reserved.has(meal) && meal !== history[index])
    .sort((first, second) => score(second) - score(first))[0];
}

function refreshDate() {
  const { day, monday, index } = getDateContext();
  if (displayedDay === day) return;

  displayedDay = day;
  todayIndex = index;
  const newWeek = weekKey !== monday;
  if (newWeek) {
    weekKey = monday;
    plan = createPlan(monday);
    history = Array(plan.length).fill(null);
  }
  renderToday();
  renderWeek();
  if (storage && newWeek) void loadSavedWeek();
}

retryStorage.addEventListener("click", () => void loadSavedWeek());

rows.addEventListener("click", async event => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;

  const activeWeek = weekKey;
  refreshDate();
  if (activeWeek !== weekKey || (storage && (storageBusy || revision === null))) return;
  const index = Number(button.dataset.index);
  if (Math.floor(index / 2) < todayIndex) return;
  const undo = button.dataset.action === "undo";
  const next = undo ? history[index] : selectReplacement(index);
  if (!next) {
    if (!undo) {
      const message = "바꿀 수 있는 메뉴가 없어요.";
      renderSlot(index, message);
      announcement.textContent = message;
    }
    return;
  }

  if (storage) {
    const week = weekKey;
    const meals = plan.map((meal, slot) => slot === index ? next.name : meal.name);
    storageBusy = true;
    updateStorageStatus("식단표를 저장하는 중이에요.");
    try {
      const savedRevision = await storage.save(new Date(week).toISOString().slice(0, 10), revision, meals);
      if (week !== weekKey) return;
      if (savedRevision === null) {
        await loadSavedWeek("다른 탭에서 변경한 최신 식단표를 불러왔어요. 메뉴를 다시 선택해 주세요.");
        return;
      }
      revision = savedRevision;
      storageBusy = false;
      updateStorageStatus("식단표를 저장했어요.");
    } catch {
      if (week !== weekKey) return;
      await loadSavedWeek("저장된 최신 식단표를 불러왔어요. 필요한 경우 메뉴를 다시 선택해 주세요.");
      return;
    }
  }

  history[index] = undo || Math.floor(index / 2) < todayIndex ? null : plan[index];
  plan[index] = next;
  renderSlot(index);
  if ((undo || storage) && !slots[index].replace.hidden) slots[index].replace.focus();
  if (Math.floor(index / 2) === todayIndex) renderToday();

  const day = DAYS[Math.floor(index / 2)];
  const meal = MEALS[index % 2];
  announcement.textContent = `${day}요일 ${meal} 메뉴를 ${next.name}(으)로 ${undo ? "되돌렸어요" : "바꿨어요"}.`;
});

refreshDate();
window.addEventListener("pageshow", refreshDate);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) refreshDate();
});
window.setInterval(refreshDate, 30_000);

let animationFrame = 0;
function paintScroll() {
  animationFrame = 0;
  const distance = Math.max(0, Math.min(hero.offsetHeight, window.scrollY));
  hero.style.setProperty("--scroll", distance * 0.16);
}

window.addEventListener("scroll", () => {
  if (!animationFrame) animationFrame = window.requestAnimationFrame(paintScroll);
}, { passive: true });
paintScroll();

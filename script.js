const STORAGE_KEY = "traillog:v1";

const state = {
  trips: [],
  selectedTripId: null,
};

const els = {
  tripList: document.getElementById("trip-list"),
  tripEmptyState: document.getElementById("trip-empty-state"),
  tripContent: document.getElementById("trip-content"),
  tripTitle: document.getElementById("trip-title"),
  tripMeta: document.getElementById("trip-meta"),
  tripSummary: document.getElementById("trip-summary"),
  itineraryList: document.getElementById("itinerary-list"),
  tripDialog: document.getElementById("trip-dialog"),
  tripForm: document.getElementById("trip-form"),
  newTripBtn: document.getElementById("new-trip-btn"),
  deleteTripBtn: document.getElementById("delete-trip-btn"),
  itemForm: document.getElementById("item-form"),
  dayTemplate: document.getElementById("itinerary-day-template"),
  itemTemplate: document.getElementById("itinerary-item-template"),
};

function uid() {
  return Math.random().toString(36).slice(2, 11);
}

function save() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function load() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return;

  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed.trips)) {
      state.trips = parsed.trips;
    }
    state.selectedTripId = parsed.selectedTripId || state.trips[0]?.id || null;
  } catch {
    localStorage.removeItem(STORAGE_KEY);
  }
}

function formatDate(date) {
  return new Date(`${date}T00:00:00`).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function selectedTrip() {
  return state.trips.find((trip) => trip.id === state.selectedTripId) || null;
}

function renderTripList() {
  els.tripList.innerHTML = "";

  [...state.trips]
    .sort((a, b) => a.start.localeCompare(b.start))
    .forEach((trip) => {
      const item = document.createElement("li");
      const button = document.createElement("button");
      button.className = trip.id === state.selectedTripId ? "active" : "";
      button.innerHTML = `<strong>${trip.name}</strong><br><small>${trip.destination}</small>`;
      button.addEventListener("click", () => {
        state.selectedTripId = trip.id;
        save();
        render();
      });
      item.append(button);
      els.tripList.append(item);
    });
}

function renderSummary(trip) {
  const totalCost = trip.items.reduce((sum, item) => sum + (Number(item.cost) || 0), 0);
  const days = new Set(trip.items.map((item) => item.date)).size;
  els.tripSummary.innerHTML = `
    <span><strong>${trip.items.length}</strong> planned stops</span>
    <span><strong>${days}</strong> active days</span>
    <span><strong>$${totalCost.toFixed(2)}</strong> estimated cost</span>
  `;
}

function itineraryByDate(trip) {
  const grouped = new Map();
  const sortedItems = [...trip.items].sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`));

  sortedItems.forEach((item) => {
    if (!grouped.has(item.date)) grouped.set(item.date, []);
    grouped.get(item.date).push(item);
  });

  return grouped;
}

function renderItinerary(trip) {
  els.itineraryList.innerHTML = "";
  const grouped = itineraryByDate(trip);

  if (grouped.size === 0) {
    els.itineraryList.innerHTML = '<p class="empty-state">No items yet. Add your first stop above.</p>';
    return;
  }

  grouped.forEach((items, date) => {
    const dayNode = els.dayTemplate.content.cloneNode(true);
    const section = dayNode.querySelector(".day-group");
    section.querySelector("h4").textContent = formatDate(date);
    const list = section.querySelector(".day-items");

    items.forEach((item) => {
      const itemNode = els.itemTemplate.content.cloneNode(true);
      itemNode.querySelector(".item-place").textContent = item.place;
      itemNode.querySelector(".item-meta").textContent = `${item.time || "Anytime"} • ${item.category} • ${item.cost ? `$${Number(item.cost).toFixed(2)}` : "No cost"}`;
      itemNode.querySelector(".item-notes").textContent = item.notes || "No notes";
      const mapLink = itemNode.querySelector(".map-link");
      mapLink.href = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(item.place)}`;

      itemNode.querySelector(".remove-item").addEventListener("click", () => {
        trip.items = trip.items.filter((entry) => entry.id !== item.id);
        save();
        render();
      });

      list.append(itemNode);
    });

    els.itineraryList.append(dayNode);
  });
}

function renderTripDetail() {
  const trip = selectedTrip();
  const hasTrip = Boolean(trip);
  els.tripEmptyState.hidden = hasTrip;
  els.tripContent.hidden = !hasTrip;

  if (!hasTrip) return;

  els.tripTitle.textContent = trip.name;
  els.tripMeta.textContent = `${trip.destination} • ${formatDate(trip.start)} → ${formatDate(trip.end)}`;

  renderSummary(trip);
  renderItinerary(trip);
}

function render() {
  renderTripList();
  renderTripDetail();
}

els.newTripBtn.addEventListener("click", () => {
  els.tripForm.reset();
  els.tripDialog.showModal();
});

els.tripForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const name = document.getElementById("trip-name").value.trim();
  const destination = document.getElementById("trip-destination").value.trim();
  const start = document.getElementById("trip-start").value;
  const end = document.getElementById("trip-end").value;

  if (!name || !destination || !start || !end || end < start) {
    alert("Please provide valid trip details. End date must be on/after start date.");
    return;
  }

  const trip = { id: uid(), name, destination, start, end, items: [] };
  state.trips.push(trip);
  state.selectedTripId = trip.id;
  save();
  render();
  els.tripDialog.close();
});

els.deleteTripBtn.addEventListener("click", () => {
  const trip = selectedTrip();
  if (!trip) return;

  const confirmed = confirm(`Delete "${trip.name}"? This cannot be undone.`);
  if (!confirmed) return;

  state.trips = state.trips.filter((entry) => entry.id !== trip.id);
  state.selectedTripId = state.trips[0]?.id || null;
  save();
  render();
});

els.itemForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const trip = selectedTrip();
  if (!trip) return;

  const date = document.getElementById("item-date").value;
  const time = document.getElementById("item-time").value;
  const place = document.getElementById("item-place").value.trim();
  const category = document.getElementById("item-category").value;
  const cost = document.getElementById("item-cost").value;
  const notes = document.getElementById("item-notes").value.trim();

  if (!date || !place) {
    alert("Date and place are required.");
    return;
  }

  trip.items.push({ id: uid(), date, time, place, category, cost, notes });
  save();
  render();
  els.itemForm.reset();
});

load();
render();

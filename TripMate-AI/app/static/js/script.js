(function () {
  const tripForm = document.getElementById("trip-form");
  const statusEl = document.getElementById("form-status");
  const submitBtn = document.getElementById("submit-btn");

  if (tripForm) {
    const depInput = document.getElementById("departure_date");
    const retInput = document.getElementById("return_date");
    const durInput = document.getElementById("duration_days");

    const syncDuration = () => {
      if (depInput.value && retInput.value) {
        const diff = Math.floor((new Date(retInput.value) - new Date(depInput.value)) / 86400000) + 1;
        if (diff >= 1 && diff <= 30) durInput.value = diff;
      }
    };
    depInput.addEventListener("change", syncDuration);
    retInput.addEventListener("change", syncDuration);

    tripForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      submitBtn.disabled = true;
      statusEl.textContent = "Coordinating Flight, Hotel, Itinerary, and Final Response agents...";

      const formData = new FormData(tripForm);
      const payload = {
        origin: String(formData.get("origin") || "").trim(),
        destination: String(formData.get("destination") || "").trim(),
        departure_date: String(formData.get("departure_date") || ""),
        return_date: String(formData.get("return_date") || ""),
        travellers: Number(formData.get("travellers") || 1),
        duration_days: formData.get("duration_days") ? Number(formData.get("duration_days")) : null,
        budget: Number(formData.get("budget") || 0),
        preferences: String(formData.get("preferences") || "").trim(),
        special_requirements: String(formData.get("special_requirements") || "").trim(),
        natural_language_request: String(formData.get("natural_language_request") || "").trim(),
      };

      try {
        const response = await fetch("/plan-trip", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.error || data.detail || "Unable to generate travel plan.");
        }
        sessionStorage.setItem("tripmate_last_plan", JSON.stringify(data));
        window.location.href = `/results?thread_id=${encodeURIComponent(data.thread_id)}`;
      } catch (err) {
        statusEl.textContent = `Error: ${err.message}`;
      } finally {
        submitBtn.disabled = false;
      }
    });
  }

  const resultsRoot = document.getElementById("results-root");
  if (resultsRoot) {
    const params = new URLSearchParams(window.location.search);
    const threadId = params.get("thread_id");

    const escapeHtml = (value) =>
      String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");

    const renderPlan = (plan) => {
      const ov = plan.overview || {};
      const b = plan.budget_breakdown || {};
      const flightsHtml = (plan.flights?.flights || []).length
        ? plan.flights.flights
            .map(
              (f) => `<div class="card" style="margin-top:12px">
                <strong>${escapeHtml(f.airline)} ${escapeHtml(f.flight_number)}</strong>
                <div class="meta-line">${escapeHtml(f.departure_airport)} → ${escapeHtml(f.arrival_airport)} · ${escapeHtml(f.status)} · Verified Live</div>
              </div>`
            )
            .join("")
        : `<p class="body-text">${escapeHtml(plan.flights?.summary || "Live flight data unavailable.")}</p>`;

      const hotelsHtml = (plan.hotels?.hotels || []).length
        ? plan.hotels.hotels
            .map(
              (h) => `<div class="card" style="margin-top:12px">
                <strong>${escapeHtml(h.name)}</strong>
                <div class="meta-line">${escapeHtml(h.location)} · ${escapeHtml(h.estimated_nightly_range || "")}</div>
                <p>${escapeHtml(h.highlights)}</p>
                ${h.source_url ? `<a href="${escapeHtml(h.source_url)}" target="_blank" rel="noopener noreferrer">Source Link</a>` : ""}
              </div>`
            )
            .join("")
        : `<p class="body-text">${escapeHtml(plan.hotels?.summary || "Live hotel results unavailable.")}</p>`;

      const daysHtml = (plan.itinerary || [])
        .map(
          (d) => `<div class="card" style="margin-top:12px">
            <h3>Day ${escapeHtml(d.day_number)}: ${escapeHtml(d.theme)}</h3>
            <div class="meta-line">${escapeHtml(d.date_label)} · Estimated cost: ${escapeHtml(b.currency || "USD")} ${escapeHtml(d.estimated_day_cost)}</div>
            <p><strong>Morning:</strong> ${escapeHtml((d.morning || []).join("; "))}</p>
            <p><strong>Afternoon:</strong> ${escapeHtml((d.afternoon || []).join("; "))}</p>
            <p><strong>Evening:</strong> ${escapeHtml((d.evening || []).join("; "))}</p>
          </div>`
        )
        .join("");

      resultsRoot.innerHTML = `
        <section class="results-section card">
          <h2>Trip Overview</h2>
          <p class="meta-line">Thread ID: ${escapeHtml(plan.thread_id)}</p>
          <p>${escapeHtml(ov.origin)} → ${escapeHtml(ov.destination)} · ${escapeHtml(ov.departure_date)} to ${escapeHtml(ov.return_date)} · ${escapeHtml(ov.travellers)} traveller(s) · ${escapeHtml(ov.duration_days)} days</p>
          <p class="meta-line">${escapeHtml(plan.verification_notice)}</p>
        </section>
        <section class="results-section"><h2>Flight Details</h2>${flightsHtml}</section>
        <section class="results-section"><h2>Hotel Recommendations</h2>${hotelsHtml}</section>
        <section class="results-section"><h2>Daily Itinerary</h2>${daysHtml}</section>
        <section class="results-section card">
          <h2>Budget Breakdown (Estimated)</h2>
          <div class="budget-row"><span>Transportation</span><span>${escapeHtml(b.currency)} ${escapeHtml(b.transportation)}</span></div>
          <div class="budget-row"><span>Accommodation</span><span>${escapeHtml(b.currency)} ${escapeHtml(b.accommodation)}</span></div>
          <div class="budget-row"><span>Food</span><span>${escapeHtml(b.currency)} ${escapeHtml(b.food)}</span></div>
          <div class="budget-row"><span>Activities</span><span>${escapeHtml(b.currency)} ${escapeHtml(b.activities)}</span></div>
          <div class="budget-row"><span>Other</span><span>${escapeHtml(b.currency)} ${escapeHtml(b.other)}</span></div>
          <div class="budget-row"><strong>Total Estimated</strong><strong>${escapeHtml(b.currency)} ${escapeHtml(b.total_estimated)}</strong></div>
        </section>
      `;
    };

    const cached = sessionStorage.getItem("tripmate_last_plan");
    if (cached && !threadId) {
      renderPlan(JSON.parse(cached));
    } else if (threadId) {
      fetch(`/trip/${encodeURIComponent(threadId)}`)
        .then((res) => (res.ok ? res.json() : Promise.reject(new Error("Trip session not found."))))
        .then(renderPlan)
        .catch(() => {
          if (cached) renderPlan(JSON.parse(cached));
          else resultsRoot.innerHTML = `<p class="body-text">Could not locate travel session.</p>`;
        });
    }
  }
})();

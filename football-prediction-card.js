(() => {
  "use strict";

  function node(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined && text !== null) element.textContent = String(text);
    return element;
  }

  function probability(value) {
    if (value === null || value === undefined || value === "") return null;
    const number = Number(value);
    return Number.isFinite(number) && number >= 0 && number <= 1 ? number : null;
  }

  function displayKickoff(value) {
    if (!value) return "";
    const date = new Date(value);
    if (!Number.isFinite(date.getTime())) return "";
    return date.toLocaleString(undefined, {
      dateStyle: "medium",
      timeStyle: "short"
    });
  }

  function renderForm(parent, form) {
    if (!Array.isArray(form) || form.length !== 5) return;
    const row = node("div", "zed-prediction-form");
    row.setAttribute("aria-label", "Last five completed matches, oldest to newest");
    for (const result of form) {
      const pill = node("span", "zed-prediction-form-pill form-" + result, result);
      row.appendChild(pill);
    }
    parent.appendChild(row);
  }

  function renderZedFootballPredictionCard(parent, data) {
    if (!parent || !data || data.version !== 1 || !data.fixture ||
        !Array.isArray(data.scenarios) || !data.scenarios.length) return null;

    const card = node("section", "zed-prediction-card");
    card.setAttribute("aria-label", "Zed football prediction");

    const header = node("div", "zed-prediction-card-header");
    const competition = node("div", "zed-prediction-competition",
      data.fixture.competition || "Football match");
    const meta = node("div", "zed-prediction-meta");
    const kickoff = displayKickoff(data.fixture.kickoffTime);
    if (kickoff) meta.appendChild(node("span", "zed-prediction-kickoff", kickoff));
    meta.appendChild(node("span", "zed-prediction-model-label", "Model estimates"));
    header.append(competition, meta);
    card.appendChild(header);

    const matchup = node("div", "zed-prediction-matchup");
    for (const side of ["home", "away"]) {
      const team = data.fixture[side + "Team"];
      const teamBox = node("div", "zed-prediction-team");
      teamBox.appendChild(node("div", "zed-prediction-team-name", team));
      renderForm(teamBox, data.form?.[side]);
      matchup.appendChild(teamBox);
      if (side === "home") matchup.appendChild(node("div", "zed-prediction-vs", "VS"));
    }
    card.appendChild(matchup);

    const probabilities = data.probabilities;
    if (probabilities && ["home", "draw", "away"].every(key => probability(probabilities[key]) !== null)) {
      const values = ["home", "draw", "away"].map(key => probability(probabilities[key]));
      const total = values.reduce((sum, value) => sum + value, 0);
      if (Math.abs(total - 1) <= 0.02) {
        const section = node("div", "zed-prediction-section");
        section.appendChild(node("div", "zed-prediction-section-title", "1X2 model probability"));
        const labels = node("div", "zed-prediction-probability-labels");
        [["Home", values[0]], ["Draw", values[1]], ["Away", values[2]]].forEach(([label, value]) => {
          labels.appendChild(node("span", "", label + " " + Math.round(value * 100) + "%"));
        });
        const track = node("div", "zed-prediction-probability-track");
        ["home", "draw", "away"].forEach((key, index) => {
          const segment = node("span", "zed-prediction-probability-" + key);
          segment.style.width = (values[index] * 100) + "%";
          track.appendChild(segment);
        });
        section.append(labels, track);
        card.appendChild(section);
      }
    }

    const scenarioSection = node("div", "zed-prediction-section");
    scenarioSection.appendChild(node("div", "zed-prediction-section-title", "Model scenarios"));
    const grid = node("div", "zed-prediction-scenarios");
    for (const scenario of data.scenarios.slice(0, 6)) {
      const item = node("div", "zed-prediction-scenario");
      item.appendChild(node("div", "zed-prediction-scenario-label", scenario.outcome));
      const value = probability(scenario.probability);
      if (value !== null) item.appendChild(node("div", "zed-prediction-scenario-value", (value * 100).toFixed(1) + "%"));
      if (["low", "medium", "high"].includes(String(scenario.impact || "").toLowerCase())) {
        item.appendChild(node("div", "zed-prediction-scenario-detail", String(scenario.impact).toLowerCase() + " impact"));
      }
      grid.appendChild(item);
    }
    scenarioSection.appendChild(grid);
    card.appendChild(scenarioSection);

    if (probability(data.confidence) !== null) {
      const confidence = node("div", "zed-prediction-confidence");
      confidence.append(
        node("span", "", "Model confidence"),
        node("strong", "", (probability(data.confidence) * 100).toFixed(1) + "%")
      );
      card.appendChild(confidence);
    }

    const evidence = data.evidence || {};
    const evidenceItems = [];
    if (Number.isInteger(evidence.homeSamples) && Number.isInteger(evidence.awaySamples)) {
      evidenceItems.push("Recent matches: " + evidence.homeSamples + " home · " + evidence.awaySamples + " away");
    }
    if (typeof evidence.injuriesChecked === "boolean") {
      evidenceItems.push("Injuries: " + (evidence.injuriesChecked ? "checked" : "not checked"));
    }
    if (typeof evidence.lineupsChecked === "boolean") {
      evidenceItems.push("Lineups: " + (evidence.lineupsChecked ? "checked" : "not checked"));
    }
    if (typeof evidence.oddsAvailable === "boolean") {
      evidenceItems.push("Bookmaker odds: " + (evidence.oddsAvailable ? "available" : "unavailable"));
    }
    if (evidenceItems.length) {
      const evidenceSection = node("div", "zed-prediction-section");
      evidenceSection.appendChild(node("div", "zed-prediction-section-title", "Evidence checked"));
      const list = node("div", "zed-prediction-evidence");
      evidenceItems.forEach(item => list.appendChild(node("span", "", item)));
      evidenceSection.appendChild(list);
      card.appendChild(evidenceSection);
    }

    if (Array.isArray(data.sources) && data.sources.length) {
      const sources = node("div", "zed-prediction-section");
      sources.appendChild(node("div", "zed-prediction-section-title", "Data providers"));
      const chips = node("div", "zed-prediction-source-list");
      data.sources.slice(0, 8).forEach(source => chips.appendChild(node("span", "zed-prediction-source-chip", source)));
      sources.appendChild(chips);
      card.appendChild(sources);
    }

    if (Array.isArray(data.risks) && data.risks.length) {
      const risks = node("div", "zed-prediction-risks");
      risks.appendChild(node("strong", "", "Evidence gaps"));
      const list = node("ul");
      data.risks.slice(0, 5).forEach(risk => list.appendChild(node("li", "", risk)));
      risks.appendChild(list);
      card.appendChild(risks);
    }

    card.appendChild(node("p", "zed-prediction-disclaimer",
      "Model estimates are uncertain and are not guarantees or betting advice."));
    parent.appendChild(card);
    return card;
  }

  window.renderZedFootballPredictionCard = renderZedFootballPredictionCard;
})();
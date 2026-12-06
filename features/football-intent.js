export function shouldUseFootballPrediction(message = "") {
  const text = String(message).toLowerCase().replace(/\s+/g, " ").trim();
  const hasMatchup = /\b(?:vs?\.?|versus|against)\b/i.test(text) ||
    /\bbetween\b.+\band\b/i.test(text);
  const asksForPrediction = /\b(?:predict|prediction|predictive|forecast|who will win|who wins|which team will win|which side will win|who is likely to win|likely winner|win probability|winning chance|match odds|correct score|score prediction)\b/i.test(text);
  return hasMatchup && asksForPrediction;
}

/**
 * True when a football question asks about the method or evidence-gathering process,
 * rather than requesting a forecast for a particular fixture.
 */
export function isFootballPredictionProcessQuestion(message = "") {
  const text = String(message).toLowerCase().replace(/\\s+/g, " ").trim();
  const asksForExplanation = /\\b(?:how (?:do|does|would|can|will)|explain|describe|walk me through|what (?:is|are) the (?:process|method|approach|steps|criteria))\\b/i.test(text);
  const asksAboutResearch = /\\b(?:research|verify|verification|evidence|sources|data|process|method|approach|criteria|steps)\\b/i.test(text);
  const namesSpecificMatch = /\\b(?:vs?\\.?|versus|against)\\b/i.test(text) || /\\bbetween\\b.+\\band\\b/i.test(text);
  return asksForExplanation && asksAboutResearch && !namesSpecificMatch;
}

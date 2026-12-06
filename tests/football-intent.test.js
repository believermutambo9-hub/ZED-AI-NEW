import test from "node:test";
import assert from "node:assert/strict";
import { isFootballPredictionProcessQuestion } from "../features/football-intent.js";

test("treats football research-method questions as explanations, not forecasts", () => {
  assert.equal(isFootballPredictionProcessQuestion(
    "Explain how you would research a current football fixture, verify the kickoff time, examine recent form, and decide whether there is enough evidence to make a prediction."
  ), true);
  assert.equal(isFootballPredictionProcessQuestion(
    "How would you research Arsenal vs Chelsea before deciding whether a forecast is justified?"
  ), true);
});

test("does not classify a direct match prediction as an explanation", () => {
  assert.equal(isFootballPredictionProcessQuestion("Predict Arsenal vs Chelsea."), false);
  assert.equal(isFootballPredictionProcessQuestion("Who will win the next Arsenal match?"), false);
  assert.equal(isFootballPredictionProcessQuestion("Explain your prediction for Arsenal vs Chelsea."), false);
});

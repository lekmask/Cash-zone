import { assertEquals, assertThrows } from "jsr:@std/assert@1";
import { evaluateWeatherForecast } from "./prediction-evaluation.ts";

Deno.test("weather evaluation computes MAE and Brier score from matched actual days", () => {
  const result = evaluateWeatherForecast([
    { date: "2026-12-01", minC: 4, maxC: 10, precipitationProbability: 80 },
    { date: "2026-12-02", minC: 5, maxC: 12, precipitationProbability: 20 }
  ], [
    { date: "2026-12-01", minC: 6, maxC: 12, precipitationOccurred: true },
    { date: "2026-12-02", minC: 5, maxC: 14, precipitationOccurred: false }
  ]);
  assertEquals(result, {
    matchedDays: 2,
    minTemperatureSamples: 2,
    maxTemperatureSamples: 2,
    precipitationSamples: 2,
    minTemperatureMaeC: 1,
    maxTemperatureMaeC: 2,
    precipitationBrierScore: 0.04
  });
});

Deno.test("weather evaluation returns null metrics when no actual outcomes match", () => {
  const result = evaluateWeatherForecast([
    { date: "2026-12-01", minC: 4, maxC: 10, precipitationProbability: 80 }
  ], []);
  assertEquals(result.matchedDays, 0);
  assertEquals(result.minTemperatureMaeC, null);
  assertEquals(result.maxTemperatureMaeC, null);
  assertEquals(result.precipitationBrierScore, null);
});

Deno.test("weather evaluation rejects duplicate dates and impossible probabilities", () => {
  assertThrows(() => evaluateWeatherForecast([
    { date: "2026-12-01", minC: 4, maxC: 10, precipitationProbability: 50 },
    { date: "2026-12-01", minC: 4, maxC: 10, precipitationProbability: 50 }
  ], []), TypeError);
  assertThrows(() => evaluateWeatherForecast([
    { date: "2026-12-01", minC: 4, maxC: 10, precipitationProbability: 101 }
  ], [{ date: "2026-12-01", precipitationOccurred: true }]), RangeError);
});

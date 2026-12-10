import { evaluateWeatherForecast } from "./prediction-evaluation.ts";

function assertEquals(actual: unknown, expected: unknown): void {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new Error(`Expected ${JSON.stringify(expected)}, received ${JSON.stringify(actual)}`);
  }
}
function assertThrows(run: () => unknown, expected: new (...args: never[]) => Error): void {
  try { run(); } catch (error) {
    if (error instanceof expected) return;
    throw new Error(`Expected ${expected.name}, received ${String(error)}`);
  }
  throw new Error(`Expected ${expected.name} to be thrown`);
}

Deno.test("weather evaluation computes MAE and Brier score from matched actual days", () => {
  const result = evaluateWeatherForecast([
    { date: "2026-12-01", minC: 4, maxC: 10, precipitationProbability: 80 },
    { date: "2026-12-02", minC: 5, maxC: 12, precipitationProbability: 20 }
  ], [
    { date: "2026-12-01", minC: 6, maxC: 12, precipitationOccurred: true },
    { date: "2026-12-02", minC: 5, maxC: 14, precipitationOccurred: false }
  ]);
  assertEquals({
    matchedDays: result.matchedDays,
    minTemperatureSamples: result.minTemperatureSamples,
    maxTemperatureSamples: result.maxTemperatureSamples,
    precipitationSamples: result.precipitationSamples,
    minTemperatureMaeC: result.minTemperatureMaeC,
    maxTemperatureMaeC: result.maxTemperatureMaeC
  }, {
    matchedDays: 2,
    minTemperatureSamples: 2,
    maxTemperatureSamples: 2,
    precipitationSamples: 2,
    minTemperatureMaeC: 1,
    maxTemperatureMaeC: 2
  });
  if (result.precipitationBrierScore === null
      || Math.abs(result.precipitationBrierScore - 0.04) > 1e-12) {
    throw new Error(`Expected Brier score near 0.04, received ${result.precipitationBrierScore}`);
  }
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

Deno.test("weather evaluation rejects duplicate and impossible dates and probabilities", () => {
  assertThrows(() => evaluateWeatherForecast([
    { date: "2026-12-01", minC: 4, maxC: 10, precipitationProbability: 50 },
    { date: "2026-12-01", minC: 4, maxC: 10, precipitationProbability: 50 }
  ], []), TypeError);
  assertThrows(() => evaluateWeatherForecast([
    { date: "2026-02-31", minC: 4, maxC: 10, precipitationProbability: 50 }
  ], []), TypeError);
  assertThrows(() => evaluateWeatherForecast([
    { date: "2026-12-01", minC: 4, maxC: 10, precipitationProbability: 101 }
  ], [{ date: "2026-12-01", precipitationOccurred: true }]), RangeError);
});

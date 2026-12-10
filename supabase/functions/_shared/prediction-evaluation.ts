export type WeatherForecastDay = {
  date: string;
  minC: number | null;
  maxC: number | null;
  precipitationProbability: number | null;
};

export type WeatherActualDay = {
  date: string;
  minC?: number | null;
  maxC?: number | null;
  precipitationOccurred?: boolean | null;
};

export type WeatherEvaluation = {
  matchedDays: number;
  minTemperatureSamples: number;
  maxTemperatureSamples: number;
  precipitationSamples: number;
  minTemperatureMaeC: number | null;
  maxTemperatureMaeC: number | null;
  precipitationBrierScore: number | null;
};

function validDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function assertUniqueDates<T extends { date: string }>(days: T[], label: string): void {
  const seen = new Set<string>();
  for (const day of days) {
    if (!validDate(day.date)) throw new TypeError(`${label}: invalid ISO date`);
    if (seen.has(day.date)) throw new TypeError(`${label}: duplicate date`);
    seen.add(day.date);
  }
}

/**
 * Compare recorded weather forecasts with independently observed outcomes.
 * This function never fetches data or writes to the database.
 */
export function evaluateWeatherForecast(
  forecast: WeatherForecastDay[],
  actual: WeatherActualDay[]
): WeatherEvaluation {
  if (!Array.isArray(forecast) || !Array.isArray(actual)) {
    throw new TypeError("forecast and actual must be arrays");
  }
  assertUniqueDates(forecast, "forecast");
  assertUniqueDates(actual, "actual");

  const actualByDate = new Map(actual.map(day => [day.date, day]));
  let minError = 0, minCount = 0;
  let maxError = 0, maxCount = 0;
  let brierTotal = 0, brierCount = 0;
  let matchedDays = 0;

  for (const predicted of forecast) {
    const observed = actualByDate.get(predicted.date);
    if (!observed) continue;
    matchedDays += 1;

    for (const [label, value] of [
      ["forecast minC", predicted.minC],
      ["forecast maxC", predicted.maxC],
      ["actual minC", observed.minC],
      ["actual maxC", observed.maxC]
    ] as const) {
      if (value !== null && value !== undefined && !Number.isFinite(value)) {
        throw new RangeError(`${label} must be finite`);
      }
    }

    if (predicted.minC !== null && predicted.minC !== undefined
        && Number.isFinite(predicted.minC)
        && observed.minC !== null && observed.minC !== undefined
        && Number.isFinite(observed.minC)) {
      minError += Math.abs(predicted.minC - observed.minC);
      minCount += 1;
    }
    if (predicted.maxC !== null && predicted.maxC !== undefined
        && Number.isFinite(predicted.maxC)
        && observed.maxC !== null && observed.maxC !== undefined
        && Number.isFinite(observed.maxC)) {
      maxError += Math.abs(predicted.maxC - observed.maxC);
      maxCount += 1;
    }
    if (predicted.precipitationProbability !== null
        && predicted.precipitationProbability !== undefined
        && Number.isFinite(predicted.precipitationProbability)
        && predicted.precipitationProbability >= 0
        && predicted.precipitationProbability <= 100
        && typeof observed.precipitationOccurred === "boolean") {
      const probability = predicted.precipitationProbability / 100;
      const outcome = observed.precipitationOccurred ? 1 : 0;
      brierTotal += (probability - outcome) ** 2;
      brierCount += 1;
    } else if (predicted.precipitationProbability !== null
        && predicted.precipitationProbability !== undefined
        && (!Number.isFinite(predicted.precipitationProbability)
          || predicted.precipitationProbability < 0
          || predicted.precipitationProbability > 100)) {
      throw new RangeError("precipitation probability must be between 0 and 100");
    }
  }

  return {
    matchedDays,
    minTemperatureSamples: minCount,
    maxTemperatureSamples: maxCount,
    precipitationSamples: brierCount,
    minTemperatureMaeC: minCount ? minError / minCount : null,
    maxTemperatureMaeC: maxCount ? maxError / maxCount : null,
    precipitationBrierScore: brierCount ? brierTotal / brierCount : null
  };
}

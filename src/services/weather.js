import { toIsoDate } from '../utils/date';

const FORECAST_URL = 'https://api.open-meteo.com/v1/forecast';

export async function fetchTripWeather({ latitude, longitude, startDate, endDate }) {
  const url =
    `${FORECAST_URL}?latitude=${latitude}&longitude=${longitude}` +
    '&daily=temperature_2m_max,temperature_2m_min&timezone=auto' +
    `&start_date=${toIsoDate(startDate)}&end_date=${toIsoDate(endDate)}`;

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Open-Meteo a répondu avec le statut ${response.status}`);
  }

  const data = await response.json();
  const min = data.daily?.temperature_2m_min?.[0];
  const max = data.daily?.temperature_2m_max?.[0];

  if (min == null || max == null) {
    return null;
  }

  return { min: Math.round(min), max: Math.round(max) };
}

import { toIsoDate } from '../utils/date';

const FORECAST_URL = 'https://api.open-meteo.com/v1/forecast';

export async function fetchTripWeather({ latitude, longitude, startDate, endDate }) {
  const url =
    `${FORECAST_URL}?latitude=${latitude}&longitude=${longitude}` +
    '&daily=temperature_2m_max,temperature_2m_min,weather_code&timezone=auto' +
    `&start_date=${toIsoDate(startDate)}&end_date=${toIsoDate(endDate)}`;

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Open-Meteo a répondu avec le statut ${response.status}`);
  }

  const data = await response.json();
  const dates = data.daily?.time || [];
  const mins = data.daily?.temperature_2m_min || [];
  const maxs = data.daily?.temperature_2m_max || [];
  const codes = data.daily?.weather_code || [];

  if (!dates.length || !mins.length || !maxs.length) {
    return null;
  }

  return {
    min: Math.round(mins[0]),
    max: Math.round(maxs[0]),
    forecast: dates.map((date, index) => ({
      date,
      min: Math.round(mins[index]),
      max: Math.round(maxs[index]),
      weatherCode: codes[index],
    })),
  };
}

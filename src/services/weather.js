import { toIsoDate } from '../utils/date';

const FORECAST_URL = 'https://api.open-meteo.com/v1/forecast';

export async function fetchTripWeather({ latitude, longitude, startDate, endDate }) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const forecastEnd = new Date(today);
  forecastEnd.setDate(forecastEnd.getDate() + 16);

  const start = new Date(startDate);
  const end = new Date(endDate);
  start.setHours(0, 0, 0, 0);
  end.setHours(0, 0, 0, 0);

  if (start > forecastEnd) {
    return null;
  }

  const requestEnd = end > forecastEnd ? forecastEnd : end;
  if (requestEnd < today) {
    return null;
  }

  const url =
    `${FORECAST_URL}?latitude=${latitude}&longitude=${longitude}` +
    '&daily=temperature_2m_max,temperature_2m_min,weather_code&timezone=auto' +
    `&start_date=${toIsoDate(start)}&end_date=${toIsoDate(requestEnd)}`;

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

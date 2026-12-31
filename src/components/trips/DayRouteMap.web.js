import React from 'react';
import { buildRouteMapHtml } from './routeMapHtml';

export default function DayRouteMap({ points = [], mapKey, theme }) {
  return React.createElement('iframe', {
    key: mapKey,
    title: 'Carte du trajet du jour',
    srcDoc: buildRouteMapHtml(points, theme?.accent),
    style: {
      border: 'none',
      width: '100%',
      height: '100%',
      display: 'block',
    },
  });
}

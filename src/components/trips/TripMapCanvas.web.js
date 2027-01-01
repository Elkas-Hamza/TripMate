import React, { useMemo } from 'react';
import { buildRouteMapHtml } from './routeMapHtml';

export default function TripMapCanvas({ points = [], mapKey, theme }) {
  const html = useMemo(
    () =>
      buildRouteMapHtml(points, theme?.accent || '#0F7A6C', {
        interactive: true,
        connectDestinationsOnly: true,
      }),
    [points, theme?.accent]
  );

  return React.createElement('iframe', {
    key: mapKey,
    title: 'Carte du voyage',
    srcDoc: html,
    style: {
      border: 'none',
      width: '100%',
      height: '100%',
      display: 'block',
    },
  });
}

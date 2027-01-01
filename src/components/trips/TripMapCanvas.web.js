import React, { useMemo } from 'react';
import { buildRouteMapHtml } from './routeMapHtml';

export default function TripMapCanvas({ points = [], mapKey, theme, interactive = true }) {
  const html = useMemo(
    () =>
      buildRouteMapHtml(points, theme?.accent || '#0F7A6C', {
        interactive,
        connectDestinationsOnly: true,
      }),
    [points, theme?.accent, interactive]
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
      pointerEvents: interactive ? 'auto' : 'none',
    },
  });
}

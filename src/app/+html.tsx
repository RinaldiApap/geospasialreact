import { ScrollViewStyleReset, useServerDocumentContext } from 'expo-router/html';
import type { ReactNode } from 'react';

export default function Root({ children }: { children: ReactNode }) {
  const { bodyAttributes, bodyNodes, htmlAttributes, headNodes } = useServerDocumentContext();

  return (
    <html lang="id" {...htmlAttributes}>
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no" />
        <title>GeoTaliabu — Peta Geospasial & Statistik Pulau Taliabu (RBI-50K)</title>
        <meta
          name="description"
          content="WebGIS interaktif 2D/3D Kabupaten Pulau Taliabu, Maluku Utara berbasis data RBI-50K KUGI50: batas administrasi, kependudukan, kontur topografi 3D, fasilitas pemerintah, RSUD/Puskesmas, dan statistik luas wilayah."
        />
        <ScrollViewStyleReset />
        {headNodes}
      </head>
      <body {...bodyAttributes}>
        {children}
        {bodyNodes}
      </body>
    </html>
  );
}

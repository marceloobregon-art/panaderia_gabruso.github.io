# Auditoría de rendimiento (Lighthouse) · Gabruso Panadería

Issue **#27** (Examen Final · punto 2). Herramienta: PageSpeed Insights (Lighthouse 13.7, Moto G Power emulado, 4G lenta) sobre la página publicada:
https://marceloobregon-art.github.io/panaderia_gabruso.github.io/

## 1. Línea base (11-dic-2026, móvil, antes de optimizar)

| Rendimiento | Accesibilidad | Buenas prácticas | SEO |
|:-:|:-:|:-:|:-:|
| **54** | 94 | 100 | 100 |

| Métrica | Valor | Estado |
|---|---|---|
| First Contentful Paint | 1.5 s | Bien |
| Largest Contentful Paint | 4.8 s | Mal (> 4 s) |
| Total Blocking Time | 0 ms | Bien |
| Cumulative Layout Shift | **0.593** | Mal (> 0.25) |
| Speed Index | 6.5 s | Mal |

## 2. Hallazgos y plan de optimización

| # | Hallazgo de Lighthouse | Impacto | Acción ejecutada | Issue |
|---|---|---|---|---|
| 1 | *Layout shift culprits*: `footer.site-footer` aporta 0.580 de CLS | CLS | `main` con altura mínima de pantalla (`100svh`): el pie ya no salta cuando el router pinta la vista | #28 |
| 2 | *Improve image delivery*: imagen principal 1330×931 (403 KiB) mostrada a 634×422; ahorro estimado 360 KiB | LCP | `srcset` 480/800/1200 + `sizes`, calidad 70, `fetchpriority="high"`, `decoding="async"` | #29 |
| 3 | *LCP request discovery* | LCP | `<link rel="preload" as="image" imagesrcset…>` en el `<head>` | #29 |
| 4 | Fotos del proceso, promo y nosotros más grandes que su tamaño visible | Peso | Se piden a 600–720 px (antes 900–1000) con calidad 70 | #29 |
| 5 | *Render-blocking requests*: Google Fonts ~750 ms | FCP/LCP | Hoja de fuentes con `preload` + `onload` (no bloquea) y `<noscript>` de respaldo | #27 |
| 6 | *Contraste*: logotipo decorativo `p.footer-grande` | Accesibilidad | El texto decorativo se dibuja con CSS `::before` | #30 |
| 7 | *Heading order*: `h3` sin `h2` visible | Accesibilidad | Los títulos de sección quedan siempre `visibility: visible` (la animación `autoAlpha` los sacaba del árbol de accesibilidad) | #30 |
| — | *Use efficient cache lifetimes* (51 KiB) | — | No aplicable: GitHub Pages fija la caché en 10 min | — |

Optimizaciones que ya existían antes de la auditoría: fotos subidas desde la intranet reducidas a 800 px y convertidas a WebP (#17), `loading="lazy"` en imágenes bajo el pliegue, carga dinámica de la capa de datos (`api.js`), scripts al final del `<body>`.

## 3. Control continuo

`lighthouserc.json` + trabajo **Auditoría Lighthouse** del pipeline CI: cada pull request vuelve a medir y publica el informe; la accesibilidad bajo 90 hace fallar el pipeline y el rendimiento bajo 85 (escritorio) deja una advertencia.

## 4. Resultado después de optimizar

Se mide de nuevo en PageSpeed Insights con la versión publicada tras fusionar el pull request de la v1.3; los valores se registran en la presentación final.

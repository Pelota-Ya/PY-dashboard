---
name: metricas-club
description: Construye la pantalla de resumen/métricas del club en pelota-ya-dashboard (ocupación, ingresos estimados, horarios pico, reservas web vs manuales, no-shows) con gráficos simples y legibles en mobile. Usar al tocar /resumen, tarjetas de KPI o cualquier gráfico del panel.
---

# Métricas del club

Para qué sirve: que el dueño **vea el valor de Pelota Ya** ("este mes entraron 64 reservas online que antes eran WhatsApps") y tome decisiones (precios en horarios muertos).

## KPIs (tarjetas arriba)
1. Ocupación de la semana (% de slots vendidos) con variación vs semana anterior.
2. Ingresos estimados (suma de `price` de reservas confirmadas/completadas).
3. Reservas online (cantidad y % del total) → el número que justifica la suscripción.
4. No-shows del mes.

## Gráficos
- **Mapa de calor día × hora** (ocupación %): muestra horarios pico y muertos de un vistazo.
- Barras por cancha (ocupación).
- Línea de reservas por semana (web vs manual).
Usar `recharts` con import dinámico; colores del design system; etiquetas en español; tooltip con valores exactos; leyenda solo si hay más de una serie. En mobile, un gráfico por pantalla, ancho completo.

## Datos
`GET /clubs/:clubId/stats?from&to` (la API agrega en SQL; el cliente no suma miles de reservas). Rango por defecto: últimas 4 semanas.

## Estados
Club nuevo sin datos: "Cuando entren tus primeras reservas vas a ver acá cómo se llenan tus canchas" + link para copiar el link del club.

# Sistema de diseño — Natillera

Derivado de la skill `ui-ux-pro-max` (producto: fintech comunitaria / confianza), con dos ajustes razonados:
la recomendación inicial era "Dark OLED + dorado"; se adoptó **tema claro cálido** porque la app es
documental (tablas, recibos imprimibles) y la usan personas de todas las edades en cualquier luz.

## Principios
Claridad numérica primero · confianza (verde, sobrio) · calidez (ámbar, fondo crema) · cero sorpresas
(confirmaciones en acciones destructivas) · móvil como ciudadano de primera.

## Color (tokens en `src/styles/index.css`)
| Token | Valor | Uso |
| --- | --- | --- |
| `canvas` | #FAF8F4 | Fondo (sin blanco puro) |
| `surface` | #FFFFFF | Tarjetas y tablas |
| `ink` / `ink-muted` | #1C1917 / #57534E | Texto (contraste ≥ 7:1 / ≥ 6,5:1) |
| `brand-700/800/900` | #166534 / #14532D / #0F3D21 | Acción primaria, navegación |
| `gold-500` | #F59E0B | Acento, foco, CTA de liquidar (texto siempre `ink`) |
| `danger-600/700` | #B91C1C / #991B1B | Saldos a cargo, borrado |

## Tipografía
IBM Plex Sans (financiera, legible), empaquetada localmente (`@fontsource`). Cifras tabulares
(`tabular-nums`) en todo el sistema. Base 16 px, interlineado 1,5.

## Componentes y reglas
- Botones `min-h-11` (44 px); `sm` ≥ 36 px solo en tablas. Icono solo con `aria-label`.
- Formularios: etiqueta visible, ayuda y error junto al campo, validación al enviar, `MoneyField` con miles.
- Diálogos: `<dialog>` modal, cierre con Esc/clic fuera, pie con acción primaria a la derecha.
- Tablas: `scope`, `caption` accesible, desplazamiento horizontal contenido, columna de socio fija.
- Navegación: barra lateral (≥ 1024 px) / barra inferior con 5 destinos (móvil), Configuración y Ajustes en cabecera.
- Movimiento: 150–220 ms, solo `opacity/transform`, respeta `prefers-reduced-motion`.
- Iconos: Lucide (SVG), nunca emoji.

## Recibo de caja (PDF)
Carta, encabezado verde con No. de recibo, valor en números y letras, calendario de aportes,
cuadro de liquidación con subtotales, préstamos, firmas y pie con fecha. Saldo negativo = "estado de cuenta" en rojo.

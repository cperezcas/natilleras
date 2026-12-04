# Natillera — gestión y liquidación

Aplicación web para administrar natilleras (ahorro comunitario colombiano) y reemplazar el Excel
"NATILLERA ESTRADA": crear la natillera, registrar miembros, aportes mensuales, préstamos e
intereses, y **liquidar** generando un **recibo de caja en PDF** por socio.

## Empezar

```bash
npm install
npm run dev        # http://localhost:5173
npm run check      # typecheck + lint + tests (úsalo antes de cada commit)
npm run build      # build de producción en dist/
```

En la pantalla de inicio, **"Ver ejemplo con datos reales"** carga la natillera del Excel original.
Su liquidación coincide peso a peso con la columna "Total a Pagar" del libro (hay un test de regresión).

## Flujo de uso

1. **Nueva natillera** → nombre, año, cuota sugerida. Ajusta reglas en _Configuración_.
2. **Miembros** → nombre, documento, cuota, y en qué repartos participa (intereses, rifas, multas).
3. **Aportes** → cuadrícula socio × mes. Toca una casilla: monto, rifa pagada, días de mora.
   El botón ✓✓ de cada mes marca como pagados a quienes faltan.
4. **Préstamos** → desembolso, abonos a capital y pagos de intereses.
5. **Rifas y premios** → crea rifas por mes (premio, boletas por socio, valor de boleta); al final registra las boletas
   vendidas y el rendimiento (recaudado − premio) se reparte entre los socios. Aquí también están los premios de la rifa mensual
   y los ajustes manuales (descuentos/bonificaciones).
6. **Liquidar** → vista previa en vivo; _Liquidar natillera_ congela los datos y habilita
   descargar o compartir el recibo de cada socio (o todos en un solo PDF). _Reabrir_ permite corregir.

## Arquitectura

| Capa    | Ruta                     | Responsabilidad                                                                                         |
| ------- | ------------------------ | ------------------------------------------------------------------------------------------------------- |
| Dominio | `src/domain`             | Reglas de negocio puras y testeadas: 30/360, préstamos, liquidación, valor en letras. Sin React ni I/O. |
| Datos   | `src/data`               | Store (Zustand + `localStorage`), esquema Zod, respaldo/restauración JSON.                              |
| PDF     | `src/pdf`                | Recibo de caja con jsPDF, cargado bajo demanda (`import()`).                                            |
| UI      | `src/ui`, `src/features` | Componentes base accesibles y una carpeta por vista.                                                    |

Decisiones clave (ver `docs/DECISIONES.md`): dinero como enteros COP, fechas ISO sin zona horaria,
liquidación como función pura y _snapshot_ inmutable al liquidar, persistencia local detrás del store
para poder cambiarla por una API.

## Datos y respaldos

Los datos viven en el navegador (`localStorage`). **Descarga un respaldo JSON** desde la pantalla de
inicio con regularidad; se valida con Zod al importar. Para uso multiusuario real (administrador y
socios en dispositivos distintos) el siguiente paso es un backend; solo hay que reemplazar el
almacenamiento en `src/data/store.ts`.

## Calidad

TypeScript estricto, ESLint, Prettier, Vitest + Testing Library. Las reglas de negocio están en
`docs/REGLAS-DE-LIQUIDACION.md`; cualquier cambio en `src/domain` debe actualizar ese documento y sus tests.

# Reglas de liquidación

Réplica exacta del Excel "NATILLERA ESTRADA - CORREGIDA" (hojas _Aportes_, _Prestamos_, _LIQUIDACION SOCIO_).
Implementación: `src/domain/liquidacion.ts` y `src/domain/loans.ts`.

## Parámetros (Configuración)

Cuota sugerida · meses del ciclo (= rifas esperadas) · valor de rifa ($10.000) · multa por día ($500) ·
interés mensual (5 %) · gravamen (0,4 % = 4 x mil) · cuota de manejo ($2.000) · fecha de corte.

## Por socio

1. **Aportado** = suma de aportes mensuales (Excel: cuota × meses pagados).
2. **Deducción de rifas** = (rifas esperadas − rifas pagadas) × valor de rifa.
3. **Deducción de multas** = multas por mora **no pagadas en efectivo** (días × valor por día).
4. **Aporte a liquidar** = max(0, aportado − deducción rifas − deducción multas).
5. **Rendimiento de multas** = multas generadas ÷ socios que participan en multas.
6. **Rendimiento de rifas** = (a) fondo de la boleta mensual: (rifas recaudadas − premios entregados) ÷ socios que participan
   en rifas, **más** (b) rifas por mes: para cada rifa cerrada, (boletas vendidas × valor de boleta − valor del premio) ÷ socios
   que participan en rifas. Una rifa con pérdida resta a todos por igual. Las rifas sin cerrar no cuentan.
7. **Rendimiento de intereses** = aportado × factor, con factor = intereses causados ÷ aportes de quienes participan.
8. **Subtotal** = aporte a liquidar + rendimientos (redondeado a pesos).
9. **Deducciones** = deuda de préstamos (capital + intereses pendientes) + descuentos manuales +
   gravamen (subtotal × 0,4 %) + cuota de manejo. Las bonificaciones suman.
10. **Total a pagar** = subtotal + bonificaciones + **premios de rifa ganados por entregar** − deducciones. Si es negativo, el recibo se emite como
    _estado de cuenta_ ("saldo a cargo del socio").

## Préstamos

Interés simple mensual sobre el saldo de capital, meses en base 30/360 (`DAYS360` de Excel).
Un abono a capital parte el préstamo en tramos. Con capital en cero los intereses paran en el último abono;
con saldo corren hasta "calcular intereses hasta" o, por defecto, la fecha de corte.
**Los intereses nunca generan intereses**: se causan solo sobre el saldo de capital. Si el socio paga todo el capital y
queda debiendo intereses, esa cifra queda fija (no crece con el tiempo) y se descuenta al liquidar; un pago posterior
solo de intereses no cambia la fecha en que se detuvieron. Todos los intereses causados (pagados o pendientes) se reparten;
lo pendiente se descuenta al deudor. En pantalla y en el recibo esos préstamos figuran como "Debe intereses".

## Notas de compatibilidad con el Excel

- El gravamen y la cuota de manejo se cobran aunque el saldo sea negativo (igual que el Excel).
  Candidato a mejora: no cobrarlos cuando no hay pago.
- La deducción de 310.000 de _Juanes_ en el Excel no tiene préstamo asociado; en el ejemplo es un ajuste manual.
- Los redondeos son por socio, por lo que el reparto puede diferir unos pesos del total; se muestra en pantalla.

## Rifas por mes (sección _Rifas y premios_)

Cada rifa tiene nombre, mes, premio (descripción y valor), boletas por miembro y valor de boleta. Se asignan
`participantes × boletas por miembro` boletas. Al cerrar la rifa se registra cuántas se **vendieron**; el rendimiento
es `vendidas × valor de boleta − valor del premio` y se divide entre los socios que participan en rifas.
Las boletas sin vender las asume la natillera (reducen el rendimiento). El recibo detalla cada rifa y "tu parte".
Los premios de la lista "Premios de las rifas mensuales" se restan del fondo de la boleta mensual (el fondo baja para
todos). Si el premio tiene **ganador**, además su valor se **entrega a ese socio al liquidar**: aparece como "Premio de rifa
por entregar" en su detalle y recibo y suma a su total a pagar (no paga GMF). Si ya se le entregó en efectivo durante el
ciclo se marca "ya entregado" y no se vuelve a sumar. Un premio sin ganador solo reduce el fondo (comportamiento anterior).

## Personas externas

Un miembro marcado como **externo** (p. ej. alguien a quien se le prestó plata y no es socio) no aporta ni participa en
multas, rifas ni intereses. No aparece en la cuadrícula de Aportes, no cuenta como socio en el resumen y no paga
gravamen ni cuota de manejo. Su préstamo funciona igual que el de un socio: **sus intereses causados se reparten entre los
socios** (proporcional a sus aportes) y lo que debe (capital + intereses pendientes) figura como saldo a cargo en su estado de cuenta.

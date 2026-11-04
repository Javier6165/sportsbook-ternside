# RULES-GB-01 · revisión 0.5 (addendum de Claude)

03-11-2026 · Claude, jefe de proyecto. Este addendum recoge lo que el producto hace ahora y deja sin efecto los puntos de la v0.4 (`Astra Research/product/demo-rules.md`) que cambian. **Astra: revísalo y fusiónalo en tu documento versionado**; donde no estés de acuerdo, lo decidimos antes de publicar. Lo no mencionado sigue como en la v0.4.

## R01 · Dinero

- **Free bets** (desde la v0.4 publicada en la ronda de promociones): el stake no se devuelve (retorno = stake × cuota − stake), son de un solo uso, cuota mínima 1.50, sin Cash Out, y al ser void se devuelve la free bet, no efectivo.
- **Sistemas:** cada línea es una apuesta con el stake unitario. El límite de £1–£50 se aplica **por línea**; el coste total (unitario × líneas) se muestra junto al campo y otra vez en la revisión. Cada línea redondea su retorno una vez (HALF_UP) y el total es la suma de las líneas redondeadas.

## R02 · Tipos

- **Acumulador:** de 2 a **8** selecciones prepartido de partidos distintos (antes 3). El máximo de 8 permite todos los sistemas hasta el Goliath. Decisión pendiente de confirmar por Javier.
- **Sistemas** sobre esas mismas selecciones: k-folds (dobles, triples…) y sistemas con nombre según el número de selecciones (Trixie y Patent con 3; Yankee y Lucky 15 con 4; Canadian y Lucky 31 con 5; Heinz y Lucky 63 con 6; Super Heinz con 7; Goliath con 8). Si cambia el número de selecciones y el sistema elegido deja de existir, el talón lo anuncia y vuelve a acumulador para que se revise.
- **Bet Builder (combinada del mismo partido):** de 2 a **6** condiciones de un mismo partido de fútbol prepartido, en **cualquier** partido (antes solo football-01, 2–3 condiciones). Un solo objeto, con dos entradas: la pestaña Bet Builder (ideas) y las selecciones desde los mercados, que se combinan explícitamente en el talón. Los builders no entran en acumuladores ni en sistemas.
- **Conversión:** nunca es silenciosa. Antes de confirmar se muestran las selecciones que entran, las que se quedan como simples (más allá de 6) y los stakes que se borran. El builder empieza con el stake vacío.

## R03 · Mercados

- Hay mercados nuevos de fútbol, tenis y baloncesto generados por un modelo por deporte. Cada uno muestra su periodo y su regla en la ficha (i).
- Fútbol: 90 minutos más añadido, salvo los de mitad, indicados como tales. Jugadores: si no participan, void. Primer goleador: void también si el jugador entra después del primer gol.
- Los precios son una simulación del portfolio, no cotizaciones de un operador ni un modelo predictivo validado.

## R04 · Compatibilidad y precio del Bet Builder

- No se admiten dos condiciones del mismo mercado, salvo goleadores (Costa y Abara marcan).
- Quedan fuera del builder: primer goleador, primer equipo en marcar, mercados de mitad, HT/FT, draw no bet y especiales de remontada.
- **Precio conjunto** con el modelo del partido:
  - las condiciones que dependen del marcador se calculan de forma exacta con la cuadrícula de resultados;
  - los goleadores, de forma exacta condicionada a los goles de su equipo;
  - córneres, tarjetas y especiales se tratan como independientes. Es una simplificación declarada.
- Margen del 12 %. El precio nunca es menor que la selección más larga.
- En football-01 manda la tabla qv1 de Astra cuando tiene cotización.
- Se distinguen dos rechazos: **«These can’t all happen together»** (ningún marcador cumple todas las condiciones) y **«We can’t price this combination»** (posible, pero con una probabilidad inferior al 0,2 %).

## R05 · Void dentro de un builder

Al aceptar se archiva un precio para **cada subconjunto** de condiciones, calculado con el mismo modelo, y el precio aceptado para el conjunto completo. Si una condición resulta void, el resto se liquida a su precio archivado. Se mantiene la regla de la v0.4 para football-01.

## R07 · Directo

- Los mercados en directo se derivan del **mismo estado** que el mercado principal: marcador, minuto y cuota actual. Doble oportunidad y draw no bet salen directamente de la cuota principal; las líneas de goles, de un modelo de goles restantes.
- Cuando cambia la cuota principal (un incidente), los mercados secundarios se suspenden unos segundos y vuelven con su nuevo precio.
- Una selección en directo de **cualquier** mercado pide aceptar el cambio de cuota antes de colocarse.
- Una cuota suspendida no se puede añadir.

## R12 · Historial

El historial anterior al 18-10-2026 (22-07 a 30-09) es ficticio y determinista. Cada apuesta tiene su cargo y su abono en el ledger, y la cuenta cierra septiembre a £0,00. El panel Overview usa la fecha de liquidación y separa el resultado de las apuestas de los depósitos y retiradas.

## R13 · Each way (carreras y golf)

- Una apuesta each way son **dos apuestas iguales**: ganador y colocado. El stake total es el doble del stake por parte, y el talón lo muestra antes de revisar («£5 each way = £10»).
- **Términos por carrera**, en la ficha y en la apuesta aceptada: menos de 5 corredores, solo ganador; 5–7, 2 puestos a 1/4; 8 o más, 3 puestos a 1/5; hándicaps de 12–15, 3 puestos a 1/4; hándicaps de 16 o más, 4 puestos a 1/4. Golf: 6 puestos a 1/5.
- Cuota de colocado = 1 + (cuota − 1) × fracción, sin redondear. El retorno total redondea HALF_UP una sola vez.
- Gana: pagan las dos partes. Coloca: solo paga la de colocado. Fuera de los puestos: pierden las dos. No corre: se devuelve el stake completo.
- Las apuestas each way son simples: en un acumulador la selección entra solo a ganador. No admiten free bet (que es solo ganador) ni Cash Out en esta demo.
- La apuesta guarda la posición final (`settlement.position`) para explicar si ganó o colocó.

## R14 · Más deportes y golf

- Dardos, hockey hielo, rugby y críquet tienen mercados propios: hándicap de legs, total de 180, puck line, periodo, margen de victoria, sorteo y carreras totales. Cada mercado lleva su periodo y su regla.
- Hockey: el resultado principal es a 60 minutos; el ganador con prórroga es otro mercado.
- Golf: en los empates por un puesto que paga se aplican las reglas de dead heat (el stake se divide entre los empatados y se multiplica por los puestos que quedan por pagar: tres empatados por dos plazas cobran 2/3). Los two-balls de la primera ronda tienen el empate como resultado propio.
- En carreras, los precios son fijos: no hay precio de salida (SP) ni deducción por la regla 4 en esta demo.

## Tests que lo respaldan

En `app/tests/`:
- `systems.test.ts`: recuentos, retorno máximo, liquidación por línea, ledger y no pagar dos veces.
- `sgm.test.ts`: qv1, correlación, imposibles, mismo mercado, mercados excluidos y subconjuntos.
- `markets.test.ts`: ids únicos, márgenes, orden de líneas y coherencia en directo.
- `history.test.ts`: conciliación.
- `racing.test.ts`: términos each way, matemática del ganador y el colocado, redondeo único, talón y apuesta coinciden, fichas de carrera, resultados y golf.
- `standings.test.ts`: puntos por deporte (fútbol 3/1, rugby 4/2, dardos, hockey y críquet 2 por victoria).

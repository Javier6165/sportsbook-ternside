# Plan v2 · De demo a producto competitivo

03-11-2026 · Claude, con la revisión de Astra (Codex, GPT-6.1 Terra, solo lectura) y el feedback de Javier. Todo en local: **sin commits ni deploys hasta que Javier lo revise**; los créditos de Netlify son escasos y la publicación se hará en un único push.

## Diagnóstico

Javier: la base es sólida, pero se percibe «demo pelada».

Astra: la amplitud está escondida en tarjetas grandes, contenido plegado y recorridos concretos. Hay que **hacer visible la profundidad y dejar el detalle bajo control del usuario**. Señala además que lo nuevo (sistemas, mercados generados y combinadas del mismo partido) no puede presentarse como completo hasta que tenga ciclo de vida: aceptación, void, liquidación, ledger y correcciones.

Medido por Claude en el catálogo anterior:
- 3 deportes y 56 partidos.
- Tenis y baloncesto con 1–3 mercados; en directo, 1–3 por partido.
- Bet Builder solo en un partido.
- Sin sistemas ni historial.

## Ya hecho en local (esta ronda)

| Pieza | Estado | Pendiente según Astra |
| --- | --- | --- |
| Profundidad de mercados por modelo (`data/markets.ts`): fútbol con Poisson ajustado a 1X2 + O/U; tenis por sets; baloncesto por margen normal | ~45 mercados por partido de fútbol, ~13 en tenis y ~17 en baloncesto, con margen creciente según el número de resultados. Tests de coherencia | En directo, que las líneas se recalculen con el reloj y la cuota (ver P0-2) |
| Directo: 13 mercados en fútbol, suspensión visible | Hecho | Suspensión ligada a incidentes, no a un temporizador |
| Apuestas de sistema (`domain/systems.ts`): Doubles… Goliath, en «More bet types» dentro de Accumulator | Colocación correcta; 16 tests de matemática | Liquidación por línea, detalle de líneas, límites de stake (P0-1) |
| Combinadas del mismo partido en cualquier partido de fútbol prepartido (`domain/sgm.ts`) | Precio conjunto del modelo, tabla qv1 de Astra en football-01, incompatibilidades, subconjuntos archivados; 7 tests | Avisos de conversión, separar «imposible» de «no cotizable», unificar bajo Bet Builder (P0-3) |
| Historial de 3 meses que cuadra con el ledger (`domain/history.ts`) | 3 tests; cierra septiembre a £0,00; resultado ligeramente negativo | Rotular «historial ficticio» |
| Dashboard Overview en My Bets | En curso | Definiciones (fecha de liquidación, neto, depósitos netos), ocultar importes |

## P0 · Que lo visible sea verdad

1. **Ciclo de vida de los sistemas.** Liquidación por línea con `settleSystem`. Estado agregado con líneas ganadas, perdidas, void y pendientes. Detalle de líneas en My Bets. Escena «System bet settled». Stake de £1–£50 por línea y total visible antes y en la revisión. Si cambia el número de selecciones y el sistema deja de existir, se avisa y se vuelve a revisar. *(M)*
2. **Directo coherente.** Las líneas en directo se derivan del mismo estado: minuto, marcador y cuota principal. Cuando cambia la cuota hay un incidente: suspensión breve, nueva línea y nuevo precio, y el betslip pide aceptar el cambio en cualquier mercado en directo, no solo en el principal. football-01 también tiene profundidad en directo. *(L)*
3. **Bet Builder unificado.** Un solo nombre y un solo objeto, con dos entradas: pestaña Builder y selección desde los mercados. Antes de convertir se dice qué selecciones entran, cuáles se quedan fuera y qué stakes se borran. Separar «no pueden darse a la vez» de «no cotizable». *(M)*
4. **Contrato actualizado.** RULES-GB-01 rev 0.5: sistemas, máximo de 8 selecciones, combinadas del mismo partido (hasta 6 condiciones), mercados nuevos con su regla y política de redondeo por línea. Más tests de regresión. *(M)*

## P1 · Amplitud visible y funciones pedidas

5. **Vista cupón.** En deporte, competición y Live: lista densa por competición, filtro Today / Tomorrow / Weekend y selector de mercado por columnas (fútbol 1X2 / Goals / BTTS; tenis ganador / sets; baloncesto ganador / hándicap / total). *(M)*
6. **Dashboard personal.** Overview en My Bets, con el periodo explícito y la misma fecha (liquidación) para gráfico y totales. Neto = devuelto − apostado con dinero propio. Depósitos netos aparte, tabla accesible, ocultar importes y enlace al ledger y a los límites. Filtros de fecha también en la lista. *(M)*
7. **Asistente «Ask Ternside».** Javier lo pide como fundamental; Astra lo pone en P2 si no hay garantías. Lo subo a P1 con sus garantías:
   - Lenguaje natural → intención estructurada → selecciones reales del catálogo → borrador editable que el usuario revisa y coloca él mismo.
   - Responde reglas («¿qué pasa si Costa no juega?») citando la regla, y encuentra información («¿cuándo juega Northbridge?», «mercados de córners»).
   - Nunca recomienda, nunca sugiere stakes, nunca «recupera» pérdidas. Ante frases de persecución de pérdidas muestra límites y ayuda.
   - No funciona durante una pausa o una autoexclusión, salvo para ayuda.
   - Motor determinista en local, rotulado como prototipo: sin claves, sin red y sin fingir un modelo real. *(L)*
8. **Social fino.**
   - Liga del Predictor (gratuito): clasificación por aciertos entre amigos ficticios y global, opcional, perfil ocultable, sin rachas ni ganancias.
   - Compartir una selección o un Bet Builder sin importes y copiar la de un amigo.
   - «Ganadores del Predictor» (premios de un juego gratuito, rotulados como ficticios) en lugar del feed de grandes premios que Javier mencionaba: Astra y yo lo desaconsejamos por glamurizar ganancias.
   - El chat abierto queda fuera (moderación grande). Como mucho, reacciones predefinidas por partido. *(M–L)*
9. **Completar con coherencia** una competición de fútbol (jornadas, resultados, tabla y ganador) y un torneo de tenis (cuadro con rondas). Mismos jugadores en plantilla, mercados, búsqueda y estadísticas. *(L)*

## P2 · Acabado de producto

10. **Más deportes** con profundidad mínima: carreras de caballos (racecard + each-way, lo más británico), golf (outrights), cricket, rugby, dardos, snooker, F1, NFL, hockey hielo y esports. *(L)*
11. **Centro de notificaciones:** apuesta liquidada, gol en tu partido, recompensa, límite disponible. **Formato fraccional/decimal** (el estándar en GB es fraccional). **Cash Out parcial.** *(M)*
12. **Búsqueda:** tolerancia a errores, ampliar cada grupo, llevar al mercado exacto, estado Live y fechas. **Ayuda contextual** desde apuestas y movimientos. *(M)*
13. **Test con usuarios** (TEST-PLAN ampliado: descubrir un mercado, entender el coste de un sistema, convertir sin perder el stake) y **revisión manual de accesibilidad.** *(M)*

## No hacer

Chat abierto, rankings de ganancias o de volumen, feed de grandes premios, actividad o popularidad inventadas presentadas como reales, IA que sugiera stakes o «apuestas seguras», ni ampliar a todos los deportes antes de cerrar las reglas. Tampoco copiar la densidad comercial de un operador si destruye la claridad que hace reconocible a Ternside.

## Estado a 03-11-2026 (local, sin commit)

| Punto | Estado |
| --- | --- |
| P0-1 Sistemas | ✅ Liquidación por línea en el reducer, detalle de líneas en la apuesta, unitario × líneas antes y en la revisión, aviso si el sistema deja de existir, escena «System bet settled» y tests |
| P0-2 Directo coherente | ✅ `liveMarketsAt`: mercados en directo derivados del mismo estado en cada tick, suspensión ligada al cambio de cuota y aceptación de cambio en cualquier mercado en directo. football-01 incluido. Tests |
| P0-3 Bet Builder unificado | ✅ Pestaña Bet Builder en todo partido de fútbol prepartido, conversión con detalle (qué entra, qué se queda, stakes borrados) y «imposible» separado de «no cotizable» |
| P0-4 Contrato | ✅ [RULES-GB-01-REV-0.5.md](RULES-GB-01-REV-0.5.md), pendiente de que Astra lo fusione |
| P1-5 Cupón | ✅ Deporte y competición: filtro por día y selector de mercado por columnas, directo incluido |
| P1-6 Dashboard | ✅ My Bets → Overview: neto, apostado, devuelto, curva, por mes, por deporte, por tipo y depósitos/retiradas; fecha de liquidación, tabla accesible y ocultar importes |
| P1-7 Asistente | ✅ «Ask Ternside»: construye apuestas desde una frase, explica reglas, encuentra partidos, no da tips y prioriza la ayuda ante la persecución de pérdidas |
| P1-8 Social | ✅ Community: liga del Predictor (amigos y global, opcional), ganadores del Predictor, picks compartidos sin importes, compartir desde la apuesta y «From your friends» en For you |
| P1-9 Coherencia de competiciones | ✅ Temporada simulada jornada a jornada: la tabla, la forma y la pestaña Results salen de los mismos partidos, con la puntuación de cada deporte. Torneo de tenis con cuadro por rondas |
| P2-10 Más deportes | ✅ Carreras de caballos (3 reuniones, 14 carreras, sedas, forma, peso, rating, resultados de la tarde y each way con términos por carrera), golf (ganador each way, top 5/10/20, líder de la primera ronda, two-balls), dardos, hockey hielo, rugby y críquet con mercados propios. Snooker, F1, NFL y esports quedan fuera para no diluir |
| P2-11 Notificaciones, fraccional, Cash Out parcial | ✅ Campana con apuestas liquidadas, en juego, free bets, partidos de tus equipos y límite listo (nunca ofertas). Cuotas 5/4 o 2.25 en Account. Cash Out del 25, 50 o 75 % dejando al menos £1 en juego |
| P2-12 Búsqueda | ✅ Tolera errores, muestra «Show all» por grupo, lleva al mercado exacto (`?find=`) y encuentra carreras, caballos, jockeys y golfistas. El asistente explica each way y dead heat |
| P2-13 Test con usuarios y revisión manual de accesibilidad | ⏳ Pendiente (necesita personas) |
| Móvil | ✅ Revisión de Astra (P1 y P2 resueltos) y barrido propio a 390 y 320 px en 21 rutas: sin desbordes horizontales. Cabecera ajustada a 320 px (en el móvil, Account se abre desde la barra inferior) |

Pruebas en este estado: 174 tests en Vitest, 59/59 comprobaciones de navegador (`scripts/verify.mjs`) y axe sin incidencias en 27 rutas (automático, no una auditoría manual).

## Orden de trabajo en local

P0-1 → P0-3 → P0-2 → P0-4 → P1-6 (terminar Overview) → P1-5 → P1-7 → P1-8 → P1-9 → P2. Al final: tests, `verify.mjs`, axe, capturas y un resumen para que Javier revise antes de un único push.

**Decisiones abiertas para Javier**
- Grandes premios: ¿aceptas «Ganadores del Predictor» en lugar de premios con dinero?
- Chat: ¿basta con reacciones por partido o quieres un chat moderado más adelante?
- Acumulador hasta 8 selecciones (necesario para el Goliath): ¿lo mantenemos?

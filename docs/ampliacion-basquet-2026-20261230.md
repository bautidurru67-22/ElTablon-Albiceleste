# Ampliación de fichas de básquet del 30/12/2026

Alcance: El Tablón Albiceleste; Racing Deportes solo en lectura, sin cambios. Fechas de 2026, eventos finalizados no duplicados en ida_beta_events. Se conciliaron competición, día, equipos, marcador y fuente; siete alias públicos de Liga de Desarrollo se asociaron por URL oficial, fecha, competición y resultado exactos. No se añadieron partidos duplicados.

| Liga | Finalizados | Con evidencia | Datos individuales de ambos equipos | Parciales | Nuevas |
|---|---:|---:|---:|---:|---:|
| Liga Argentina | 606 | 605 | 503 | 443 | 4 |
| Liga Nacional | 370 | 369 | 341 | 245 | 1 |
| Liga Federal | 885 | 210 | 207 | 201 | 210 |
| Liga Femenina | 114 | 114 | 113 | 108 | 114 |
| Liga de Desarrollo | 21 | 21 | 20 | 19 | 21 |
| Total | 1996 | 1319 | 1184 | 1016 | 350 |

350 fichas nuevas, 344 con datos individuales de ambos equipos; 333 con parciales de todos los períodos; 7.933 apariciones de jugadores, de las cuales 7.888 contienen identificador oficial y nombre completo. No equivale a deportistas únicos. 8 apariciones con tiros no conciliados quedaron sin esos valores. Las dos síntesis de prensa contienen quintetos y puntos, no dorsales ni minutos; no se confunden con una planilla oficial completa.

Se preservan cinco fichas con información parcial de las tres competiciones nuevas: 6002 (Liga Desarrollo), 5931 (Liga Femenina), 6705 y 6736 (Liga Federal), cuyos datos de un equipo no conciliaron; 6903 (Regatas–River) tiene resultado definitivo y parciales confirmados por la CAB, pero la planilla oficial marca En Curso. Se mantiene el resultado oficial final sin transcribir el boxscore discrepante. La ficha Atenas–Argentino del 4/5 solo aporta parciales oficiales. El Talar–La Unión y Centenario–Unión tienen síntesis periodística; Centenario terminó el 10/3 tras suspensión por corte de luz.

La ampliación se divide por hash en 16 archivos para el frontend, con validación de identidad, resultado, quinteto, puntos, tiros y parciales. El importador reutiliza las fuentes públicas autorizadas de CAB/AdC, limita consultas, detiene ante denegación/rate limit y deja evidencia en JSONL. Se actualiza recovered_card_2026 dentro de los registros existentes mediante guardas de ID, competición, fecha y resultado exactos.

Pendientes prioritarios: 675 Liga Federal sin ficha adicional; las dos fichas sin evidencia adicional de LNB/LA y las planillas incompletas; Liga Federal restantes por grupos. No se completan ausencias con datos supuestos.

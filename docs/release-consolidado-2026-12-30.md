# Cierre consolidado 2026 y preparación 2027
Fecha de auditoría: 30 de diciembre de 2026. Proyecto El Tablón Albiceleste exclusivamente.

## Punto de partida
- El último despliegue READY de producción correspondía a `252445db64918c211bcadb032f86a16e2f3efa12`. La punta de main era `f5d85f36a6a39e287a6f104ecf533ecb49690d27`: un commit por delante. Incorpora enlaces de las 52 fechas GEBA y normalización de alias en búsqueda.
- El historial de main incluye 6.571 inscripciones V4, perfiles compartibles, conciliación de 42 grupos de alias y la rama de 530 planillas históricas de básquet (el prebuild verifica el mínimo, identidad, quintetos, marcador y parciales). La cantidad de inscripciones no equivale a personas únicas.
- Supabase: 14.439 filas beta, 720 eventos canónicos, 125 perfiles públicos verificados, 0 entradas en las tablas canónicas de planteles y formaciones. Hay 24 filas beta marcadas como duplicadas (no se eliminan en esta actualización). En ida_private.phase2_records_2027: 48.765 observaciones documentales, no eventos únicos. No se modificó Supabase ni Racing Deportes.
- Vercel: equipo Hobby, proyecto eltablon-albiceleste. No utilizar planes pagos.

## Cambios de código de esta entrega
- Ficha de partido universal: marcador principal, escudos, estado explícito, hora argentina, cobertura registrada por apartado, acciones de compartir, acceso a fuentes y recuperación tras fallos de carga.
- Misma semántica de estados en archivo y HOY; marcador en vivo o suspendido no se clasifica como partido finalizado. Los horarios desconocidos quedan al final de su fecha.
- Historial de enfrentamientos con alias de club ya conciliados (sin coincidencia difusa).
- Planillas oficiales de básquet separadas en 16 bloques generados por hash, con comprobación de conteo; los archivos históricos mantienen las comprobaciones existentes. No se cambian datos originales.
- Fichas desplegables: distinguir contextos de homónimos; no sumar estadísticas si hay múltiples identidades. Corrección de tipos y objetivo ECMAScript moderno, reactivando el control TypeScript en build.

## Pendientes de cobertura
1. Llevar planillas completas (local y visitante) al modelo canónico, priorizando Liga Nacional/Liga Argentina; validar cada partido antes de incorporarlo.
2. Completar rugby Primera A (incluida Reserva), vóley, fútbol, futsal, hockey y handball, con nóminas, titulares, suplentes y estadísticas cotejadas por competencia, temporada y fecha.
3. Conciliar las observaciones privadas contra los eventos existentes, incluyendo los candidatos de fútbol, rugby, polo y tenis; no hacer publicación masiva sin identidad ni evidencia revisada.
4. Extender perfiles públicos, fotos con derechos y fuentes, estadísticas individuales y enlaces por contexto; luego tenis, pádel, boxeo, golf, polo y motor.
5. Revisar logos ausentes/alternativos, cobertura femenina y juvenil, y fixtures 2027. Olímpicos permanece en desarrollo.
6. Corregir la actualización de la fuente en vivo (la página indicaba fuente no actualizada al revisar). El archivo sigue disponible; no se inventan marcadores ni minutos.

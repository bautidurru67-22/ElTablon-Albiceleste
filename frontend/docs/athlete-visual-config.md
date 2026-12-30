# Configuración visual de fichas — El Tablón Albiceleste

La tabla `public.ida_athlete_visual_config` tiene una única fila, `scope=athlete-results`. Los visitantes sólo pueden consultarla; las ediciones se realizan desde SQL Editor de Supabase con permisos administrativos. No usar claves de servicio en el frontend. El perfil consulta la configuración al abrirse y al volver a la pestaña (máximo una consulta por 30 segundos). Si no responde, mantiene la última configuración válida o los valores locales.

Después de publicar por primera vez este frontend, los cambios permitidos no requieren un nuevo despliegue.

| Campo | Valores |
|---|---|
| theme | celeste, azul, grafito |
| density | compact, comfortable |
| desktop_layout | grid, list |
| sort_order | oldest, newest (partidos documentados) |
| default_filter | confirmed, all (partidos documentados) |
| crest_size | 20–36 |
| score_size | 18–30 |
| card_radius | 4–20 |
| show_crests, show_competition, show_outcome | booleanos (partidos documentados) |

Ejemplo (no ejecutado):

```sql
update public.ida_athlete_visual_config
set theme='azul', density='comfortable', score_size=24
where scope='athlete-results';
```

La disposición y espaciado también se aplican a los listados genéricos de eventos del perfil; marcador, escudos, filtros y orden sólo a las tarjetas documentadas. Los campos deportivos, la confirmación individual y las fuentes nunca se modifican mediante esta tabla. No se permite CSS/HTML/JS arbitrario.

Para verificar permisos:
```sql
select has_table_privilege('anon','public.ida_athlete_visual_config','select'),
       has_table_privilege('anon','public.ida_athlete_visual_config','update');
```

Prueba local: `node --experimental-strip-types frontend/scripts/test-athlete-visual-config.mjs`.

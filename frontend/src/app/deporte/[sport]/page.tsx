import Link from 'next/link'
import {redirect} from 'next/navigation'
import { api } from '@/lib/api'
import AutoRefresh from '@/components/AutoRefresh'
import styles from './deporte.module.css'

export const revalidate = 60
export const dynamic = 'force-dynamic'

const COMPETITIONS: Record<
  string,
  Array<{ slug: string; label: string }>
> = {
  futbol: [
    {
      slug: 'liga-profesional-argentina',
      label: 'Liga Profesional',
    },
  ],

  basquet: [
    {
      slug: 'liga-nacional',
      label: 'Liga Nacional',
    },
    {
      slug: 'liga-argentina',
      label: 'Liga Argentina',
    },
    {
      slug: 'liga-federal',
      label: 'Liga Federal',
    },
  ],
}

function statusLabel(status: string | undefined) {
  switch (status) {
    case 'en_vivo':
      return 'EN VIVO'

    case 'finalizado':
      return 'FINALIZADO'

    default:
      return 'PROGRAMADO'
  }
}

export default async function Page({
  params,
  searchParams,
}: {
  params: { sport: string }
  searchParams?: {
    comp?: string
    tab?: string
  }
}) {
  const sport = params.sport
  if (sport === 'olimpicos') redirect('/olimpicos')

  const competitions = COMPETITIONS[sport] || []

  const activeComp =
    searchParams?.comp || competitions[0]?.slug

  const activeTab =
    searchParams?.tab || 'fixture'

  const data = await api.competitions.overview(
    sport,
    activeComp
  )

  const fixtures = data.fixtures || []

  const standings = data.standings || []

  return (
    <div className={styles.page}>

      <AutoRefresh seconds={60} />

      <h1 className={styles.sportTitle}>
        {sport === 'basquet'
          ? 'Básquet Argentino'
          : 'Fútbol Argentino'}
      </h1>

      <div className={styles.compTabs}>
        {competitions.map((comp) => (
          <Link
            key={comp.slug}
            href={`/deporte/${sport}?comp=${comp.slug}`}
            className={
              activeComp === comp.slug
                ? styles.compTabActive
                : styles.compTab
            }
          >
            {comp.label}
          </Link>
        ))}
      </div>

      <div className={styles.compTabs}>
        <Link
          href={`/deporte/${sport}?comp=${activeComp}&tab=fixture`}
          className={
            activeTab === 'fixture'
              ? styles.compTabActive
              : styles.compTab
          }
        >
          Fixture
        </Link>

        <Link
          href={`/deporte/${sport}?comp=${activeComp}&tab=tabla`}
          className={
            activeTab === 'tabla'
              ? styles.compTabActive
              : styles.compTab
          }
        >
          Tabla
        </Link>
      </div>

      <p className={styles.sportSubtitle}>
        Fuente:{' '}
        {data.source_used || 'laliganacional'} ·
        Actualizado:{' '}
        {new Date(
          data.updated_at
        ).toLocaleString('es-AR')}
      </p>

      <div className={styles.layout}>

        <section className={styles.section}>

          {activeTab === 'fixture' &&
            fixtures.map((f: any) => (
              <div
                key={f.id}
                className={styles.matchTableRow}
              >

                <span>
                  {f.datetime_arg
                    ? new Date(
                        f.datetime_arg
                      ).toLocaleString('es-AR')
                    : 'Sin horario'}
                </span>

                <span>
                  {f.home_team}{' '}
                  {f.home_score ?? ''}

                  {' - '}

                  {f.away_score ?? ''}{' '}

                  {f.away_team}
                </span>

                <span>
                  {statusLabel(f.status)}
                </span>
              </div>
            ))}

          {activeTab === 'tabla' &&
            standings.map((row: any) => (
              <div
                key={row.team_name}
                className={styles.compRow}
              >

                <span>
                  {row.position}.{' '}
                  {row.team_name}
                </span>

                <span>
                  PJ {row.played ?? '-'} ·
                  PG {row.won ?? '-'} ·
                  PP {row.lost ?? '-'}
                </span>

              </div>
            ))}

        </section>

      </div>

    </div>
  )
}


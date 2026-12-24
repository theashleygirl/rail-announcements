import Layout from '@components/Layout'
import NavBar from '@components/NavBar'
import Disclaimers from '@components/Disclaimers'
import CardLink from '@components/CardLink'
import SavedAnnouncementLoader from '@components/SavedAnnouncementLoader'

import RailSymbol from '@assets/rail-symbol-2/white-on-red-inset.svg'
import MegaphoneIcon from 'mdi-react/MegaphoneOutlineIcon'

import Link from 'next/link'
import Breakpoints from '@data/breakpoints'
import { SystemGroups } from '@data/systemList'
import { Fragment } from 'react'

function Badge({ background, children }: { background: string; children: React.ReactNode }) {
  return (
    <span
      css={{
        textTransform: 'uppercase',
        display: 'inline-block',
        padding: '3px 6px',
        paddingTop: 5,
        borderRadius: 4,
        background,
        fontSize: '0.75em',
        lineHeight: 1,
        transform: 'translateY(-2px)',
        marginRight: 8,
      }}
    >
      {children}
    </span>
  )
}

export default function IndexPage() {
  return (
    <Layout description="Generate station and on-train announcements for the UK rail network using real audio recordings. Covers rolling stock from Avanti, First Great Western, LNER, Merseyrail, Northern, Thameslink, TfL, Transport for Wales, and West Midlands Trains, plus station systems from Amey/KeTech and ScotRail.">
      <SavedAnnouncementLoader />

      <header>
        <h1
          css={{
            fontSize: '2rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <img
            alt=""
            role="presentation"
            css={{
              height: 64,
              width: 64,
              marginRight: 16,
              marginTop: -3,
            }}
            src={RailSymbol}
          />
          <span>Rail announcements</span>
        </h1>
      </header>

      <NavBar />

      <main>
        <aside
          css={{
            display: 'flex',
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            textAlign: 'center',
            padding: 24,
            background: 'hsl(204 50% 85% / 1)',
            gap: 16,
            marginTop: 32,
            [Breakpoints.upTo.tablet]: {
              flexDirection: 'column',
              justifyContent: 'center',
            },
          }}
        >
          Listen to real-time train announcements for almost any UK station
          <Link className="button" href="/amey-live-train-announcements">
            <span className="buttonLabel">
              <MegaphoneIcon />
              Yes please!
            </span>
          </Link>
        </aside>

        <div css={{ maxWidth: 800, margin: '64px auto' }}>
          <h2 css={{ margin: '32px 12px', fontSize: '1.25em' }}>Select a system</h2>

          {SystemGroups.map(group => (
            <Fragment key={group.groupTitle}>
              <h3 css={{ margin: '24px 12px' }}>{group.groupTitle}</h3>

              <ul css={{ padding: 0, margin: 0, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 16 }}>
                {group.systems.map(system => (
                  <li key={system.url}>
                    <CardLink
                      to={system.url}
                      title={
                        <>
                          {system.new && <Badge background="hsl(204 50% 85% / 1)">New!</Badge>}
                          {system.beta && <Badge background="hsl(36 80% 85% / 1)">Beta</Badge>}
                          {system.flag && (
                            <img
                              src={system.flag}
                              alt={`${system.country} flag`}
                              width={22}
                              height={22}
                              css={{ verticalAlign: '-4px', marginRight: 8, borderRadius: 3 }}
                            />
                          )}
                          {system.title}
                        </>
                      }
                    />
                  </li>
                ))}
              </ul>
            </Fragment>
          ))}
        </div>
      </main>

      <Disclaimers
        customDisclaimers={[
          <p key="atos">
            Files relating to the Atos Worldline system have been removed from this site. <Link href="/atos-worldline">Learn more</Link>
          </p>,
        ]}
      />
    </Layout>
  )
}

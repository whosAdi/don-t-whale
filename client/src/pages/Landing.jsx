import { Link } from 'react-router-dom'
import Button from '../components/ui/Button'
import Card from '../components/ui/Card'
import { useAuth } from '../context/useAuth'

const highlights = [
  {
    title: 'Pause before you purchase',
    description:
      'Keep an eye on your gaming spend and make room for the games you genuinely enjoy.',
  },
  {
    title: 'Get advice from players',
    description:
      'Share recommendations and hear real perspectives from a community that understands gaming.',
  },
  {
    title: 'Build healthier habits',
    description:
      'Set a budget, track your choices, and celebrate the games that are worth your time.',
  },
]

export default function Landing() {
  const { user, loading } = useAuth()

  return (
    <div>
      <section className="relative isolate overflow-hidden">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-20 sm:px-6 sm:py-28 lg:grid-cols-[1.2fr_0.8fr] lg:items-center lg:px-8">
          <div>
            <p className="mb-5 inline-flex items-center rounded-full border border-teal-300/20 bg-teal-400/10 px-3.5 py-1.5 text-sm font-medium text-teal-200 backdrop-blur-md">
              A healthier relationship with gaming spend
            </p>
            <h1 className="max-w-3xl text-4xl font-extrabold tracking-tight text-white sm:text-5xl lg:text-6xl">
              Love the games.
              <span className="block bg-gradient-to-r from-teal-300 to-cyan-300 bg-clip-text text-transparent">
                Keep your spending in play.
              </span>
            </h1>
            <p className="mt-6 max-w-2xl text-lg leading-8 text-slate-300">
              Don&apos;t Whale helps gamers make more mindful purchase decisions,
              track their budgets, and learn from each other.
            </p>
            <div
              className="mt-8 flex flex-col gap-3 sm:flex-row"
              aria-hidden={loading || undefined}
            >
              {loading ? (
                <>
                  <Button disabled className="min-h-12 px-6">
                    Get started
                  </Button>
                  <Button variant="secondary" disabled className="min-h-12 px-6">
                    I already have an account
                  </Button>
                </>
              ) : user ? (
                <>
                  <Button as={Link} to="/home" className="min-h-12 px-6">
                    Go to my space
                  </Button>
                  <Button
                    as={Link}
                    to={`/users/${encodeURIComponent(user.username)}`}
                    variant="secondary"
                    className="min-h-12 px-6"
                  >
                    View my profile
                  </Button>
                </>
              ) : (
                <>
                  <Button as={Link} to="/register" className="min-h-12 px-6">
                    Get started
                  </Button>
                  <Button
                    as={Link}
                    to="/login"
                    variant="secondary"
                    className="min-h-12 px-6"
                  >
                    I already have an account
                  </Button>
                </>
              )}
            </div>
            <p className="mt-4 text-sm text-slate-500">
              Your hobby should fit your life—not the other way around.
            </p>
          </div>

          <Card className="relative overflow-hidden p-6 sm:p-8">
            <div
              aria-hidden="true"
              className="absolute -right-12 -top-12 size-40 rounded-full bg-teal-400/10 blur-2xl"
            />
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-teal-300">
              The mindful player&apos;s loop
            </p>
            <ol className="mt-6 space-y-5">
              {[
                ['01', 'Set a limit', 'Decide what feels comfortable for you.'],
                ['02', 'Check the value', 'Get perspective before hitting purchase.'],
                ['03', 'Reflect and enjoy', 'Learn from your choices without judgment.'],
              ].map(([number, title, description]) => (
                <li key={number} className="flex gap-4">
                  <span className="grid size-9 shrink-0 place-items-center rounded-xl border border-teal-300/20 bg-teal-400/10 text-sm font-bold text-teal-200">
                    {number}
                  </span>
                  <div>
                    <h2 className="font-semibold text-white">{title}</h2>
                    <p className="mt-1 text-sm leading-6 text-slate-400">
                      {description}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </Card>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-teal-300">
            Play on your terms
          </p>
          <h2 className="mt-3 text-3xl font-bold tracking-tight text-white">
            A little awareness goes a long way.
          </h2>
          <p className="mt-3 leading-7 text-slate-400">
            Make thoughtful choices without losing the fun, excitement, and
            community that make games worth playing.
          </p>
        </div>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {highlights.map((highlight) => (
            <Card key={highlight.title} className="p-6">
              <span
                aria-hidden="true"
                className="mb-4 block size-2 rounded-full bg-teal-300 shadow-[0_0_16px_rgba(94,234,212,0.65)]"
              />
              <h3 className="text-lg font-semibold text-white">{highlight.title}</h3>
              <p className="mt-2 text-sm leading-6 text-slate-400">
                {highlight.description}
              </p>
            </Card>
          ))}
        </div>
      </section>
    </div>
  )
}

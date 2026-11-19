import { Link } from 'react-router-dom'
import Button from '../components/ui/Button'
import Card from '../components/ui/Card'

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-2xl flex-col items-center px-4 py-20 sm:px-6">
      <Card className="w-full p-8 text-center sm:p-12">
        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-teal-300">
          404
        </p>
        <h1 className="mt-3 text-3xl font-bold text-white">
          This page isn&apos;t in the game.
        </h1>
        <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-slate-400">
          The link may be broken or the page may have moved. Let&apos;s get you
          back on track.
        </p>
        <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
          <Button as={Link} to="/">
            Back to Discover
          </Button>
          <Button as={Link} to="/login" variant="secondary">
            Log in
          </Button>
        </div>
      </Card>
    </div>
  )
}

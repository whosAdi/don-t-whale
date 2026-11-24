import { Link } from 'react-router-dom'
import Button from '../components/ui/Button'
import Card from '../components/ui/Card'
import { useAuth } from '../context/useAuth'

const steps = [
  ['01', 'Set your limit', 'Choose a monthly amount that works for you.'],
  ['02', 'See every purchase', 'Games, items, and subscriptions in one place.'],
  ['03', 'Ask before you buy', 'Buy, wait, or save with community insight.'],
]

export default function Landing() {
  const { user, loading } = useAuth()

  return (
    <>
    <div className="mx-auto w-full max-w-[390px] px-6 pb-8 pt-7 md:hidden">
      <h1 className="font-display text-[28px] font-bold leading-tight text-slate-50">Think before you whale.</h1>
      <p className="mt-5 max-w-[300px] text-base leading-5 text-slate-400">Enjoy the games you love. Keep your money goals in the picture.</p>
      <Button as={Link} to={user ? '/home' : '/register'} disabled={loading} className="mt-5 h-[100px] min-w-[118px]">Get started</Button>
      <Card as="section" className="mt-5 p-[18px]">
        <h2 className="text-xl font-bold text-slate-50">A calmer way to spend</h2>
        <div className="mt-4 space-y-4 text-sm text-slate-100">
          <p>01&nbsp; Set a budget that feels right</p>
          <p>02&nbsp; Track purchases, without guilt</p>
          <p>03&nbsp; Ask the community before you buy</p>
        </div>
      </Card>
      <Card as="section" className="mt-5 p-[18px]">
        <h2 className="text-lg font-bold text-slate-50">Worth the launch price?</h2>
        <p className="mt-4 text-[13px] text-slate-400">36 players weighed in • 58% say wait</p>
        <p className="mt-4 text-xs font-semibold text-sky-400">BUY 18% &nbsp; WAIT 58% &nbsp; SAVE 24%</p>
      </Card>
    </div>
    <div className="mx-auto hidden w-full max-w-[1440px] px-6 pb-16 pt-12 sm:px-10 md:block lg:px-20 lg:pt-14">
      <div className="max-w-4xl">
        <h1 className="text-[32px] font-bold leading-tight text-slate-50 sm:text-[40px]">
          Love games. Spend intentionally.
        </h1>
        <p className="mt-2 text-base text-slate-400">
          A better way to enjoy what you play, with a little help from your community.
        </p>
      </div>

      <div className="mt-8 flex flex-wrap items-center gap-5">
        <Button as={Link} to={user ? '/home' : '/register'} disabled={loading} className="min-h-12">
          Get started
        </Button>
        <a href="#how-it-works" className="inline-flex min-h-11 items-center text-sm font-semibold text-teal-300 hover:text-teal-200">
          See how it works
        </a>
      </div>

      <section id="how-it-works" aria-label="How it works" className="mt-8 grid gap-6 md:grid-cols-3">
        {steps.map(([number, title, description]) => (
          <Card key={number} className="min-h-36 p-6">
            <p className="text-[13px] font-bold text-teal-300">{number}</p>
            <h2 className="mt-4 text-[22px] font-bold leading-tight text-slate-50">{title}</h2>
            <p className="mt-4 text-sm text-slate-400">{description}</p>
          </Card>
        ))}
      </section>

      <Card as="section" className="mt-8 p-6">
        <p className="text-xs font-bold text-teal-300">THIS WEEK IN THE COMMUNITY</p>
        <h2 className="mt-4 text-2xl font-bold text-slate-50">Should I buy the new expansion?</h2>
        <p className="mt-4 text-sm text-sky-400">72 player votes • 58% say wait</p>
      </Card>
    </div>
    </>
  )
}

import { Link } from 'react-router-dom'
import Button from '../components/ui/Button'
import Card from '../components/ui/Card'
import { useAuth } from '../context/useAuth'

const steps = [
  ['01', 'Set your limit', 'Choose a monthly amount that works for you.'],
  ['02', 'See every purchase', 'Games, items, and subscriptions in one place.'],
  ['03', 'Ask before you buy', 'Buy, wait, or save with community insight.'],
]

const gameArt = [
  ['VALORANT', 'https://cmsassets.rgpub.io/sanity/images/dsfx7636/news_live/8f0df8efd5b986039cd37a4d5f3bf31b815d0c54-3840x2160.jpg'],
  ['ELDEN RING', 'https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/1245620/header.jpg'],
  ['Stardew Valley', 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/413150/header.jpg'],
]

export default function Landing() {
  const { user, loading } = useAuth()

  return (
    <div className="landing-page relative isolate w-full flex-1 overflow-hidden">
    <div className="landing-enter relative z-10 mx-auto w-full max-w-[390px] px-6 pb-8 pt-7 md:hidden">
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
    </div>
    <div className="landing-desktop relative z-10 mx-auto hidden w-full md:grid">
      <section className="landing-hero">
        <div className="landing-hero-copy">
          <p className="landing-enter mb-6 inline-flex rounded-full border border-teal-400/20 bg-teal-400/10 px-3 py-1.5 text-xs font-semibold text-teal-200">Your gaming money, in perspective</p>
          <h1 className="landing-enter landing-delay-1 max-w-[860px] font-display text-[clamp(3.25rem,5vw,4.75rem)] font-bold leading-[1.08] tracking-[-0.045em] text-slate-50">
            <span className="block">Play what you love.</span>
            <span className="block">Spend on purpose.</span>
          </h1>
          <p className="landing-enter landing-delay-2 mt-7 max-w-xl text-lg leading-8 text-slate-300">Track what you spend, make room for what matters, and get a second opinion before your next purchase.</p>
          <div className="landing-enter landing-delay-3 mt-9 flex flex-wrap items-center gap-5">
            <Button as={Link} to={user ? '/home' : '/register'} disabled={loading} className="min-h-12">{user ? 'Go to dashboard' : 'Get started'}</Button>
            <a href="#how-it-works" className="inline-flex min-h-11 items-center text-sm font-semibold text-slate-200 hover:text-teal-300">See how it works <span aria-hidden="true" className="ml-2">↓</span></a>
          </div>
        </div>
        <div className="landing-hero-art" aria-label="Games enjoyed by the community">
          {gameArt.map(([title, src], index) => <figure className={`landing-game landing-game-${index + 1}`} key={title}>
            <img src={src} alt={`${title} game artwork`} loading="eager" decoding="async" />
            <figcaption>{title}</figcaption>
          </figure>)}
        </div>
      </section>

      <section id="how-it-works" aria-label="How it works" className="landing-how landing-enter landing-delay-4">
        <div><h2 className="font-bold text-white">A little more room to decide.</h2><p className="text-slate-400">Three simple habits that make gaming purchases feel more intentional.</p></div>
        <div className="landing-steps grid md:grid-cols-3">
          {steps.map(([number, title, description]) => (
            <Card key={number} className="landing-step-card">
              <p className="landing-step-number font-bold text-teal-300">{number}</p>
              <h3 className="font-bold leading-tight text-slate-50">{title}</h3>
              <p className="text-slate-400">{description}</p>
            </Card>
          ))}
        </div>
      </section>
    </div>
    </div>
  )
}

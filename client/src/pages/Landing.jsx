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
  ['PUBG: BATTLEGROUNDS', 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/578080/841ea38bc58cabb70aef65365cf50bc2d79329d9/header.jpg'],
  ['ELDEN RING', 'https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/1245620/header.jpg'],
  ['Stardew Valley', 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/413150/header.jpg'],
  ['Hades', 'https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/1145360/header.jpg'],
  ['Wuthering Waves', 'https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/3513350/e8eba9795ee09675873ba60232a7ddcc4f222ad9/header.jpg'],
  ['League of Legends', 'https://cmsassets.rgpub.io/sanity/images/dsfx7636/news_live/766c12872929d2835e829ef74b02bea44b251616-1919x1135.jpg'],
  ['Dota 2', 'https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/570/header.jpg'],
  ['Hollow Knight', 'https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/367520/header.jpg'],
  ['Terraria', 'https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/105600/header.jpg'],
  ['Slay the Spire', 'https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/646570/header.jpg'],
  ['Risk of Rain 2', 'https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/632360/header.jpg'],
]

export default function Landing() {
  const { user, loading } = useAuth()

  return (
    <div className="landing-page relative isolate w-full flex-1 overflow-hidden">
    <div className="landing-art-backdrop" aria-hidden="true">
      <div className="landing-art-grid">
        {gameArt.map(([title, src]) => <img key={title} src={src} alt="" loading="lazy" decoding="async" />)}
      </div>
    </div>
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
    <div className="relative z-10 mx-auto hidden w-full max-w-[1440px] px-6 pb-24 sm:px-10 md:block lg:px-20">
      <section className="flex min-h-[520px] items-center py-16 lg:py-24">
        <div className="max-w-[860px]">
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
      </section>

      <section id="how-it-works" aria-label="How it works" className="landing-enter landing-delay-4 scroll-mt-20 pt-14">
        <div className="max-w-2xl"><h2 className="text-4xl font-bold text-white">A little more room to decide.</h2><p className="mt-3 text-base leading-7 text-slate-400">Three simple habits that make gaming purchases feel more intentional.</p></div>
        <div className="mt-8 grid gap-5 md:grid-cols-3">
          {steps.map(([number, title, description]) => (
            <Card key={number} className="min-h-48 p-7">
              <p className="text-[13px] font-bold text-teal-300">{number}</p>
              <h3 className="mt-7 text-[22px] font-bold leading-tight text-slate-50">{title}</h3>
              <p className="mt-3 text-sm leading-6 text-slate-400">{description}</p>
            </Card>
          ))}
        </div>
      </section>
    </div>
    </div>
  )
}

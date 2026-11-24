import { Link } from 'react-router-dom'
import Button from '../components/ui/Button'
import Card from '../components/ui/Card'

export default function Forbidden() {
  return <div className="mx-auto w-full max-w-[1440px] px-6 pb-16 pt-12 sm:px-10 lg:px-20 lg:pt-14">
    <h1 className="text-[32px] font-bold text-white sm:text-[40px]">Not this area.</h1>
    <Card className="mt-6 max-w-xl p-6"><h2 className="text-xl font-bold">You don&apos;t have access to this page.</h2><p className="mt-4 text-slate-400">If this seems wrong, contact an administrator.</p><Button as={Link} to="/home" className="mt-5">Go home</Button></Card>
  </div>
}

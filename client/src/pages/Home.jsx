import { Link } from 'react-router-dom'
import Button from '../components/ui/Button'
import Card from '../components/ui/Card'
import { useAuth } from '../context/useAuth'

export default function Home() {
    const { user } = useAuth()
    return (
        <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
            <p className="text-sm font-semibold uppercase tracking-[0.16em] text-teal-300">
                Your space
            </p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight text-white">
                Welcome, {user.username}
            </h1>
            <p className="mt-2 text-slate-400">
                Your budget and expenses live here. Keep them honest, keep them fun.
            </p>
            <Card className="mt-6 max-w-xl p-5 sm:p-6">
                <h2 className="text-sm font-semibold text-slate-200">Quick actions</h2>
                <div className="mt-4 flex flex-wrap gap-3">
                    <Button as={Link} to="/budget">
                        Manage your budget
                    </Button>
                    <Button as={Link} to="/expenses" variant="secondary">
                        Track expenses
                    </Button>
                </div>
            </Card>
        </div>
    )
}

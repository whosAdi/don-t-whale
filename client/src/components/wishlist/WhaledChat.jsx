import { useEffect, useRef, useState } from 'react'
import { askWhaled } from '../../api/whaled'

const questions = [
  { key: 'why', text: 'What makes you want this item now?' },
  { key: 'when', text: 'When do you expect to use or play it?' },
  { key: 'tradeoff', text: 'What would you delay or give up to make room for it?' },
]

export default function WhaledChat({ item, onClose }) {
  const [answers, setAnswers] = useState({})
  const [step, setStep] = useState(0)
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const transcriptRef = useRef(null)
  const composerRef = useRef(null)

  useEffect(() => {
    if (transcriptRef.current) transcriptRef.current.scrollTop = transcriptRef.current.scrollHeight
  }, [step, busy, result, error])

  useEffect(() => {
    if (step < questions.length) composerRef.current?.focus()
  }, [step])

  const requestAdvice = async (completeAnswers) => {
    setBusy(true)
    setError('')
    try {
      setResult(await askWhaled(item, completeAnswers))
    } catch (requestError) {
      setError(requestError.message || 'Whaled could not respond. Try again.')
    } finally {
      setBusy(false)
    }
  }

  const sendAnswer = (event) => {
    event.preventDefault()
    const message = draft.trim()
    if (!message || message.length > 300 || busy || step >= questions.length) return
    const completeAnswers = { ...answers, [questions[step].key]: message }
    setAnswers(completeAnswers)
    setDraft('')
    const nextStep = step + 1
    setStep(nextStep)
    if (nextStep === questions.length) requestAdvice(completeAnswers)
  }

  const restart = () => {
    setAnswers({})
    setStep(0)
    setDraft('')
    setResult(null)
    setError('')
  }

  return (
    <aside className="whaled-chat" aria-label={`Whaled coaching chat about ${item.title}`}>
      <header className="whaled-chat-header">
        <span className="whaled-chat-avatar" aria-hidden="true">W</span>
        <div className="whaled-chat-heading">
          <strong>Whaled</strong>
          <span>Purchase pause coach · Gemini</span>
        </div>
        <button type="button" className="whaled-chat-close" onClick={onClose} aria-label="Close Whaled chat">×</button>
      </header>

      <div className="whaled-chat-subject">Thinking about <strong>{item.title}</strong></div>
      <p className="px-4 py-2 text-xs text-slate-500">Your answers and spending totals go to Gemini. Google may use free-tier content to improve its products.</p>

      <div ref={transcriptRef} className="whaled-chat-transcript" role="log" aria-live="polite" aria-relevant="additions">
        <div className="whaled-chat-row whaled-chat-row--coach">
          <span className="whaled-chat-bubble">Let’s pause for a moment. I’ll ask three quick questions, then look at the tradeoff with your budget and recent spending.</span>
        </div>
        {questions.map((question, index) => (
          index <= step && <div key={question.key}>
            <div className="whaled-chat-row whaled-chat-row--coach">
              <span className="whaled-chat-bubble">{question.text}</span>
            </div>
            {answers[question.key] && <div className="whaled-chat-row whaled-chat-row--member">
              <span className="whaled-chat-bubble">{answers[question.key]}</span>
            </div>}
          </div>
        ))}
        {step === questions.length && <div className="whaled-chat-row whaled-chat-row--coach">
          <span className="whaled-chat-bubble">Thanks. I’m weighing those answers with your budget and recent spending.</span>
        </div>}
        {busy && <div className="whaled-chat-row whaled-chat-row--coach" role="status">
          <span className="whaled-chat-bubble whaled-chat-thinking">Whaled is thinking<span aria-hidden="true">…</span></span>
        </div>}
        {error && <div className="whaled-chat-error" role="alert">
          <p>{error}</p>
          <button type="button" onClick={() => requestAdvice(answers)}>Try again</button>
        </div>}
        {result && <div className="whaled-chat-row whaled-chat-row--coach">
          <div className="whaled-chat-bubble whaled-chat-advice">
            <p>{result.reflection}</p>
            <strong>The tradeoff</strong>
            <p>{result.tradeoff}</p>
            <strong>A next step</strong>
            <p>{result.next_step}</p>
          </div>
        </div>}
      </div>

      {step < questions.length ? <form className="whaled-chat-composer" onSubmit={sendAnswer}>
        <label htmlFor="whaled-chat-answer" className="sr-only">Your answer to Whaled</label>
        <textarea
          ref={composerRef}
          id="whaled-chat-answer"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault()
              event.currentTarget.form.requestSubmit()
            }
          }}
          maxLength={300}
          rows={2}
          placeholder="Type your answer…"
        />
        <button type="submit" disabled={!draft.trim()} aria-label="Send answer">Send</button>
        <small>Question {step + 1} of {questions.length} · Enter to send</small>
      </form> : <div className="whaled-chat-complete">
        {result ? <button type="button" onClick={restart}>Start another reflection</button> : <span>{busy ? 'Your answer is on its way.' : 'Your answers are saved in this chat.'}</span>}
      </div>}
    </aside>
  )
}

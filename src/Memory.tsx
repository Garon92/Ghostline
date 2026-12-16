import { ChevronRight, Handshake, Mail, MessageSquareText, X } from 'lucide-react'
import type { Bot } from './game'
import { Avatar, time, useGame } from './ui'
import { dismiss, latest, memoryLabels, reconcile, relationText, sentiment, type Message } from './memories'
import './memory.css'

const signed = (n: number) => (n > 0 ? '+' + n : String(n))
const feeling = (n: number) => (n > 0 ? 'warm' : n < 0 ? 'cold' : 'neutral')
function Note({ message }: { message: Message }) {
  return (
    <article className="memory-note">
      <div>
        <time>{time(message.at)}</time>
        <span>{message.act === 'cover' ? 'Utajení záznamu' : memoryLabels[message.act]}</span>
        {!!message.change && <b data-feeling={feeling(message.change)}>Vztah {signed(message.change)}</b>}
      </div>
      <p>{message.text}</p>
    </article>
  )
}

export function Memory({ b }: { b: Bot }) {
  const { g, commit } = useGame()
  const thread = g.memories?.threads[b.id]
  const current = thread?.events[0]
  if (!thread || !current) return null
  const score = thread.score
  const favor = g.life?.favors[b.id] ?? 0
  return (
    <section className="person-memory" aria-label={'Zprávy od ' + b.name} data-feeling={feeling(score)}>
      <header>
        <MessageSquareText size={15} />
        <b>Vztah k tobě</b>
        <span>
          {relationText(g, b.id)} · {signed(score)}
        </span>
        <span
          className="memory-meter"
          role="meter"
          aria-label="Osobní vztah"
          aria-valuemin={-5}
          aria-valuemax={5}
          aria-valuenow={score}
        >
          {[-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5].map((i) => (
            <i
              key={i}
              data-active={i === 0 || (Math.sign(i) === Math.sign(score) && Math.abs(i) <= Math.abs(score))}
            />
          ))}
        </span>
      </header>
      <div className="memory-context">
        {score >= 3
          ? 'Přítel ti nepřebírá spoje. V týmu přidá +2 k síle.'
          : score <= -3
            ? 'Rival může jít po tvých spojích. Společný spoj zlepší vztah o 2.'
            : score === 2 && !thread.traded
              ? 'K přátelství chybí bod. Prvním společným obchodem ho získáš.'
              : 'Od +3 jste přátelé. Sdílení spoje přidá 2 body.'}
      </div>
      <Note message={current} />
      <details key={b.id}>
        <summary>
          <ChevronRight size={14} />
          {thread.events.length > 1 ? 'Starší zprávy · ' + (thread.events.length - 1) : 'Jak změnit vztah'}
        </summary>
        <div className="memory-older">
          {thread.events.slice(1).map((entry) => (
            <Note key={entry.seq} message={entry} />
          ))}
          <div className="memory-info">
            Vztah k tobě se pohybuje od −5 do +5. Záchrana signálu přidá 2 body, převzetí celého výnosu je
            ubere. Od −3 začíná rivalita.
          </div>
        </div>
      </details>
      {score < 0 && favor > 0 && (
        <div className="memory-peace">
          <button
            className="memory-amends"
            onClick={() => commit(reconcile(g, b.id, current.seq), 'Laskavost vyrovnána.')}
          >
            <Handshake size={16} /> Usmířit se · 1 laskavost
          </button>
          <small>
            Vztah {signed(score)} → {signed(Math.min(0, score + 2))}. Probíhající útok tím nezastavíš.
          </small>
        </div>
      )}
    </section>
  )
}

export function Whispers() {
  const { g, open, commit } = useGame()
  const msg = latest(g)
  if (!msg || g.memories?.dismissed === msg.seq || msg.at > g.time || g.time - msg.at >= 8) return null
  const b = g.bots.find((b) => b.id === msg.id)
  if (!b) return null
  function close() {
    dismiss(g, msg!.seq)
    commit(null)
  }
  return (
    <aside
      key={msg.seq}
      className="whispers"
      aria-label="Soukromá zpráva"
      data-feeling={feeling(sentiment(g, b.id))}
    >
      <button
        className="whisper-open"
        onClick={() => {
          close()
          open(b.id)
        }}
      >
        <Avatar id={b.id} />
        <span role="status" aria-atomic="true">
          <span className="whisper-id">
            <Mail size={14} /> {b.name}
            <small>{memoryLabels[msg.act]}</small>
            <ChevronRight size={15} />
          </span>
          <span className="whisper-text">{msg.text}</span>
        </span>
      </button>
      <button className="whisper-close" aria-label="Skrýt soukromou zprávu" onClick={close}>
        <X size={15} />
      </button>
    </aside>
  )
}

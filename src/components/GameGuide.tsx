import React, { useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { coverImage } from '../core/covers';
import { GUIDES } from '../core/guides';
import type { GameSpec } from '../core/gameCatalog';
import { SPRING_SHEET } from '../core/springs';
import { IconBook, IconClose } from './icons/Icons';
import { useEffects } from './Effects';
import '../styles/guide.css';

export function GameGuide({ game, onClose }: { game: GameSpec; onClose: () => void }) {
  const { goal, sections, quiz } = GUIDES[game.id];
  const [chapter, setChapter] = useState(0);
  const [answer, setAnswer] = useState<number | null>(null);
  const scrollTarget = useRef<number | null>(null);
  const page = useRef<HTMLDivElement>(null);
  const { enabled } = useEffects();
  const titles = [...sections.map(s => s.title), 'Проверьте себя'];
  const goTo = (i: number) => {
    const body = page.current;
    const target = body?.children[i] as HTMLElement | undefined;
    if (!target || !body) return;
    const top = i === 0 ? 0 : target.offsetTop - 12;
    // The last two headings may share the same final scroll position.
    scrollTarget.current = top >= body.scrollHeight - body.clientHeight ? i : null;
    setChapter(i);
    body.scrollTo({ top, behavior: enabled ? 'smooth' : 'instant' });
    body.focus({ preventScroll: true });
  };
  const trackReading = () => {
    const body = page.current;
    if (!body) return;
    const bottom = body.scrollHeight - body.scrollTop - body.clientHeight < 2;
    const passed = Array.from(body.children).filter(el => (el as HTMLElement).offsetTop <= body.scrollTop + 40);
    setChapter(bottom ? (scrollTarget.current ?? sections.length) : Math.max(0, passed.length - 1));
    if (bottom) scrollTarget.current = null;
  };

  return (
    <motion.div className="guide-overlay" onClick={onClose}
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: .18 }}>
      <motion.div role="dialog" aria-modal="true" aria-labelledby="guide-title" tabIndex={-1}
        className="apple-sheet guide" onClick={e => e.stopPropagation()}
        initial={{ opacity: 0, y: 30, scale: .95 }} animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 10, scale: .98, transition: { duration: .16 } }} transition={SPRING_SHEET}>
        <header className="guide-head">
          <div className="chapter-art" aria-hidden="true">
            <span className="cover-art" style={coverImage(game.id)}/>
          </div>
          <div>
            <span className="guide-kicker"><IconBook size={15} /> Как играть</span>
            <h2 className="font-display" id="guide-title">{game.title}</h2>
          </div>
          <button type="button" className="apple-btn" aria-label="Закрыть правила" onClick={onClose}>
            <IconClose size={18} />
          </button>
        </header>
        <div className="guide-layout">
          <nav aria-label="Разделы правил">
            {titles.map((title, i) => (
              <button key={title} aria-current={chapter === i ? 'location' : undefined}
                onClick={() => goTo(i)}><span>{i === sections.length ? '?' : '0' + (i + 1)}</span>{title}</button>
            ))}
          </nav>
          <div ref={page} className="guide-text" role="region" aria-label="Подробные правила"
            tabIndex={0} onScroll={trackReading}>
            {sections.map(({ title, lines }, i) => (
              <section key={title}>
                {i === 0 && <p className="guide-goal">{goal}</p>}
                <h3>{title}</h3>
                {lines.map(line => <p key={line}>{line}</p>)}
              </section>
            ))}
            <section className="guide-check">
              <h3>Проверьте себя</h3>
              <p>{quiz.question}</p>
              <div className="guide-options">
                {quiz.options.map((option, i) => (
                  <button className="apple-btn" key={option} aria-pressed={i === answer}
                    onClick={() => setAnswer(i)}>{option}</button>
                ))}
              </div>
              <div role="status" className="guide-feedback">
                {answer !== null && <><strong>{answer === quiz.correct ? 'Верно! ' : 'Попробуйте ещё. '}</strong>{quiz.why}</>}
              </div>
              <button className="guide-top" onClick={() => goTo(0)}>↑ К началу правил</button>
            </section>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}

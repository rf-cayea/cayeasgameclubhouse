import { useState } from 'react';
import { CardArtwork } from './CardArtwork';
import { GamePanel } from './GameChrome';
import { cardLabel } from '@/lib/hand-order';
import { bestArrangement, canDeclareBigGin, VARIANTS, type Card, type Variant } from '@/lib/rummy';
import { playTutorialStep, RUMMY_TUTORIALS, type RummyLesson, type TutorialMove } from '@/lib/rummy-tutorial';
import '@/styles/rummy-tutorial.css';

const variants: Variant[] = ['classic', 'gin', 'r500'];
const summaries: Record<Variant, string> = {
  classic: 'Make sets and runs, add to table melds, and empty your hand.',
  gin: 'Keep melds in your hand, count deadwood, and learn when to knock.',
  r500: 'Pick up several discards and score the cards you put on the table.',
};

export function RummyTutorial({ initialVariant, initialGinTarget, close, onPlay, onGin }: {
  initialVariant: Variant;
  initialGinTarget: number;
  close: () => void;
  onPlay: (variant: Variant, ginTarget: number) => void;
  onGin: (kind: 'gin' | 'big-gin') => void;
}) {
  const [ginTarget, setGinTarget] = useState(initialGinTarget);
  const [variant, setVariant] = useState(initialVariant);
  const [lessonIndex, setLessonIndex] = useState<number | null>(null);
  const [replay, setReplay] = useState(0);
  const lessons = RUMMY_TUTORIALS[variant];
  return <GamePanel title="Learn how to Play" className="rummy-learn-panel" close={close} closeLabel="Back to setup">
    <div className="rummy-learn" data-practicing={lessonIndex !== null}>
      {lessonIndex === null ? <>
        <p>Choose a game, then pick any lesson to play or replay.</p>
        <div className="rummy-learn-variants" role="group" aria-label="Choose a game to learn">
          {variants.map(option => <button key={option} type="button" aria-pressed={variant === option} onClick={() => setVariant(option)}>
            <strong>{VARIANTS[option].name}</strong>
            <span>{summaries[option]}</span>
          </button>)}
        </div>
        {variant === 'gin' && <fieldset className="rummy-learn-length"><legend>Gin match length</legend>
          <label><input type="radio" name="tutorial-gin-length" checked={ginTarget === 50} onChange={() => setGinTarget(50)}/> Quick Gin · 50 points</label>
          <label><input type="radio" name="tutorial-gin-length" checked={ginTarget === 100} onChange={() => setGinTarget(100)}/> Normal Gin · 100 points</label>
        </fieldset>}
        <div className="rummy-learn-chapters" aria-label={VARIANTS[variant].name + ' lessons'}>
          {lessons.map((lesson, index) => <button key={lesson.name} type="button" className={index === 0 ? 'btn-gold' : 'btn-ghost-gold'} onClick={() => setLessonIndex(index)}>{lesson.name}</button>)}
        </div>
        <p className="rummy-learn-note">Practice lessons are separate from matches and rewards.</p>
      </> : <PracticeLesson
        key={variant + '/' + lessonIndex + '/' + replay}
        lesson={lessons[lessonIndex]!}
        ginTarget={ginTarget}
        restart={() => setReplay(value => value + 1)}
        back={() => setLessonIndex(null)}
        next={lessonIndex + 1 < lessons.length ? () => setLessonIndex(lessonIndex + 1) : undefined}
        onPlay={() => onPlay(variant, ginTarget)}
        onGin={onGin}
      />}
    </div>
  </GamePanel>;
}

function PracticeLesson({ lesson, ginTarget, restart, back, next, onPlay, onGin }: {
  lesson: RummyLesson;
  ginTarget: number;
  restart: () => void;
  back: () => void;
  next?: () => void;
  onPlay: () => void;
  onGin: (kind: 'gin' | 'big-gin') => void;
}) {
  const [state, setState] = useState(() => lesson.start.variant === 'gin' ? {...lesson.start, target: ginTarget} : lesson.start);
  const [stepIndex, setStepIndex] = useState(0);
  const [selected, setSelected] = useState<Card[]>([]);
  const [hint, setHint] = useState(false);
  const [message, setMessage] = useState('');
  const step = lesson.steps[stepIndex];
  const checkCards = step?.move.t === 'check-set' || step?.move.t === 'check-deadwood';
  const findingDeadwood = step?.move.t === 'check-deadwood';
  const countingDeadwood = step?.move.t === 'count-deadwood';
  const completedSet = !step && lesson.steps.length === 1 && lesson.steps[0]?.move.t === 'meld';
  const gin = state.variant === 'gin';
  const hand = state.hands[0]!;
  const resultKind = state.roundResult?.announcement?.kind;
  const ginFinish = resultKind === 'gin' || resultKind === 'big-gin' ? resultKind : undefined;
  const single = selected.length === 1 ? selected[0] : undefined;
  const choosing = step && state.phase === 'play' && !countingDeadwood && step.move.t !== 'big-gin';
  const bigGinReady = step?.move.t === 'big-gin' && gin && canDeclareBigGin(hand);
  const deadwood = gin ? bestArrangement(single ? hand.filter(card => card !== single) : hand, 'gin').dw : 0;

  function act(move: TutorialMove) {
    if (!step) return;
    const result = playTutorialStep(state, step, move);
    if (!result) {
      setHint(true);
      setMessage('Try the move described above.');
      return;
    }
    const kind = result.roundResult?.announcement?.kind;
    if (kind === 'gin' || kind === 'big-gin') onGin(kind);
    setState(result);
    setSelected([]);
    setHint(false);
    setMessage('');
    setStepIndex(stepIndex + 1);
  }

  function select(card: Card) {
    setMessage('');
    setSelected(previous => previous.includes(card) ? previous.filter(item => item !== card) :
      gin && !checkCards ? [card] : [...previous, card]);
  }

  const discards = state.variant === 'r500' ? state.discard : state.discard.slice(-1);
  return <>
    <div className="rummy-learn-toolbar">
      <span>{VARIANTS[state.variant].name} · {lesson.name}</span>
      <div><button type="button" onClick={back}>All lessons</button><button type="button" onClick={restart}>Restart lesson</button></div>
    </div>
    <section className="rummy-learn-coach" aria-live="polite" aria-atomic="true">
      <p>{step ? `Move ${stepIndex + 1} of ${lesson.steps.length}` : 'Lesson complete'}</p>
      <h3 className={ginFinish ? 'rummy-gin-title' : undefined} data-call={ginFinish}>
        {step?.title ?? (ginFinish === 'big-gin' ? 'BIG GIN!' : ginFinish === 'gin' ? 'GIN!' : 'Practice complete')}
      </h3>
      <p>{step ? hint ? <><strong>{message || 'Hint'}</strong> {step.hint}</> : step.prompt : lesson.takeaway}</p>
      {completedSet && state.variant === 'r500' && <p>You put {state.laid[0]} points on the table with that set.</p>}
      {state.roundResult && <p>{state.roundResult.note} You earned {state.roundResult.points[0]} points this round. {gin && state.winner === 0 && `You reached the ${state.target}-point match target.`}</p>}
    </section>
    <progress className="rummy-learn-progress" aria-label="Lesson progress" value={stepIndex} max={lesson.steps.length} />
    <div className="rummy-learn-table" data-complete={!step} data-show-set={completedSet}>
      <div className="rummy-learn-piles" data-needed={Boolean(step && state.phase === 'draw')}>
        <button type="button" className="rummy-learn-pile" disabled={!step || state.phase !== 'draw' || state.opening === 'first'} onClick={() => act({t:'draw',from:'stock'})}>
          <CardArtwork back/><span>Draw from stock</span>
        </button>
        <div>
          <p className="rummy-learn-label">Discard pile{state.variant === 'r500' && discards.length > 1 ? ' · oldest first' : ''}</p>
          <div className="rummy-learn-card-row">
            {discards.map((card, index) => <button className="rummy-learn-card" type="button" key={card}
              aria-label={'Take ' + cardLabel(card)} disabled={!step || state.phase !== 'draw' || state.opening === 'stock'}
              onClick={() => act(state.variant === 'r500' ? {t:'draw',from:'discard',index} : {t:'draw',from:'discard'})}>
              <CardArtwork card={card}/>
            </button>)}
            {!discards.length && <span>Empty</span>}
          </div>
        </div>
      </div>
      {!gin && <div className="rummy-learn-melds" data-needed={step?.move.t === 'layoff' || step?.move.t === 'rummy' || !step}>
        <p className="rummy-learn-label">Table melds</p>
        {!state.melds.length && <p>Your melds will appear here.</p>}
        <div className="rummy-learn-meld-grid">{state.melds.map((meld, index) => <div key={index} className="rummy-learn-meld">
          <div className="rummy-learn-card-row">{meld.cards.map(({c}) => <CardArtwork key={c} card={c}/>)}</div>
          {choosing && <button className="btn-ghost-gold" type="button" disabled={!single} onClick={() => single && act({t:'layoff',card:single,meld:index})}>Add to meld</button>}
          {step && state.rummyClaim && <button className="btn-gold" type="button" onClick={() => act({t:'rummy',meld:index})}>Call Rummy</button>}
        </div>)}</div>
      </div>}
      <div className="rummy-learn-hand" data-needed={Boolean(step)}>
        <p className="rummy-learn-label">Your hand{gin && step && !checkCards && !countingDeadwood && ` · ${deadwood} deadwood${single ? ' after discard' : ''}`}</p>
        <div className="rummy-learn-card-row">{hand.map(card => <button className="rummy-learn-card" type="button" key={card} aria-label={cardLabel(card)}
          aria-pressed={selected.includes(card)} disabled={!choosing} onClick={() => select(card)}><CardArtwork card={card}/></button>)}</div>
        {!hand.length && <p>Your hand is empty.</p>}
      </div>
      {step && <div className="rummy-learn-actions">
        {state.opening === 'first' && <button type="button" className="btn-gold" onClick={() => act({t:'pass'})}>Pass upcard</button>}
        {step.pointChoices?.map(points => <button type="button" className="btn-ghost-gold" key={points} onClick={() => act({t:'count-deadwood',points})}>{points} points</button>)}
        {bigGinReady && <button type="button" className="btn-gold" onClick={() => act({t:'big-gin'})}>Declare Big Gin</button>}
        {choosing && (checkCards ? <button type="button" className="btn-gold" disabled={selected.length === 0}
          onClick={() => act({t:findingDeadwood ? 'check-deadwood' : 'check-set',cards:selected})}>{findingDeadwood ? 'Check deadwood' : 'Check set'}</button> : <>
          {!gin && <button type="button" className="btn-gold" disabled={selected.length < 3} onClick={() => act({t:'meld',cards:selected})}>Meld selected</button>}
          <button type="button" className="btn-ghost-gold" disabled={!single} onClick={() => single && act({t:'discard',card:single})}>Discard selected</button>
          {gin && <button type="button" className="btn-gold" disabled={!single || deadwood > 10} onClick={() => single && act({t:'discard',card:single,knock:true})}>{single && deadwood === 0 ? 'Go Gin' : 'Knock'}</button>}
        </>)}
        <button type="button" className="btn-ghost-gold" aria-expanded={hint} onClick={() => { setMessage(''); setHint(value => !value); }}>{hint ? 'Show instruction' : 'Show hint'}</button>
      </div>}
    </div>
    {!step && <div className="rummy-learn-actions rummy-learn-finish">
      {next && <button type="button" className="btn-gold" onClick={next}>Next lesson</button>}
      <button type="button" className={next ? 'btn-ghost-gold' : 'btn-gold'} onClick={onPlay}>Set up a match</button>
    </div>}
  </>;
}

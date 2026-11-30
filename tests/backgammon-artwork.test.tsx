import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { BackgammonBoard } from '../src/components/BackgammonArtwork';
import { legalBGMoves, newBackgammon } from '../src/lib/backgammon';

const players = [{ id: 'a', name: 'Gold', bot: false }, { id: 'b', name: 'Ivory', bot: false }];

it('marks all rendered checkers on playable points, and clears the marks when the dice are spent', () => {
  const state = { ...newBackgammon(players), phase: 'move' as const, remaining: [3, 5] };
  const legal = legalBGMoves(state);
  const sources = new Set(legal.map(move => move.from));
  expect(sources.size).toBeGreaterThan(1);
  const board = renderToStaticMarkup(<BackgammonBoard state={state} legal={legal}/>);
  const checkerCount = [...sources].reduce((count, point) => count + Math.min(5, Math.abs(state.board[point]!)), 0);
  expect(board.match(/data-movable="true"/g)).toHaveLength(checkerCount);
  expect(renderToStaticMarkup(<BackgammonBoard state={state}/>)).not.toContain('data-movable');
});

it.each([0, 1] as const)('highlights only the active bar for seat %s when re-entry is required', viewer => {
  const state = { ...newBackgammon(players), board: Array<number>(24).fill(0), bar: [1, 1], turn: viewer, phase: 'move' as const, remaining: [3, 5] };
  const legal = legalBGMoves(state);
  expect(legal.length).toBeGreaterThan(0);
  const board = renderToStaticMarkup(<BackgammonBoard state={state} viewer={viewer} legal={legal}/>);
  expect(board).toContain('Your bar: 1, movable');
  expect(board).toContain('Opponent bar: 1');
  expect(board.match(/data-movable="true"/g)).toHaveLength(1);
});

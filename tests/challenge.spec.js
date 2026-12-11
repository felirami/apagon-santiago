import { expect, test } from '@playwright/test';
import { challengeRules } from '../src/challenge.js';

const puzzle = { id: 2, source: [3, 1, 4, 2], target: [2, 4, 1, 3] };

test('swaps the rule after each sector without altering the raw circuit', () => {
  const rounds = [0, 1, 2, 3].map((completed) => challengeRules(puzzle, completed));
  expect(rounds.map(({ kind }) => kind)).toEqual(['match', 'shift', 'memory', 'sequence']);
  for (const rules of rounds.filter(({ kind }) => kind !== 'shift')) {
    expect(rules.target).toEqual(puzzle.target);
  }
  expect(puzzle.target).toEqual([2, 4, 1, 3]);
});

test('the displayed translation always leads to the original physical terminal', () => {
  for (const first of [1, 2, 3, 4]) {
    const circuit = { ...puzzle, source: [first, ...[1, 2, 3, 4].filter((symbol) => symbol !== first)] };
    const rules = challengeRules(circuit, 1);
    const legend = new Map(rules.legend);
    expect(new Set(legend.values()).size).toBe(4);
    for (const [source, translated] of rules.legend) {
      expect(translated).not.toBe(source);
      expect(rules.target.indexOf(translated)).toBe(circuit.target.indexOf(source));
    }
    expect(challengeRules(circuit, 1)).toEqual(rules);
  }
});

test('the sequence is a stable ordering of the physical source positions', () => {
  const first = challengeRules(puzzle, 3);
  expect([...first.sequence].sort()).toEqual([1, 2, 3, 4]);
  expect(challengeRules(puzzle, 3)).toEqual(first);
  expect(challengeRules(puzzle, 2).sequence).toEqual([]);
});

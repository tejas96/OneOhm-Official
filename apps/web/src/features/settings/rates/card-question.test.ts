import { describe, expect, it, vi } from 'vitest';
import { answerQuestion, type CardQuestion } from './card-question';

describe('the question before a rate card save', () => {
  const asked = () => {
    const answer = vi.fn<(save: boolean) => void>();
    const warnings = [{ code: 'zero_price', label: 'Rail', basis: '0/0' }] as const;
    return { warnings, at: 10_000, answer } satisfies CardQuestion;
  };

  it('takes no answer from a double click, not even one outside the dialog', () => {
    const question = asked();
    answerQuestion(question, true, 10_250);
    answerQuestion(question, false, 10_250);
    expect(question.answer).not.toHaveBeenCalled();
  });

  it('takes the answer of a person who had time to read', () => {
    const question = asked();
    answerQuestion(question, true, 11_500);
    expect(question.answer).toHaveBeenCalledExactlyOnceWith(true);
    expect(() => answerQuestion(null, true, 11_500)).not.toThrow();
  });
});

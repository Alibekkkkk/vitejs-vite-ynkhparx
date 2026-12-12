import { FormattedQuestionText } from './FormattedQuestionText';
import { splitPromptTables } from './promptTables';

type Props = {
  question: {
    text?: string;
    responseType?: string;
    questionType?: string;
    answerInstruction?: string;
    answerSlots?: Array<{ id: string; label?: string; prompt?: string }>;
  };
  value?: unknown;
  onChange?: (value: unknown) => void;
  disabled?: boolean;
};

const INLINE_ANSWER_PATTERN = /\{\{(\d+)\}\}/g;

export function hasInlineAnswerSlots(question: Props['question']): boolean {
  const isMultiBlank = question.responseType === 'multi-blank'
    || ['completion', 'map-labeling'].includes(question.questionType || '');
  if (!isMultiBlank || !question.answerSlots?.length) return false;
  return [...(question.text || '').matchAll(INLINE_ANSWER_PATTERN)]
    .some(match => Number(match[1]) > 0 && Number(match[1]) <= question.answerSlots!.length);
}

export function QuestionPrompt({ question, value, onChange = () => {}, disabled = false }: Props) {
  const text = question.text || 'Question prompt';
  if (!hasInlineAnswerSlots(question)) {
    const blocks = splitPromptTables(text);
    if (!blocks.some(block => block.kind === 'table')) return <FormattedQuestionText text={text} />;
    return <>
      {blocks.map((block, blockIndex) => block.kind === 'text'
        ? <span key={blockIndex} className="block"><FormattedQuestionText text={block.text} /></span>
        : <span key={blockIndex} className="my-4 block overflow-x-auto whitespace-normal">
          <table className="w-full border-collapse border border-slate-400 text-sm dark:border-slate-500">
            <thead className="bg-slate-200 dark:bg-slate-600">
              <tr>{block.header.map((cell, index) => <th key={index} scope="col" className={`border border-slate-400 px-3 py-2 font-semibold dark:border-slate-500 ${index ? 'text-center' : 'text-left'}`}>{cell}</th>)}</tr>
            </thead>
            <tbody className="bg-white dark:bg-slate-800">
              {block.rows.map((row, rowIndex) => <tr key={rowIndex}>{row.map((cell, index) => index
                ? <td key={index} className="border border-slate-400 px-3 py-2 text-center tabular-nums dark:border-slate-500">{cell}</td>
                : <th key={index} scope="row" className="border border-slate-400 px-3 py-2 text-left font-medium dark:border-slate-500">{cell}</th>)}</tr>)}
            </tbody>
          </table>
        </span>)}
    </>;
  }
  const answers = value && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
  const parts = text.split(INLINE_ANSWER_PATTERN);

  return <span className="question-prompt">
    {question.answerInstruction && <span className="question-prompt__instructions">{question.answerInstruction}</span>}
    {parts.map((part, index) => {
      if (index % 2 === 0) return <FormattedQuestionText key={`prompt-${index}`} text={part} />;
      const slotNumber = Number(part);
      const slot = question.answerSlots?.[slotNumber - 1];
      if (!slot) return <span key={`unknown-slot-${index}`}>{`{{${part}}}`}</span>;
      const ariaLabel = [slot.label || `Answer ${slotNumber}`, slot.prompt].filter(Boolean).join(': ');
      return <label key={`answer-slot-${index}`} className="question-prompt__blank">
        <span className="sr-only">{ariaLabel}</span>
        <span className="question-prompt__number" aria-hidden="true">{slotNumber}</span>
        <input
          type="text"
          value={String(answers[slot.id] ?? '')}
          onChange={event => onChange({ ...answers, [slot.id]: event.target.value })}
          disabled={disabled}
          aria-label={ariaLabel}
          placeholder={slot.prompt || 'Your answer'}
          className="question-prompt__input"
        />
      </label>;
    })}
  </span>;
}

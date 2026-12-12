import { useState } from 'react';

// Strategy notes shown beside the writing box. Written in our own words, following the method in
// Rachel Mitchell's "IELTS Academic Writing Task 1 + 2" guide, with general IELTS advice.
type Section = { title: string; steps?: string[]; table?: Array<[string, string]> };

const TASK_1: Section[] = [
  { title: 'Plan your 20 minutes', table: [['3 min', 'Read the data and choose the main features'], ['14 min', 'Write 150–200 words'], ['3 min', 'Check verbs, figures and spelling']] },
  { title: 'Before you write', steps: [
    'Read the sentence above the data: what is measured, and in which unit?',
    'Check the dates to choose your tense: past for past data, predictions for the future.',
    'Compare the first and last values first. Which rose, fell or stayed similar?',
    'Note the highest, the lowest and the biggest change.',
  ] },
  { title: 'Four paragraphs', steps: [
    'Introduction: say what the data shows in your own words. Do not copy the question.',
    'Overview: two or three main trends or comparisons, with no numbers. A missing overview costs many marks.',
    'Body 1: one logical group, for example the largest figures or those that rose, with data.',
    'Body 2: the other group, with data and comparisons.',
  ] },
  { title: 'Useful language', table: [
    ['Paraphrase', 'illustrates, compares, gives information about; proportion, share, the figure for'],
    ['Up and down', 'rose, climbed, doubled; fell, dropped, declined; remained stable'],
    ['How much', 'slightly, gradually, steadily, sharply, considerably'],
    ['Estimating', 'just over, just under, approximately, nearly'],
    ['Comparing', 'whereas, while, by contrast, respectively, the same as, twice as high as'],
    ['Time', 'between 2005 and 2025, over the twenty-year period, by 2025'],
  ] },
  { title: 'Check before you move on', steps: [
    'No opinions and no reasons for the changes.',
    'Say "a slight increase" (adjective) and "increased slightly" (adverb).',
    'Units and figures match the data; paragraphs are separated by a blank line.',
  ] },
];

const TASK_2: Section[] = [
  { title: 'Plan your 40 minutes', table: [['10 min', 'Read the question, decide your view, note ideas and examples'], ['5 min', 'Introduction'], ['20 min', 'Two body paragraphs'], ['3 min', 'Conclusion'], ['2 min', 'Check']] },
  { title: 'Choose the structure', table: [
    ['Discuss both views', 'Introduce both sides; one body paragraph for each; give your own opinion clearly'],
    ['Do you agree?', 'State your position in the introduction and support it in every body paragraph'],
    ['Advantages and disadvantages', 'One paragraph for each, two or three points with support; say which side is stronger if asked'],
    ['Problem and solution', 'Either problems then solutions, or one problem with its solution per paragraph'],
    ['Two questions', 'Answer both in the introduction; one body paragraph per question'],
  ] },
  { title: 'Build each paragraph', steps: [
    'Topic sentence: tell the reader what the paragraph is about.',
    'Explain the idea: why or how is it true?',
    'Support it with a short example or result.',
    'Conclusion: restate your answer in new words. Add no new ideas.',
  ] },
  { title: 'Linking words', table: [
    ['Adding', 'furthermore, moreover, in addition'],
    ['Contrast', 'however, on the other hand, although, nevertheless'],
    ['Example', 'for instance, such as'],
    ['Result', 'therefore, consequently, as a result'],
    ['Opinion', 'in my view, I would argue that'],
    ['Careful claims', 'may, might, is likely to, tends to, it appears that'],
  ] },
  { title: 'Avoid', steps: [
    'Starting sentences with "And", "But" or "Or".',
    'Informal phrases such as "more and more" or "big" (use "an increasing number", "significant").',
    'Questions, exclamation marks and "etc." in the essay.',
    'Fewer than 250 words. Aim for 260–300.',
  ] },
];

export function WritingStrategy({ taskType }: { taskType: 1 | 2 }) {
  const sections = taskType === 1 ? TASK_1 : TASK_2;
  const [closed, setClosed] = useState<Record<string, boolean>>({});
  return (
    <div className="space-y-3">
      <h3 className="font-semibold text-slate-800 dark:text-white">Task {taskType} strategy</h3>
      {sections.map(section => {
        const key = `${taskType}:${section.title}`;
        return (
          <details key={key} open={!closed[key]} onToggle={event => { const open = event.currentTarget.open; setClosed(previous => previous[key] === !open ? previous : { ...previous, [key]: !open }); }} className="rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-600 dark:bg-slate-800">
            <summary className="cursor-pointer font-semibold text-blue-700 dark:text-blue-300">{section.title}</summary>
            {section.steps && (
              <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-slate-700 dark:text-slate-200">
                {section.steps.map(step => <li key={step}>{step}</li>)}
              </ol>
            )}
            {section.table && (
              <table className="mt-2 w-full border-collapse text-sm text-slate-700 dark:text-slate-200">
                <tbody>
                  {section.table.map(([label, detail]) => (
                    <tr key={label} className="border-t border-slate-200 align-top dark:border-slate-600">
                      <th scope="row" className="w-1/3 py-1.5 pr-3 text-left font-semibold">{label}</th>
                      <td className="py-1.5">{detail}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </details>
        );
      })}
    </div>
  );
}

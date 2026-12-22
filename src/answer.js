// Turns a rule's result into plain text that an assistant can pass on.
import { FACTS } from './facts.js';
import { longDate } from './validate.js';

const list = (title, items) => (items?.length ? [`## ${title}`, ...items.map((i) => `- ${i}`)].join('\n') : '');

export function renderAnswer(r) {
  const parts = [`# ${r.headline}`];
  if (r.alert) parts.push(`**${r.alert}**`);
  if (r.reason) parts.push(r.reason);
  if (r.table) parts.push(r.table);
  if (r.steps?.length) {
    parts.push(['## What to do, in order', ...r.steps.map((s, i) => `${i + 1}. **${s.when ? `${s.when}: ` : ''}${s.title}.** ${s.text}`)].join('\n'));
  }
  parts.push(list('Stop doing this', r.stop));
  parts.push(list('Good to know', r.notes));
  parts.push(list('Knowing this would sharpen the answer', r.ask));
  if (r.service) parts.push(r.service);
  if (r.sources?.length) {
    const facts = [...new Set(r.sources)].map((key) => {
      if (!FACTS[key]) throw new Error(`No such fact: ${key}`);
      return FACTS[key];
    });
    const seen = new Map(facts.map((f) => [f.source, f]));
    const oldest = facts.map((f) => f.checked).sort()[0];
    parts.push(`Sources, checked ${longDate(oldest)}: ${[...seen.values()].map((f) => `[${f.name}](${f.source})`).join(', ')}.`);
  }
  return parts.filter(Boolean).join('\n\n');
}

import { h } from '../dom.js';

export function eventScreen(app) {
  const payload = app.payload || {};
  const event = payload.event;
  if (!event) return h('div', { class: 'screen' }, '无事件');

  const body = h('div', {});
  if (payload.resultText != null) {
    body.appendChild(h('div', { class: 'event-result' }, payload.resultText));
    if (payload.resultSummary) {
      body.appendChild(
        h('div', { class: 'hint', style: { textAlign: 'center', letterSpacing: '1px' } }, payload.resultSummary)
      );
    }
    body.appendChild(
      h('div', { class: 'reward-actions' },
        h('button', { class: 'btn primary', onclick: () => app.leaveEvent() }, '继续')
      )
    );
  } else {
    const choices = h('div', { class: 'choice-list' });
    event.options.forEach((opt, i) => {
      const disabled = opt.require ? !app.meetsRequirement(opt.require) : false;
      choices.appendChild(
        h(
          'button',
          { class: 'choice', disabled, onclick: disabled ? null : () => app.chooseEvent(i) },
          h('span', { class: 'c-num' }, `${i + 1}`),
          opt.label
        )
      );
    });
    body.appendChild(choices);
  }

  return h(
    'div',
    { class: 'screen center-screen' },
    h(
      'div',
      { class: 'panel panel-wide', style: { maxWidth: '760px' } },
      h('h2', { class: 'panel-title' }, event.title),
      h('div', { class: 'panel-sub' }, '际遇'),
      h('div', { class: 'event-text' }, event.text),
      body
    )
  );
}

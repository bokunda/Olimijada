import { Component, effect, ElementRef, inject, input, model, type OnDestroy } from '@angular/core';
import { indentWithTab } from '@codemirror/commands';
import { javascript } from '@codemirror/lang-javascript';
import { python } from '@codemirror/lang-python';
import { HighlightStyle, indentUnit, syntaxHighlighting } from '@codemirror/language';
import { Compartment } from '@codemirror/state';
import { keymap } from '@codemirror/view';
import { tags } from '@lezer/highlight';
import { basicSetup, EditorView } from 'codemirror';
import type { Language } from '../api';

// The colours are variables from styles.css, so the editor follows the theme of the site.
const LOOK = EditorView.theme({
  '&': { height: '100%', backgroundColor: 'var(--code)', color: 'var(--text)', fontSize: '14px' },
  '.cm-scroller': { fontFamily: 'Consolas, Menlo, monospace' },
  '.cm-gutters': { backgroundColor: 'var(--code)', color: 'var(--muted)', borderColor: 'var(--line)' },
  '.cm-activeLine, .cm-activeLineGutter': { backgroundColor: 'var(--active-line)' },
  '.cm-cursor': { borderLeftColor: 'var(--text)' },
  '&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground': {
    backgroundColor: 'var(--selected)',
  },
  '.cm-panels, .cm-tooltip': { backgroundColor: 'var(--surface)', color: 'var(--text)', borderColor: 'var(--line)' },
});
const COLOURS = HighlightStyle.define([
  { tag: [tags.keyword, tags.operatorKeyword], color: 'var(--code-keyword)' },
  { tag: [tags.string, tags.special(tags.string)], color: 'var(--code-string)' },
  { tag: [tags.number, tags.bool, tags.null], color: 'var(--code-number)' },
  { tag: tags.comment, color: 'var(--muted)', fontStyle: 'italic' },
  { tag: [tags.function(tags.variableName), tags.function(tags.definition(tags.variableName))], color: 'var(--action)' },
]);
const LANGUAGES = {
  JS: [javascript(), indentUnit.of('  ')],
  PYTHON: [python(), indentUnit.of('    ')],
};

/** Tab indents. Escape and then Tab moves on to the next field. */
@Component({
  selector: 'app-code-editor',
  template: '',
  styles: ':host { display: block; overflow: hidden; border: 1px solid var(--line); }',
})
export class CodeEditor implements OnDestroy {
  readonly code = model.required<string>();
  readonly language = input.required<Language>();
  readonly label = input.required<string>();

  private readonly languagePart = new Compartment();
  private readonly labelPart = new Compartment();
  private readonly view = new EditorView({
    parent: inject<ElementRef<HTMLElement>>(ElementRef).nativeElement,
    extensions: [
      basicSetup,
      keymap.of([indentWithTab]),
      LOOK,
      syntaxHighlighting(COLOURS),
      this.languagePart.of([]),
      this.labelPart.of([]),
      EditorView.updateListener.of((update) => {
        if (update.docChanged) this.code.set(update.state.doc.toString());
      }),
    ],
  });

  constructor() {
    effect(() => {
      const code = this.code();
      const { doc } = this.view.state;
      if (code !== doc.toString()) this.view.dispatch({ changes: { from: 0, to: doc.length, insert: code } });
    });
    effect(() => {
      this.view.dispatch({
        effects: [
          this.languagePart.reconfigure(LANGUAGES[this.language()]),
          this.labelPart.reconfigure(EditorView.contentAttributes.of({ 'aria-label': this.label() })),
        ],
      });
    });
  }

  ngOnDestroy() {
    this.view.destroy();
  }
}

import { useState } from 'react';
import type { ChangeEvent, DragEvent } from 'react';
import { normalizeDraft } from '../../lib/syntheticCase';
import type { OnboardingCaseInput } from '../../types';

/**
 * Load a case from a JSON file (pick or drop) or pasted text into the form, where it can be
 * reviewed and corrected before creating. Full validation still happens on the server.
 */
export function JsonImport({ onLoad }: { onLoad: (draft: OnboardingCaseInput, source: string) => void }) {
  const [text, setText] = useState('');
  const [source, setSource] = useState('pasted JSON');
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  const readFile = async (file: File | undefined) => {
    if (!file) return;
    setText(await file.text());
    setSource(file.name);
    setError(null);
  };

  const load = () => {
    try {
      onLoad(normalizeDraft(JSON.parse(text)), source);
    } catch (e) {
      setError(e instanceof SyntaxError ? `Not valid JSON: ${e.message}` : e instanceof Error ? e.message : String(e));
    }
  };

  const onDrop = (e: DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    setDragging(false);
    void readFile(e.dataTransfer.files[0]);
  };

  return (
    <div className="json-import">
      <label
        className={`dropzone ${dragging ? 'is-dragging' : ''}`}
        onDragOver={(e) => (e.preventDefault(), setDragging(true))}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
      >
        <strong>Drop a case file here, or click to choose one</strong>
        <span className="small muted">
          JSON in the shape of the files in <code>sample-data/</code>. It must include <code>"synthetic": true</code>.
        </span>
        <input
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(e: ChangeEvent<HTMLInputElement>) => {
            void readFile(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
      </label>
      <div className="ff">
        <label htmlFor="json-paste" className="ff__label">
          …or paste JSON {source !== 'pasted JSON' && <span className="muted">(loaded from {source})</span>}
        </label>
        <textarea
          id="json-paste"
          className="code-editor code-editor--short"
          value={text}
          spellCheck={false}
          placeholder='{ "reference": "CASE-2001", "synthetic": true, … }'
          onChange={(e) => {
            setText(e.target.value);
            setSource('pasted JSON');
            setError(null);
          }}
        />
      </div>
      {error && (
        <div className="notice notice--danger" role="alert">
          {error}
        </div>
      )}
      <button type="button" className="btn btn--secondary" disabled={!text.trim()} onClick={load}>
        Load into form
      </button>
    </div>
  );
}

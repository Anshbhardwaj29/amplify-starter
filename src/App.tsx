import { useState } from 'react';

type Summary = {
  lines: string[];
  points: string[];
};

const EMPTY_INPUT_MESSAGE = 'Paste some notes first, then click Summarize.';
const API_FAILURE_MESSAGE =
  'Could not summarize these notes. Check your connection and try again.';

export default function App() {
  const [notes, setNotes] = useState('');
  const [summary, setSummary] = useState<Summary | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSummarize() {
    const trimmed = notes.trim();
    if (!trimmed) {
      setSummary(null);
      setError(EMPTY_INPUT_MESSAGE);
      return;
    }

    const apiKey = import.meta.env.VITE_GEMINI_API_KEY;
    if (!apiKey) {
      setSummary(null);
      setError(API_FAILURE_MESSAGE);
      return;
    }

    setLoading(true);
    setError('');
    setSummary(null);

    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${apiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  {
                    text: [
                      'Summarize the notes below.',
                      'Reply with JSON only, no markdown.',
                      'Use this shape: {"summary":["line","line","line"],"points":["point","point","point","point","point"]}.',
                      'summary must be exactly 3 short lines.',
                      'points must be exactly 5 key bullet points.',
                      '',
                      'Notes:',
                      trimmed,
                    ].join('\n'),
                  },
                ],
              },
            ],
            generationConfig: {
              responseMimeType: 'application/json',
            },
          }),
        }
      );

      if (!response.ok) {
        throw new Error(`Request failed (${response.status})`);
      }

      const data = await response.json();
      const text = data?.candidates?.[0]?.content?.parts
        ?.map((part: { text?: string }) => part.text ?? '')
        .join('')
        .trim();

      if (!text) {
        throw new Error('Empty response');
      }

      const parsed = JSON.parse(text) as { summary?: unknown; points?: unknown };
      const lines = asStrings(parsed.summary).slice(0, 3);
      const points = asStrings(parsed.points).slice(0, 5);

      if (lines.length !== 3 || points.length !== 5) {
        throw new Error('Unexpected response shape');
      }

      setSummary({ lines, points });
    } catch {
      setSummary(null);
      setError(API_FAILURE_MESSAGE);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="page">
      <h1>AI Notes Generator</h1>
      <p className="lede">Paste your notes and get a short summary with key points.</p>

      <label className="field" htmlFor="notes">
        Notes
        <textarea
          id="notes"
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          placeholder="Paste your notes here..."
          rows={12}
          disabled={loading}
        />
      </label>

      <button type="button" onClick={handleSummarize} disabled={loading}>
        {loading ? 'Summarizing…' : 'Summarize'}
      </button>

      {error ? (
        <p className="error" role="alert">
          {error}
        </p>
      ) : null}

      {summary ? (
        <section className="output" aria-live="polite">
          <h2>Summary</h2>
          {summary.lines.map((line, index) => (
            <p key={`line-${index}`}>{line}</p>
          ))}
          <h2>Key points</h2>
          <ul>
            {summary.points.map((point, index) => (
              <li key={`point-${index}`}>{point}</li>
            ))}
          </ul>
        </section>
      ) : null}
    </main>
  );
}

function asStrings(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.filter((item): item is string => typeof item === 'string' && item.trim().length > 0);
}

import type { ReactNode } from 'react';

function renderInline(text: string): ReactNode[] {
  const parts: ReactNode[] = [];
  const regex = /(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('`')) {
      parts.push(
        <code
          key={key++}
          className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-xs text-indigo-200"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith('**')) {
      parts.push(
        <strong key={key++} className="font-bold text-white">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('*')) {
      parts.push(
        <em key={key++} className="italic text-slate-200">
          {token.slice(1, -1)}
        </em>
      );
    }
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }
  return parts;
}

export function MarkdownPreview({ content }: { content: string }) {
  if (!content.trim()) {
    return (
      <div className="text-sm text-slate-500 italic py-4">
        Nothing written yet. Switch to Write to start taking notes.
      </div>
    );
  }

  const lines = content.split('\n');
  const blocks: ReactNode[] = [];
  let inCodeBlock = false;
  let codeBuffer: string[] = [];

  lines.forEach((line, idx) => {
    if (line.trim().startsWith('```')) {
      if (inCodeBlock) {
        blocks.push(
          <pre
            key={`code-${idx}`}
            className="rounded-xl border border-white/10 bg-slate-950 p-3.5 overflow-x-auto font-mono text-xs text-slate-200 my-2"
          >
            <code>{codeBuffer.join('\n')}</code>
          </pre>
        );
        codeBuffer = [];
        inCodeBlock = false;
      } else {
        inCodeBlock = true;
      }
      return;
    }

    if (inCodeBlock) {
      codeBuffer.push(line);
      return;
    }

    if (line.startsWith('### ')) {
      blocks.push(
        <h3 key={idx} className="text-base font-bold text-white mt-4 mb-1.5">
          {renderInline(line.slice(4))}
        </h3>
      );
    } else if (line.startsWith('## ')) {
      blocks.push(
        <h2 key={idx} className="text-lg font-bold text-white mt-4 mb-2 border-b border-white/10 pb-1">
          {renderInline(line.slice(3))}
        </h2>
      );
    } else if (line.startsWith('# ')) {
      blocks.push(
        <h1 key={idx} className="text-xl font-extrabold text-white mt-4 mb-2">
          {renderInline(line.slice(2))}
        </h1>
      );
    } else if (/^-\s+\[(x|X)\]\s+/.test(line)) {
      blocks.push(
        <div key={idx} className="flex items-start gap-2 text-sm text-slate-400 line-through my-1">
          <span className="mt-0.5 text-emerald-400 font-bold">✓</span>
          <span>{renderInline(line.replace(/^-\s+\[(x|X)\]\s+/, ''))}</span>
        </div>
      );
    } else if (/^-\s+\[\s\]\s+/.test(line)) {
      blocks.push(
        <div key={idx} className="flex items-start gap-2 text-sm text-slate-200 my-1">
          <span className="mt-0.5 text-slate-500">☐</span>
          <span>{renderInline(line.replace(/^-\s+\[\s\]\s+/, ''))}</span>
        </div>
      );
    } else if (/^[-*]\s+/.test(line)) {
      blocks.push(
        <div key={idx} className="flex items-start gap-2 text-sm text-slate-200 my-1 pl-1">
          <span className="text-indigo-400">•</span>
          <span>{renderInline(line.replace(/^[-*]\s+/, ''))}</span>
        </div>
      );
    } else if (line.startsWith('> ')) {
      blocks.push(
        <blockquote
          key={idx}
          className="border-l-2 border-indigo-400/60 pl-3 py-0.5 my-2 text-sm italic text-slate-300"
        >
          {renderInline(line.slice(2))}
        </blockquote>
      );
    } else if (line.trim() === '---') {
      blocks.push(<hr key={idx} className="border-white/10 my-3" />);
    } else if (line.trim() === '') {
      blocks.push(<div key={idx} className="h-2" />);
    } else {
      blocks.push(
        <p key={idx} className="text-sm text-slate-200 leading-relaxed my-1">
          {renderInline(line)}
        </p>
      );
    }
  });

  if (inCodeBlock && codeBuffer.length > 0) {
    blocks.push(
      <pre
        key="code-tail"
        className="rounded-xl border border-white/10 bg-slate-950 p-3.5 overflow-x-auto font-mono text-xs text-slate-200 my-2"
      >
        <code>{codeBuffer.join('\n')}</code>
      </pre>
    );
  }

  return <div className="space-y-0.5">{blocks}</div>;
}

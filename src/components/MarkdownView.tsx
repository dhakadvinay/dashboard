import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Highlight, themes } from 'prism-react-renderer';
import { CodeLanguage } from '../features/dsa/types';

export function MarkdownView({ content }: { content: string }) {
  if (!content.trim()) {
    return <p className="text-xs italic text-slate-400">Nothing written yet.</p>;
  }

  // react-markdown does not render raw HTML by default (rehype-raw is NOT enabled),
  // which prevents XSS from user-entered markdown.
  return (
    <div className="markdown-body">
      <ReactMarkdown remarkPlugins={[remarkGfm]}>{content}</ReactMarkdown>
    </div>
  );
}

const PRISM_LANG_MAP: Record<CodeLanguage, string> = {
  cpp: 'cpp',
  java: 'java',
  python: 'python',
  javascript: 'javascript',
  typescript: 'typescript',
  go: 'go',
};

export function CodeHighlighter({
  code,
  language,
}: {
  code: string;
  language: CodeLanguage;
}) {
  if (!code.trim()) {
    return <p className="text-xs italic text-slate-400">No code saved yet.</p>;
  }

  return (
    <Highlight
      theme={themes.nightOwl}
      code={code}
      language={PRISM_LANG_MAP[language] || 'cpp'}
    >
      {({ className, style, tokens, getLineProps, getTokenProps }) => (
        <pre
          className={`${className} rounded-xl p-3.5 text-xs font-mono overflow-x-auto border border-slate-800`}
          style={style}
        >
          {tokens.map((line, i) => (
            <div key={i} {...getLineProps({ line })}>
              <span className="inline-block w-7 select-none text-slate-500 text-right pr-3">
                {i + 1}
              </span>
              {line.map((token, key) => (
                <span key={key} {...getTokenProps({ token })} />
              ))}
            </div>
          ))}
        </pre>
      )}
    </Highlight>
  );
}

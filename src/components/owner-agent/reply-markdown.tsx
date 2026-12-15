import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { safeHttpsUrl } from "@/lib/owner-agent-shared";

/**
 * Hermes's reply as markdown, sized for the drawer. It sits on `.prose` for
 * the bullets, numbered squares, quotes, tables and code panels, with the
 * scale brought down from the lesson's 18px to 15px. No raw HTML (react-
 * markdown escapes it), no glossary links, no heading ids (the page already
 * has its own), and every link opens in a new tab so the chat stays put.
 */

// heading sizes for a 440px column
const H_BIG = "font-display text-[18px] font-medium leading-snug tracking-[-0.01em] mt-6";
const H_SMALL = "font-sans text-[15px] font-semibold leading-snug mt-5";

const COMPONENTS: Components = {
  // the drawer's title is the h2, so reply headings start at h3
  h1: ({ children }) => <h3 className={H_BIG}>{children}</h3>,
  h2: ({ children }) => <h3 className={H_BIG}>{children}</h3>,
  h3: ({ children }) => <h4 className={H_SMALL}>{children}</h4>,
  h4: ({ children }) => <h4 className={H_SMALL}>{children}</h4>,
  h5: ({ children }) => <h4 className={H_SMALL}>{children}</h4>,
  h6: ({ children }) => <h4 className={H_SMALL}>{children}</h4>,
  a: ({ href, children }) => (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  ),
  // a wide table scrolls on its own, focusable so the keyboard can reach it
  table: ({ children }) => (
    <div className="scroll-x" tabIndex={0}>
      <table>{children}</table>
    </div>
  ),
  pre: ({ children }) => <pre tabIndex={0}>{children}</pre>,
  // a picture becomes a link to it, so a reply can't load outside images here
  img: ({ src, alt }) => {
    const url = safeHttpsUrl(src);
    const label = alt?.trim() || "Image";
    return url ? (
      <a href={url} target="_blank" rel="noopener noreferrer">
        {label}
      </a>
    ) : (
      <span>{label}</span>
    );
  },
};

/** One reply's markdown. */
export function ReplyMarkdown({ content }: { content: string }) {
  return (
    <div className="prose max-w-none text-[15px] leading-[1.6] [overflow-wrap:anywhere] [&>:first-child]:mt-0 [&_hr]:my-6 [&_ol]:gap-1.5 [&_pre]:px-3.5 [&_pre]:py-3 [&_pre]:text-[13px] [&_pre_code]:text-[13px] [&_table]:text-[14px] [&_ul]:gap-1.5">
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={COMPONENTS}>
        {content}
      </ReactMarkdown>
    </div>
  );
}

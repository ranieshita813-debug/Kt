import { createElement, type ReactElement, Fragment } from 'react';

/**
 * Default error page UI for Kt.
 *
 * This is a **server-renderable** React component: it contains no browser-only
 * APIs (`window`, `document`, `ResizeObserver`, Three.js, hooks, …) so it
 * renders correctly through `@kt/view`'s `renderToString`. It is the default
 * UI shown for all errors (404, 500, and any status code) when an app has no
 * custom `routes/errors/*` page.
 *
 * Props:
 *   statusCode  – HTTP status code (404, 500, …)
 *   title       – Human-friendly heading
 *   message     – Detail message (e.g. the not-found path or error text)
 *   homeHref    – Where "Go to homepage" points (default "/")
 */

const CSS = `
.kt404{--red:#E11D2E;--red-d:#C21626;--ink:#0B0D12;--mute:#566070;--cy:#00B8D9;box-sizing:border-box;background:#FFF;color:var(--ink);font-family:'Space Grotesk',system-ui,sans-serif;-webkit-font-smoothing:antialiased;overflow-x:hidden;min-height:100vh;min-height:100dvh;display:flex;flex-direction:column;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px);position:relative;isolation:isolate}
.kt404 *{box-sizing:border-box}
.kt404 .mono{font-family:'JetBrains Mono',ui-monospace,Menlo,monospace}
.kt404 .gridbg{position:fixed;inset:0;z-index:-1;pointer-events:none;background-image:linear-gradient(rgba(225,29,46,.08) 1px,transparent 1px),linear-gradient(90deg,rgba(225,29,46,.08) 1px,transparent 1px);background-size:44px 44px;-webkit-mask-image:radial-gradient(75% 65% at 50% 40%,#000,transparent);mask-image:radial-gradient(75% 65% at 50% 40%,#000,transparent)}
.kt404 :focus-visible{outline:2px solid var(--red);outline-offset:3px}
.kt404 main{flex:1;max-width:80rem;width:100%;margin:0 auto;padding:clamp(1rem,4vw,2.5rem) max(clamp(1rem,5vw,1.5rem),env(safe-area-inset-right)) clamp(1rem,4vw,2.5rem) max(clamp(1rem,5vw,1.5rem),env(safe-area-inset-left));display:grid;gap:clamp(1rem,3vw,2.5rem);align-items:center}
.kt404 .copy{order:2;display:flex;flex-direction:column;align-items:center;text-align:center;min-width:0}
.kt404 .pill{display:inline-flex;align-items:center;gap:.5rem;font-size:.75rem;font-weight:500;border:1px solid var(--ink);border-radius:9999px;padding:.4rem .9rem}
.kt404 .dot{width:.5rem;height:.5rem;border-radius:50%;background:var(--red)}
.kt404 h1{margin:1.5rem 0 0;font-size:clamp(2.5rem,10vw,4.5rem);line-height:1.05;text-wrap:balance;letter-spacing:-.025em;font-weight:700;position:relative}
.kt404 .glitch::before,.kt404 .glitch::after{content:attr(data-text);position:absolute;inset:0;opacity:0}
.kt404 .glitch::before{color:var(--red);animation:kt404-g1 5s infinite steps(1)}
.kt404 .glitch::after{color:var(--cy);animation:kt404-g2 5s infinite steps(1)}
@keyframes kt404-g1{0%,91%,100%{opacity:0}92%{opacity:.85;transform:translate(-4px,1px);clip-path:inset(8% 0 58% 0)}95%{opacity:.85;transform:translate(3px,-1px);clip-path:inset(62% 0 6% 0)}}
@keyframes kt404-g2{0%,91%,100%{opacity:0}93%{opacity:.85;transform:translate(4px,-1px);clip-path:inset(40% 0 30% 0)}96%{opacity:.85;transform:translate(-3px,1px);clip-path:inset(5% 0 70% 0)}}
.kt404 .lead{margin:1.25rem 0 0;max-width:28rem;font-size:15px;line-height:1.75;color:var(--mute)}
.kt404 .lead b{color:var(--red);font-weight:500;word-break:break-all}
.kt404 .term{margin-top:1.75rem;width:100%;max-width:32rem;background:var(--ink);border-radius:1rem;overflow:hidden;text-align:left;box-shadow:0 20px 50px -24px rgba(11,13,18,.6)}
.kt404 .bar{display:flex;align-items:center;gap:.5rem;height:2.5rem;padding:0 1rem;border-bottom:1px solid rgba(255,255,255,.1);font-size:.75rem;color:rgba(255,255,255,.5)}
.kt404 .bar i{width:.625rem;height:.625rem;border-radius:50%;background:rgba(255,255,255,.2)}
.kt404 .bar i:first-child{background:var(--red)}
.kt404 .bar span{margin-left:.5rem}
.kt404 .body{font-size:13px;line-height:1.75rem;padding:1rem;min-height:9.5rem;color:#E6E8EE;overflow-wrap:anywhere;white-space:pre-line}
.kt404 .p{color:#FF5A66}
.kt404 .ok{color:#9AA3B5}
.kt404 .actions{margin-top:2rem;display:flex;flex-direction:column;gap:.75rem;width:100%;max-width:20rem}
.kt404 .btn{display:inline-flex;align-items:center;justify-content:center;height:3rem;padding:0 1.7rem;border-radius:9999px;font:700 .875rem 'JetBrains Mono',monospace;text-decoration:none;cursor:pointer;background:none;transition:transform .18s,box-shadow .18s,border-color .18s,background .18s}
.kt404 .btn:hover{transform:translateY(-2px)}
.kt404 .btn-p{background:var(--red);color:#fff;border:0}
.kt404 .btn-p:hover{background:var(--red-d);box-shadow:0 0 0 5px rgba(225,29,46,.18)}
.kt404 .btn-s{border:1.5px solid var(--ink);color:var(--ink)}
.kt404 .btn-s:hover{border-color:var(--red);color:var(--red)}
.kt404 footer{padding:1.5rem;text-align:center;font-size:.75rem;color:var(--mute)}
.kt404 footer a{color:inherit;padding:0 .5rem;text-decoration:none}
.kt404 footer a:hover{color:var(--red)}
@media(min-width:640px){.kt404 .term{max-width:34rem}.kt404 .actions{flex-direction:row;width:auto;max-width:none}}
@media(min-width:1024px){.kt404 main{grid-template-columns:1fr 1fr}.kt404 .copy{order:1;align-items:flex-start;text-align:left}}
@media(min-width:1536px){.kt404 main{max-width:96rem}.kt404 h1{font-size:5.5rem}.kt404 .lead{font-size:17px;max-width:32rem}}
@media(max-height:520px) and (orientation:landscape){.kt404 main{grid-template-columns:1fr 1fr;padding-block:.75rem}.kt404 .copy{order:1;align-items:flex-start;text-align:left}.kt404 h1{margin-top:.75rem;font-size:2.25rem}.kt404 .lead{margin-top:.5rem;font-size:13px;line-height:1.5}.kt404 .actions{margin-top:1rem;flex-direction:row;width:auto;max-width:none}}
@media(max-width:380px){.kt404 .btn{padding:0 1rem}.kt404 .body{font-size:12px;padding:.75rem}.kt404 .lead{font-size:14px}}
@media(prefers-reduced-motion:reduce){.kt404 .glitch::before,.kt404 .glitch::after{animation:none}.kt404 .btn{transition:none}}
`;

/** Build the terminal block content as static lines (server-rendered). */
function terminalLines(message: string, statusCode: number): ReactElement[] {
  return [
    createElement('div', { className: 'bar', key: 'bar' }, [
      createElement('i', { key: 'i1' }),
      createElement('i', { key: 'i2' }),
      createElement('i', { key: 'i3' }),
      createElement('span', { key: 'host' }, '~/my-app'),
    ]),
    createElement('div', { className: 'body mono', key: 'body' }, [
      createElement('div', { key: 'cmd1' }, [
        createElement('span', { className: 'p', key: 'p1' }, '$ '),
        `GET ${message}`,
      ]),
      createElement('div', { key: 'err1' }, [
        createElement('span', { className: 'err', key: 'e1' }, '✖ '),
        `${statusCode} ${statusCode === 404 ? 'Not Found' : 'Internal Server Error'}`,
      ]),
      createElement('div', { key: 'cmd2' }, [
        createElement('span', { className: 'p', key: 'p2' }, '$ '),
        'kt routes',
      ]),
      createElement('div', { key: 'out1' }, [
        createElement('span', { className: 'ok', key: 'o1' }, '✔ '),
        'Lists every page in your app',
      ]),
    ]),
  ];
}

export function DefaultErrorPage(props: {
  statusCode: number;
  title: string;
  message: string;
  homeHref?: string;
}): ReactElement {
  const { statusCode, title, message, homeHref = '/' } = props;
  const isNotFound = statusCode === 404;
  const label = isNotFound ? '404' : String(statusCode);
  const lead = isNotFound
    ? `// No route matches ${message}\n// It may have moved, or the link has a typo.`
    : `// ${message}`;

  return createElement('html', { lang: 'en' }, [
    createElement('head', { key: 'head' }, [
      createElement('meta', { charSet: 'utf-8', key: 'charset' }),
      createElement('title', { key: 'title' }, `${title} · Kt`),
      createElement('style', { key: 'css' }, CSS),
    ]),
    createElement('body', { key: 'body' }, [
      createElement('div', { className: 'kt404', key: 'root' }, [
        createElement('div', { className: 'gridbg', 'aria-hidden': 'true', key: 'bg' }),
        createElement('main', { key: 'main' }, [
          createElement('section', { className: 'copy', key: 'copy' }, [
            createElement('div', { className: 'pill mono', key: 'pill' }, [
              createElement('span', { className: 'dot', key: 'dot' }),
              `error · ${label}`,
            ]),
            createElement('h1', { className: 'glitch', 'data-text': title, key: 'heading' }, title),
            createElement('p', { className: 'lead mono', key: 'lead' }, lead.split('\n').map((line, i) =>
              createElement(Fragment, { key: i }, [line, i === 0 && createElement('br', { key: 'br' })])
            )),
            createElement('div', { className: 'term', key: 'term' }, terminalLines(message, statusCode)),
            createElement('div', { className: 'actions', key: 'actions' }, [
              createElement('a', { className: 'btn btn-p', href: homeHref, key: 'home' }, 'Go to homepage'),
              createElement('button', {
                type: 'button',
                className: 'btn btn-s',
                id: 'kt-error-back',
                'data-href': homeHref,
                key: 'back',
              }, 'Go back'),
              // Client-only "go back" wiring; harmless if JS doesn't load.
              createElement('script', { key: 'back-script', 'data-inline': 'true' }, `
                (function(){
                  var b=document.getElementById('kt-error-back');
                  if(b){b.onclick=function(){if(window.history.length>1){window.history.back();return false;}window.location.href=b.dataset.href||'/';};}
                })();
              `),
            ]),
          ]),
        ]),
        createElement('footer', { className: 'mono', key: 'footer' }, [
          'kt v1.0.0 ',
          createElement('a', { href: '#', key: 'github' }, 'github'),
          ' ',
          createElement('a', { href: '#', key: 'community' }, 'community'),
        ]),
      ]),
    ]),
  ]);
}

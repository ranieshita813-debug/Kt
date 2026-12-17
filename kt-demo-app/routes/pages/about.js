import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Html, renderToString, Layout, Container, Heading } from '@kt/view';
export default (async (_req, res)=>{
    res.html(await renderToString(/*#__PURE__*/ _jsx(Html, {
        lang: "en",
        title: "About — Kt Demo",
        seo: {
            title: 'About — Kt Demo'
        },
        children: /*#__PURE__*/ _jsx(Layout, {
            className: "about-layout",
            children: /*#__PURE__*/ _jsxs(Container, {
                className: "container",
                children: [
                    /*#__PURE__*/ _jsx(Heading, {
                        level: 1,
                        children: "About This Demo"
                    }),
                    /*#__PURE__*/ _jsxs("p", {
                        children: [
                            "This is a demonstration application built with",
                            ' ',
                            /*#__PURE__*/ _jsx("a", {
                                href: "https://github.com/kt-framework/kt",
                                children: "Kt Framework"
                            }),
                            " — a fast, secure, full-stack Node.js web framework."
                        ]
                    }),
                    /*#__PURE__*/ _jsx("h3", {
                        children: "Features demonstrated:"
                    }),
                    /*#__PURE__*/ _jsxs("ul", {
                        children: [
                            /*#__PURE__*/ _jsx("li", {
                                children: "React SSR with streaming support"
                            }),
                            /*#__PURE__*/ _jsx("li", {
                                children: "File-based routing"
                            }),
                            /*#__PURE__*/ _jsx("li", {
                                children: "Eloquent-inspired ORM"
                            }),
                            /*#__PURE__*/ _jsx("li", {
                                children: "Secure-by-default headers, CSRF, and sessions"
                            }),
                            /*#__PURE__*/ _jsx("li", {
                                children: "Artisan-like CLI"
                            }),
                            /*#__PURE__*/ _jsx("li", {
                                children: "Custom error pages with the default error UI"
                            })
                        ]
                    }),
                    /*#__PURE__*/ _jsx("p", {
                        children: /*#__PURE__*/ _jsx("a", {
                            href: "/",
                            className: "btn",
                            children: "Back to Home"
                        })
                    })
                ]
            })
        })
    })));
});

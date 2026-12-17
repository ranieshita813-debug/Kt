import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { renderToString } from 'react-dom/server';
import { Button, Input, Form, Card, Link, DebugPanel, debug } from '@kt/client';
/**
 * Client-demo page — demonstrates `@kt/client` components.
 *
 * Server-rendered preview of `@kt/client` components (Button, Input, Form,
 * Card, Container, Link). In the browser, these components hydrate and
 * `useFetch`/`useQuery`/`useMutation` from `@kt/client` handle data loading.
 */ const previewPosts = [
    {
        id: 1,
        title: 'Getting Started with Kt',
        excerpt: 'Full-stack Node.js framework.'
    },
    {
        id: 2,
        title: 'Client components with @kt/client',
        excerpt: 'Buttons, inputs, forms, data hooks.'
    }
];
export default (async (_req, res)=>{
    const postsHtml = previewPosts.map((post)=>/*#__PURE__*/ _jsxs("article", {
            className: "post-card",
            children: [
                /*#__PURE__*/ _jsx("h3", {
                    children: /*#__PURE__*/ _jsx(Link, {
                        href: `/posts/${post.id}`,
                        children: post.title
                    })
                }),
                /*#__PURE__*/ _jsx("p", {
                    className: "excerpt",
                    children: post.excerpt
                })
            ]
        }, post.id));
    // Enable debug for this demo page so the panel is active in the browser.
    debug.enabled = true;
    debug.log('client-demo page rendered');
    const html = /*#__PURE__*/ _jsxs(Card, {
        className: "client-demo-card",
        children: [
            /*#__PURE__*/ _jsx("h2", {
                children: "Client Components Demo (@kt/client)"
            }),
            /*#__PURE__*/ _jsxs("p", {
                children: [
                    "The form below uses `@kt/client` components. In the browser,",
                    /*#__PURE__*/ _jsx("code", {
                        children: "useFetch"
                    }),
                    ", ",
                    /*#__PURE__*/ _jsx("code", {
                        children: "useQuery"
                    }),
                    ", and",
                    /*#__PURE__*/ _jsx("code", {
                        children: "useMutation"
                    }),
                    " handle data loading, and",
                    /*#__PURE__*/ _jsx("code", {
                        children: "AuthProvider"
                    }),
                    "/",
                    /*#__PURE__*/ _jsx("code", {
                        children: "useAuth"
                    }),
                    " manage session state."
                ]
            }),
            /*#__PURE__*/ _jsxs(Form, {
                className: "auth-form",
                onSubmit: (e)=>{
                    e.preventDefault();
                },
                children: [
                    /*#__PURE__*/ _jsx(Input, {
                        name: "email",
                        label: "Email address",
                        type: "email",
                        placeholder: "you@example.com",
                        required: true
                    }),
                    /*#__PURE__*/ _jsx(Input, {
                        name: "password",
                        label: "Password",
                        type: "password",
                        placeholder: "••••••••",
                        required: true
                    }),
                    /*#__PURE__*/ _jsx(Button, {
                        type: "submit",
                        variant: "primary",
                        children: "Sign in"
                    }),
                    ' ',
                    /*#__PURE__*/ _jsx(Button, {
                        type: "button",
                        variant: "outline",
                        children: "Cancel"
                    })
                ]
            }),
            /*#__PURE__*/ _jsx("p", {
                children: /*#__PURE__*/ _jsx(Link, {
                    href: "/",
                    children: "← Back to home"
                })
            }),
            /*#__PURE__*/ _jsx("div", {
                className: "post-list",
                style: {
                    marginTop: 16
                },
                children: postsHtml
            }),
            /*#__PURE__*/ _jsx(DebugPanel, {
                title: "Kt Debug",
                autoOpen: false
            })
        ]
    });
    const htmlString = await renderToString(html);
    res.html(`
<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>Client Demo — Kt</title></head>
<body><div id="root">${htmlString}</div></body></html>
  `);
});

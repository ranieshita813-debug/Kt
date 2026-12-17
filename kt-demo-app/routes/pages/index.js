import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Html, renderToString, Layout, Container, Heading, createElement } from '@kt/view';
const recentPosts = [
    {
        id: 1,
        title: 'Getting Started with Kt Framework',
        excerpt: 'Learn how to build fast, secure full-stack apps with Kt.',
        date: '2026-12-10'
    },
    {
        id: 2,
        title: 'SSR with React and Kt',
        excerpt: 'Server-side rendering made simple with streaming support.',
        date: '2026-12-09'
    },
    {
        id: 3,
        title: 'Secure by Default',
        excerpt: 'How Kt protects your app from common web vulnerabilities.',
        date: '2026-12-08'
    }
];
export default (async (_req, res)=>{
    const postsHtml = recentPosts.map((post)=>createElement('article', {
            key: post.id,
            className: 'post-card'
        }, [
            createElement('h3', {}, createElement('a', {
                href: `/posts/${post.id}`
            }, post.title)),
            createElement('p', {}, post.excerpt),
            createElement('span', {
                className: 'date'
            }, post.date)
        ]));
    res.html(await renderToString(/*#__PURE__*/ _jsx(Html, {
        lang: "en",
        title: "Kt Demo",
        seo: {
            title: 'Kt Demo — Full-Stack Node.js Framework'
        },
        children: /*#__PURE__*/ _jsx(Layout, {
            className: "home-layout",
            children: /*#__PURE__*/ _jsxs(Container, {
                className: "container",
                children: [
                    /*#__PURE__*/ _jsx(Heading, {
                        level: 1,
                        children: "Welcome to Kt Framework"
                    }),
                    /*#__PURE__*/ _jsx("p", {
                        className: "lead",
                        children: "Fast, secure, full-stack Node.js — Next.js SSR + Laravel ORM/CLI."
                    }),
                    /*#__PURE__*/ _jsx("div", {
                        className: "post-grid",
                        children: postsHtml
                    }),
                    /*#__PURE__*/ _jsxs("div", {
                        className: "cta",
                        children: [
                            /*#__PURE__*/ _jsx("a", {
                                href: "/posts",
                                className: "btn",
                                children: "View All Posts"
                            }),
                            /*#__PURE__*/ _jsx("a", {
                                href: "/about",
                                className: "btn btn-outline",
                                children: "About"
                            })
                        ]
                    })
                ]
            })
        })
    })));
});

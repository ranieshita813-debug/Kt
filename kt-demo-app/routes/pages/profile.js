import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Html, renderToString, Layout, Container, Heading } from '@kt/view';
export default (async (req, res)=>{
    // Require authentication
    const user = req.user;
    if (!user) {
        res.redirect('/login?error=Please+sign+in+first', 302);
        return;
    }
    const csrfToken = req.csrfToken ?? '';
    res.html(await renderToString(/*#__PURE__*/ _jsx(Html, {
        lang: "en",
        title: "Profile — Kt Demo",
        seo: {
            title: 'Profile — Kt Demo'
        },
        children: /*#__PURE__*/ _jsx(Layout, {
            className: "auth-layout",
            children: /*#__PURE__*/ _jsxs(Container, {
                className: "auth-container",
                children: [
                    /*#__PURE__*/ _jsx(Heading, {
                        level: 1,
                        children: "Profile"
                    }),
                    /*#__PURE__*/ _jsx("p", {
                        className: "subtitle",
                        children: "Manage your account"
                    }),
                    /*#__PURE__*/ _jsx("div", {
                        className: "card",
                        children: /*#__PURE__*/ _jsxs("div", {
                            className: "card-body",
                            children: [
                                /*#__PURE__*/ _jsxs("p", {
                                    children: [
                                        /*#__PURE__*/ _jsx("strong", {
                                            children: "Name:"
                                        }),
                                        " ",
                                        user.name ?? '—'
                                    ]
                                }),
                                /*#__PURE__*/ _jsxs("p", {
                                    children: [
                                        /*#__PURE__*/ _jsx("strong", {
                                            children: "Email:"
                                        }),
                                        " ",
                                        user.email
                                    ]
                                }),
                                /*#__PURE__*/ _jsxs("p", {
                                    children: [
                                        /*#__PURE__*/ _jsx("strong", {
                                            children: "Role:"
                                        }),
                                        " ",
                                        user.role ?? 'user'
                                    ]
                                }),
                                /*#__PURE__*/ _jsxs("p", {
                                    children: [
                                        /*#__PURE__*/ _jsx("strong", {
                                            children: "Email verified:"
                                        }),
                                        " ",
                                        user.emailVerified ? 'Yes' : 'No'
                                    ]
                                })
                            ]
                        })
                    }),
                    /*#__PURE__*/ _jsxs("form", {
                        method: "POST",
                        action: "/auth/logout",
                        className: "auth-form mt-4",
                        children: [
                            /*#__PURE__*/ _jsx("input", {
                                type: "hidden",
                                name: "_token",
                                value: csrfToken
                            }),
                            /*#__PURE__*/ _jsx("button", {
                                type: "submit",
                                className: "btn btn-outline",
                                children: "Sign out"
                            })
                        ]
                    }),
                    /*#__PURE__*/ _jsx("p", {
                        className: "footer mt-4",
                        children: /*#__PURE__*/ _jsx("a", {
                            href: "/",
                            className: "link",
                            children: "← Back to home"
                        })
                    })
                ]
            })
        })
    })));
});

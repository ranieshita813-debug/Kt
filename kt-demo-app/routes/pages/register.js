import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Html, renderToString, Layout, Container, Heading, createElement } from '@kt/view';
export default (async (req, res)=>{
    // Redirect to profile if already authenticated
    const user = req.user;
    if (user) {
        res.redirect('/profile', 302);
        return;
    }
    const error = req.query?.get('error') ?? undefined;
    const csrfToken = req.csrfToken ?? '';
    const errorHtml = error ? createElement('div', {
        className: 'error',
        style: {
            color: '#E11D2E'
        }
    }, error) : null;
    res.html(await renderToString(/*#__PURE__*/ _jsx(Html, {
        lang: "en",
        title: "Register — Kt Demo",
        seo: {
            title: 'Register — Kt Demo'
        },
        children: /*#__PURE__*/ _jsx(Layout, {
            className: "auth-layout",
            children: /*#__PURE__*/ _jsxs(Container, {
                className: "auth-container",
                children: [
                    /*#__PURE__*/ _jsx(Heading, {
                        level: 1,
                        children: "Create an account"
                    }),
                    /*#__PURE__*/ _jsx("p", {
                        className: "subtitle",
                        children: "Join the Kt Demo community"
                    }),
                    errorHtml,
                    /*#__PURE__*/ _jsxs("form", {
                        method: "POST",
                        action: "/auth/register",
                        className: "auth-form",
                        children: [
                            /*#__PURE__*/ _jsxs("div", {
                                className: "field",
                                children: [
                                    /*#__PURE__*/ _jsx("label", {
                                        htmlFor: "name",
                                        children: "Full name"
                                    }),
                                    /*#__PURE__*/ _jsx("input", {
                                        id: "name",
                                        name: "name",
                                        type: "text",
                                        required: true,
                                        placeholder: "Jane Doe",
                                        autoComplete: "name"
                                    })
                                ]
                            }),
                            /*#__PURE__*/ _jsxs("div", {
                                className: "field",
                                children: [
                                    /*#__PURE__*/ _jsx("label", {
                                        htmlFor: "email",
                                        children: "Email address"
                                    }),
                                    /*#__PURE__*/ _jsx("input", {
                                        id: "email",
                                        name: "email",
                                        type: "email",
                                        required: true,
                                        placeholder: "you@example.com",
                                        autoComplete: "email"
                                    })
                                ]
                            }),
                            /*#__PURE__*/ _jsxs("div", {
                                className: "field",
                                children: [
                                    /*#__PURE__*/ _jsx("label", {
                                        htmlFor: "password",
                                        children: "Password"
                                    }),
                                    /*#__PURE__*/ _jsx("input", {
                                        id: "password",
                                        name: "password",
                                        type: "password",
                                        required: true,
                                        placeholder: "••••••••",
                                        autoComplete: "new-password"
                                    })
                                ]
                            }),
                            /*#__PURE__*/ _jsxs("div", {
                                className: "field",
                                children: [
                                    /*#__PURE__*/ _jsx("label", {
                                        htmlFor: "password_confirm",
                                        children: "Confirm password"
                                    }),
                                    /*#__PURE__*/ _jsx("input", {
                                        id: "password_confirm",
                                        name: "password_confirm",
                                        type: "password",
                                        required: true,
                                        placeholder: "••••••••",
                                        autoComplete: "new-password"
                                    })
                                ]
                            }),
                            /*#__PURE__*/ _jsx("input", {
                                type: "hidden",
                                name: "_token",
                                value: csrfToken
                            }),
                            /*#__PURE__*/ _jsx("button", {
                                type: "submit",
                                className: "btn btn-primary",
                                children: "Create account"
                            })
                        ]
                    }),
                    /*#__PURE__*/ _jsxs("p", {
                        className: "footer",
                        children: [
                            "Already have an account?",
                            ' ',
                            /*#__PURE__*/ _jsx("a", {
                                href: "/login",
                                className: "link",
                                children: "Sign in"
                            })
                        ]
                    })
                ]
            })
        })
    })));
});

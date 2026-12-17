/**
 * Programmatic API routes for the Kt demo app.
 *
 * Demonstrates Kt's programmatic routing with middleware, JSON responses,
 * and route parameters — alongside the file-based pages in routes/pages/.
 */ export const routes = (router)=>{
    // GET /api/posts — list all posts (JSON)
    router.get('/api/posts', (_req, res)=>{
        res.json({
            posts: [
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
            ]
        });
    });
    // GET /api/posts/:id — single post (JSON)
    router.get('/api/posts/:id', (req, res)=>{
        const id = req._params?.id;
        const posts = {
            '1': {
                id: 1,
                title: 'Getting Started with Kt Framework',
                content: 'Kt Framework combines Next.js SSR and Laravel-inspired ORM/CLI into a single TypeScript-native framework.',
                date: '2026-12-10',
                author: 'Kt Team'
            },
            '2': {
                id: 2,
                title: 'SSR with React and Kt',
                content: 'Kt uses React.js for server-side rendering with streaming support for fast first paint.',
                date: '2026-12-09',
                author: 'Kt Team'
            },
            '3': {
                id: 3,
                title: 'Secure by Default',
                content: 'Kt is secure-by-default with CSRF, rate limiting, secure headers, and SQL injection protection.',
                date: '2026-12-08',
                author: 'Kt Team'
            }
        };
        const post = posts[id];
        if (!post) {
            res.status(404).json({
                error: 'Post not found',
                code: 'NOT_FOUND'
            });
            return;
        }
        res.json({
            post
        });
    });
    // POST /api/posts — create a post (demonstrates CSRF protection on state-changing methods)
    router.post('/api/posts', (req, res)=>{
        const body = req.body ?? {};
        res.status(201).json({
            message: 'Post created',
            post: {
                id: Date.now(),
                title: body.title,
                excerpt: body.excerpt
            }
        });
    });
    // GET /api/health — health check
    router.get('/api/health', (_req, res)=>{
        res.json({
            status: 'ok',
            framework: 'Kt',
            version: '1.0.0',
            timestamp: new Date().toISOString()
        });
    });
};

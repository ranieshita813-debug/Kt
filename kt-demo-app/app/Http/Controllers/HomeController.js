export class HomeController {
    index(req, res) {
        return res.json({
            message: 'Hello from Kt'
        });
    }
}

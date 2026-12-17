export class HomeController {
  index(req: any, res: any) {
    return res.json({ message: 'Hello from Kt' });
  }
}

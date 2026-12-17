import { Model } from '@kt/orm';

export class User extends Model {
  static table = 'users';
  static fillable = ['name', 'email', 'password'];
}

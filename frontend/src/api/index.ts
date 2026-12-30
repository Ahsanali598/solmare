import { mockApi } from '../mocks/mockApi';
import type { Dashboard, User } from './types';

/** What the screens need from the server. The REST version will replace the mock here. */
export interface Api {
  signIn(email: string, password: string): Promise<User>;
  getDashboard(): Promise<Dashboard>;
  setTaskDone(id: string, done: boolean): Promise<void>;
}

export const api: Api = mockApi;

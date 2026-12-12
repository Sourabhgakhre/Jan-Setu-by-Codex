import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AuthService } from '../src/auth.service';
import { hashPassword, verifyPassword } from '../src/password.util';
import { ChallengesService } from '../src/challenges.service';
import { SolutionsService } from '../src/solutions.service';
import { RolesGuard } from '../src/auth.guard';

const unavailablePrisma = {} as never;

test('password hashing verifies only the original secret', () => {
  const hash = hashPassword('correct horse battery');
  assert.notEqual(hash, 'correct horse battery');
  assert.equal(verifyPassword('correct horse battery', hash), true);
  assert.equal(verifyPassword('wrong secret', hash), false);
});

test('demo login issues an authenticated session and logout invalidates it', async () => {
  const auth = new AuthService(unavailablePrisma);
  const result = await auth.login({ email: 'citizen@demo.jansetu.local', password: 'JanSetuDemo!2026' });
  assert.equal(result.user.role, 'CITIZEN');
  assert.ok(await auth.authenticate(result.token));
  await auth.logout(result.token);
  assert.equal(await auth.authenticate(result.token), null);
});

test('demo identities are clearly labelled fictional and never expose hashes', async () => {
  const auth = new AuthService(unavailablePrisma);
  const accounts = auth.demoAccounts();
  assert.deepEqual(accounts.map(x => x.role), ['CITIZEN', 'INNOVATOR', 'OFFICIAL', 'ADMIN']);
  assert.ok(accounts.every(x => x.label.includes('Fictional') && !('passwordHash' in x)));
});

test('backend role guard rejects a citizen from an official review operation', () => {
  const guard = new RolesGuard({ getAllAndOverride: () => ['OFFICIAL', 'ADMIN'] } as never);
  const context = {
    getHandler: () => ({}), getClass: () => ({}),
    switchToHttp: () => ({ getRequest: () => ({ user: { id: 'citizen-1', role: 'CITIZEN' } }) }),
  } as never;
  assert.throws(() => guard.canActivate(context), /cannot perform this action/i);
});

test('challenge journey supports draft, submission, approval, and publication with human reasons', async () => {
  const notices = { notify: async () => undefined } as never;
  const service = new ChallengesService(unavailablePrisma, notices);
  const citizen = { id: 'demo-citizen', name: 'Aarav Sharma', role: 'CITIZEN' as const };
  const official = { id: 'demo-official', name: 'Demo Reviewer', role: 'OFFICIAL' as const };
  const draft = await service.create({ title: 'Improve the neighborhood reading room', summary: 'Residents need dependable opening hours and accessible learning materials.', description: 'Families and students need clear information about the reading room schedule, shared book availability, and accessible materials for different reading needs.', location: 'Mysuru, Karnataka', category: 'EDUCATION' }, citizen);
  assert.equal(draft.status, 'DRAFT');
  assert.equal((await service.submit(draft.id, citizen)).status, 'SUBMITTED');
  assert.equal((await service.transition(draft.id, 'APPROVED', 'The community need and proposed scope are clear.', official)).status, 'APPROVED');
  assert.equal((await service.transition(draft.id, 'PUBLISHED', 'Published after authorized human review.', official)).status, 'PUBLISHED');
});

test('solution journey supports submission and authorized human selection', async () => {
  const notices = { notify: async () => undefined } as never;
  const challenges = new ChallengesService(unavailablePrisma, notices);
  const solutions = new SolutionsService(unavailablePrisma, challenges, notices);
  const innovator = { id: 'demo-innovator', name: 'Mira Iyer', email: 'innovator@demo.jansetu.local', role: 'INNOVATOR' as const, profile: null };
  const official = { id: 'demo-official', name: 'Demo Reviewer', email: 'official@demo.jansetu.local', role: 'OFFICIAL' as const, profile: null };
  const draft = await solutions.create('water-01', innovator, { title: 'A shared water timing board', summary: 'Residents can follow reliable local service schedule updates.', approach: 'Coordinate a noticeboard with verified service timing, resident volunteers, and clear updates when maintenance affects a neighborhood.' });
  assert.equal(draft.status, 'DRAFT');
  assert.equal((await solutions.submit(draft.id, innovator)).status, 'SUBMITTED');
  assert.equal((await solutions.review(draft.id, 'SELECTED', 'The approach is practical and suitable for a community pilot.', official)).status, 'SELECTED');
  assert.equal((await challenges.get('water-01')).status, 'SOLUTION_SELECTED');
});

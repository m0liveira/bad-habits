import type { Repository } from '@/data/repository';
import { createFakeRepository } from '../../../test/fakeRepository';
import { makeHabit, makeRevision } from '../../../test/factories';
import { handleResponse, type ResponseLike } from '../responses';

const today = '2026-11-26';

function repoWithCount(): Repository {
  const repo = createFakeRepository();
  repo.createHabit(
    makeHabit({ id: 'push', measure: 'count', createdOn: '2026-11-20' }),
    makeRevision({ habitId: 'push', effectiveFrom: '2026-11-20' }),
    null,
  );
  return repo;
}

const response = (
  actionIdentifier: string,
  data: Record<string, unknown>,
  delivered = 1_700_000_000_000,
): ResponseLike => ({
  actionIdentifier,
  notification: { date: delivered, request: { identifier: 'reminder:push:4', content: { data } } },
});

const countOf = (repo: Repository) => repo.loadAll()[0].logs.length;

describe('handleResponse', () => {
  it('logs an action once, even when both the listener and the task deliver it', () => {
    const repo = repoWithCount();
    const r = response('plus-one', { habitId: 'push' });
    expect(handleResponse(r, repo, today)).toEqual({ kind: 'logged' });
    expect(handleResponse(r, repo, today)).toEqual({ kind: 'duplicate' });
    expect(countOf(repo)).toBe(1);
  });

  it('logs the same action again for a later delivery of the reminder', () => {
    const repo = repoWithCount();
    handleResponse(response('plus-one', { habitId: 'push' }, 1), repo, today);
    handleResponse(response('plus-one', { habitId: 'push' }, 2), repo, today);
    expect(countOf(repo)).toBe(2);
  });

  it('does not mark a response handled when the log write fails, so a retry logs it', () => {
    const repo = repoWithCount();
    const addLog = repo.addLog.bind(repo);
    repo.addLog = jest.fn(() => {
      throw new Error('disk full');
    });
    const r = response('plus-one', { habitId: 'push' });
    expect(() => handleResponse(r, repo, today)).toThrow('disk full');
    repo.addLog = addLog;
    expect(handleResponse(r, repo, today)).toEqual({ kind: 'logged' });
    expect(countOf(repo)).toBe(1);
  });

  it('reports ignored actions without writing', () => {
    const repo = repoWithCount();
    expect(handleResponse(response('plus-one', { habitId: 'gone' }), repo, today)).toEqual({
      kind: 'ignored',
    });
    expect(handleResponse(response('plus-one', {}, 7), repo, today)).toEqual({ kind: 'ignored' });
    expect(countOf(repo)).toBe(0);
  });

  it('turns a plain tap into where to open', () => {
    const repo = repoWithCount();
    const tap = 'expo.modules.notifications.actions.DEFAULT';
    expect(
      handleResponse(response(tap, { habitId: 'save', url: '/habit/save?log=1' }), repo, today),
    ).toEqual({ kind: 'open', url: '/habit/save?log=1' });
    expect(handleResponse(response(tap, {}, 5), repo, today)).toEqual({ kind: 'open', url: null });
    expect(handleResponse(response(tap, {}, 5), repo, today)).toEqual({ kind: 'duplicate' });
  });
});

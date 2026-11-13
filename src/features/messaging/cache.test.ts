import { QueryClient } from '@tanstack/react-query';
import type { Message } from '@/types/api';
import {
  flattenMessages,
  markDeleted,
  messagesKey,
  upsertMessage,
  type MessagePages,
} from './cache';

const msg = (id: string, body = id) => ({ id, channelId: 'c', body, deletedAt: null }) as Message;

describe('message cache', () => {
  const setup = () => {
    const qc = new QueryClient();
    // newest page first; each page oldest → newest
    qc.setQueryData<MessagePages>(messagesKey('c'), {
      pages: [
        [msg('3'), msg('4')],
        [msg('1'), msg('2')],
      ],
      pageParams: [undefined, '3'],
    });
    return qc;
  };
  const list = (qc: QueryClient) =>
    flattenMessages(qc.getQueryData<MessagePages>(messagesKey('c')));

  it('flattens oldest → newest', () => {
    expect(list(setup()).map((m) => m.id)).toEqual(['1', '2', '3', '4']);
  });

  it('appends new messages and dedupes repeats (own send + realtime echo)', () => {
    const qc = setup();
    upsertMessage(qc, msg('5'));
    upsertMessage(qc, msg('5', 'edited'));
    expect(list(qc).map((m) => [m.id, m.body])).toEqual([
      ['1', '1'],
      ['2', '2'],
      ['3', '3'],
      ['4', '4'],
      ['5', 'edited'],
    ]);
  });

  it('turns deleted messages into tombstones', () => {
    const qc = setup();
    markDeleted(qc, 'c', '2');
    expect(list(qc)[1]).toMatchObject({ id: '2', body: '', deletedAt: expect.any(String) });
  });
});

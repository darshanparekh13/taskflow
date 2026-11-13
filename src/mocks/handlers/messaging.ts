import { z } from 'zod';
import { activeUser, requireUser, rolePermissions } from '../auth';
import {
  channelAccess,
  channelRole,
  channelsOf,
  createMessage,
  emitTyping,
  stateOf,
} from '../chat-ops';
import { getDb, nowIso, type ChannelRecord } from '../db';
import { created, fail, forbidden, notFound, ok, success } from '../http';
import { can } from '@/lib/permissions';
import { emit } from '../realtime';
import type { MockRouter } from '../router';
import { newId } from '../seed/rng';
import { toChannel, toMessage } from '../serialize';
import { parseBody } from '../validate';

const body = z.string().trim().min(1, 'Message cannot be empty').max(10000);

function loadMessage(id: string) {
  return getDb().messages.find((m) => m.id === id) ?? notFound('Message');
}

export function registerMessaging(router: MockRouter) {
  router.add('GET /channels', (ctx) => {
    const user = requireUser(ctx);
    const type = ctx.query.get('type');
    const db = getDb();
    const rows = channelsOf(user.id)
      .filter((c) => !type || c.type === type)
      .map((c) => toChannel(db, c, user.id))
      .sort((a, b) =>
        (b.lastMessage?.createdAt ?? b.createdAt).localeCompare(
          a.lastMessage?.createdAt ?? a.createdAt,
        ),
      );
    return ok(rows);
  });

  router.add('POST /channels', (ctx) => {
    const user = requireUser(ctx);
    const input = parseBody(
      z.object({
        type: z.enum(['GROUP', 'DIRECT']),
        name: z.string().trim().max(60).nullable().optional(),
        memberIds: z.array(z.string()),
      }),
      ctx.body,
    );
    const db = getDb();
    const memberIds = [...new Set([user.id, ...input.memberIds])];
    if (memberIds.some((id) => !activeUser(db, id)))
      fail('VALIDATION_ERROR', 'All members must be active users', [
        { field: 'memberIds', message: 'Unknown or inactive user' },
      ]);
    if (input.type === 'DIRECT') {
      if (memberIds.length !== 2)
        fail('VALIDATION_ERROR', 'A direct message has exactly one other person', [
          { field: 'memberIds', message: 'Pick one person' },
        ]);
      // DIRECT returns the existing conversation if there is one (§4.11)
      const existing = db.channels.find(
        (c) =>
          c.type === 'DIRECT' &&
          c.memberIds.length === 2 &&
          memberIds.every((id) => c.memberIds.includes(id)),
      );
      if (existing) return ok(toChannel(db, existing, user.id));
    } else if (!input.name) {
      fail('VALIDATION_ERROR', 'Group name is required', [{ field: 'name', message: 'Required' }]);
    }
    const channel: ChannelRecord = {
      id: newId(),
      type: input.type,
      name: input.type === 'GROUP' ? input.name! : null,
      projectId: null,
      memberIds,
      createdAt: nowIso(),
    };
    db.channels.push(channel);
    return created(toChannel(db, channel, user.id));
  });

  router.add('GET /channels/:channelId', (ctx) => {
    const user = requireUser(ctx);
    return ok(toChannel(getDb(), channelAccess(user, ctx.params.channelId!), user.id));
  });

  router.add('PATCH /channels/:channelId', (ctx) => {
    const user = requireUser(ctx);
    const channel = channelAccess(user, ctx.params.channelId!);
    const input = parseBody(
      z.object({
        name: z.string().trim().min(1).max(60).nullable().optional(),
        isMuted: z.boolean().optional(),
      }),
      ctx.body,
    );
    if (input.name !== undefined) {
      if (channel.type !== 'GROUP') fail('CONFLICT', 'Only group channels can be renamed');
      channel.name = input.name;
    }
    if (input.isMuted !== undefined) stateOf(user.id, channel.id).isMuted = input.isMuted;
    return ok(toChannel(getDb(), channel, user.id));
  });

  router.add('POST /channels/:channelId/members', (ctx) => {
    const user = requireUser(ctx);
    const channel = channelAccess(user, ctx.params.channelId!);
    if (channel.type !== 'GROUP')
      fail(
        'CONFLICT',
        channel.type === 'PROJECT'
          ? 'Project channel members follow the project members'
          : 'Direct messages cannot have more people',
      );
    const { userId } = parseBody(z.object({ userId: z.string().min(1) }), ctx.body);
    if (!activeUser(getDb(), userId))
      fail('VALIDATION_ERROR', 'User not found or inactive', [
        { field: 'userId', message: 'Pick an active user' },
      ]);
    if (!channel.memberIds.includes(userId)) channel.memberIds.push(userId);
    return ok(toChannel(getDb(), channel, user.id));
  });

  router.add('DELETE /channels/:channelId/members/:userId', (ctx) => {
    const user = requireUser(ctx);
    const channel = channelAccess(user, ctx.params.channelId!);
    if (channel.type !== 'GROUP')
      fail('CONFLICT', 'Members can only be removed from group channels');
    channel.memberIds = channel.memberIds.filter((id) => id !== ctx.params.userId);
    return ok(toChannel(getDb(), channel, user.id));
  });

  router.add('GET /channels/:channelId/messages', (ctx) => {
    const user = requireUser(ctx);
    const channel = channelAccess(user, ctx.params.channelId!);
    const limit = Math.min(100, Math.max(1, Number(ctx.query.get('limit')) || 30));
    const before = ctx.query.get('before');
    let rows = getDb()
      .messages.filter((m) => m.channelId === channel.id)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    if (before) {
      const idx = rows.findIndex((m) => m.id === before);
      if (idx < 0)
        fail('VALIDATION_ERROR', 'Unknown cursor', [
          { field: 'before', message: 'Unknown message id' },
        ]);
      rows = rows.slice(0, idx);
    }
    // cursor page: the `limit` messages just before the cursor, oldest → newest
    return ok(rows.slice(-limit).map((m) => toMessage(getDb(), m)));
  });

  router.add('POST /channels/:channelId/messages', (ctx) => {
    const user = requireUser(ctx);
    const channel = channelAccess(user, ctx.params.channelId!);
    const input = parseBody(
      z.object({
        body,
        attachmentIds: z
          .array(z.string())
          .max(0, 'Attachments arrive with files (Phase 6)')
          .optional(),
        replyToMessageId: z.string().nullable().optional(),
        mentions: z.array(z.string()).optional(),
      }),
      ctx.body,
    );
    return created(toMessage(getDb(), createMessage(user, channel, input)));
  });

  router.add('PATCH /messages/:messageId', (ctx) => {
    const user = requireUser(ctx);
    const message = loadMessage(ctx.params.messageId!);
    const channel = channelAccess(user, message.channelId);
    if (message.senderId !== user.id) forbidden('Only the sender can edit a message');
    if (message.deletedAt) fail('CONFLICT', 'Deleted messages cannot be edited');
    message.body = parseBody(z.object({ body }), ctx.body).body;
    message.editedAt = nowIso();
    const data = toMessage(getDb(), message);
    emit(channel.memberIds, { type: 'message.updated', data });
    return ok(data);
  });

  router.add('DELETE /messages/:messageId', (ctx) => {
    const user = requireUser(ctx);
    const message = loadMessage(ctx.params.messageId!);
    const channel = channelAccess(user, message.channelId);
    const allowed = can('message.delete', {
      user,
      authorId: message.senderId,
      projectRole: channelRole(channel, user.id),
      rolePermissions: rolePermissions(getDb()),
    });
    if (!allowed) forbidden('Only the sender or a project manager can delete this message');
    // tombstone keeps replies intact (docs/API_SPEC_CHANGES.md #5)
    Object.assign(message, { deletedAt: nowIso(), body: '', attachmentIds: [], reactions: [] });
    emit(channel.memberIds, {
      type: 'message.deleted',
      data: { id: message.id, channelId: channel.id },
    });
    return success();
  });

  router.add('POST /messages/:messageId/reactions', (ctx) => {
    const user = requireUser(ctx);
    const message = loadMessage(ctx.params.messageId!);
    const channel = channelAccess(user, message.channelId);
    if (message.deletedAt) fail('CONFLICT', 'Cannot react to a deleted message');
    const { emoji } = parseBody(z.object({ emoji: z.string().min(1).max(16) }), ctx.body);
    const r = message.reactions.find((x) => x.emoji === emoji);
    if (!r) message.reactions.push({ emoji, userIds: [user.id] });
    else
      r.userIds = r.userIds.includes(user.id)
        ? r.userIds.filter((id) => id !== user.id)
        : [...r.userIds, user.id];
    message.reactions = message.reactions.filter((x) => x.userIds.length);
    const data = toMessage(getDb(), message);
    emit(channel.memberIds, { type: 'message.updated', data });
    return ok(data);
  });

  router.add('POST /channels/:channelId/read', (ctx) => {
    const user = requireUser(ctx);
    const channel = channelAccess(user, ctx.params.channelId!);
    const { lastReadMessageId } = parseBody(
      z.object({ lastReadMessageId: z.string().min(1) }),
      ctx.body,
    );
    const message =
      getDb().messages.find((m) => m.id === lastReadMessageId && m.channelId === channel.id) ??
      notFound('Message');
    const state = stateOf(user.id, channel.id);
    if (!state.lastReadAt || message.createdAt > state.lastReadAt)
      state.lastReadAt = message.createdAt;
    return ok({ unreadCount: 0 as const });
  });

  router.add('POST /channels/:channelId/typing', (ctx) => {
    const user = requireUser(ctx);
    emitTyping(user, channelAccess(user, ctx.params.channelId!));
    return success();
  });
}

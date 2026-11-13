import { alive, memberRole } from './access';
import { authorize } from './auth';
import {
  getDb,
  nowIso,
  type ChannelRecord,
  type ChannelStateRecord,
  type MessageRecord,
  type UserRecord,
} from './db';
import { fail, forbidden, notFound } from './http';
import { notify } from './notify';
import { emit } from './realtime';
import { newId } from './seed/rng';
import { summaryOf, toMessage } from './serialize';

export const loadChannel = (id: string) =>
  getDb().channels.find((c) => c.id === id) ?? notFound('Channel');

/** 🔒 member: only channel members may read or act in a channel. */
export function channelAccess(user: UserRecord, channelId: string): ChannelRecord {
  const channel = loadChannel(channelId);
  if (!channel.memberIds.includes(user.id)) forbidden('You are not a member of this channel');
  return channel;
}

export function stateOf(userId: string, channelId: string): ChannelStateRecord {
  const db = getDb();
  let state = db.channelStates.find((s) => s.channelId === channelId && s.userId === userId);
  if (!state) {
    state = { channelId, userId, lastReadAt: null, isMuted: false };
    db.channelStates.push(state);
  }
  return state;
}

/** Project role in the channel's project (for MANAGER+ moderation); null for groups/DMs. */
export const channelRole = (channel: ChannelRecord, userId: string) =>
  channel.projectId ? memberRole(getDb(), channel.projectId, userId) : null;

export const channelLabel = (channel: ChannelRecord) =>
  channel.type === 'DIRECT' ? 'a direct message' : `#${channel.name}`;

interface MessageInput {
  body: string;
  attachmentIds?: string[];
  replyToMessageId?: string | null;
  mentions?: string[];
}

export function createMessage(
  sender: UserRecord,
  channel: ChannelRecord,
  input: MessageInput,
): MessageRecord {
  authorize(sender, 'message.send'); // GUEST is read-only (§5)
  const db = getDb();
  if (
    input.replyToMessageId &&
    !db.messages.some((m) => m.id === input.replyToMessageId && m.channelId === channel.id)
  ) {
    fail('VALIDATION_ERROR', 'Reply target is not in this channel', [
      { field: 'replyToMessageId', message: 'Unknown message' },
    ]);
  }
  const mentions = [...new Set(input.mentions ?? [])].filter((id) =>
    channel.memberIds.includes(id),
  );
  // attachments: files the sender uploaded, not yet sent, from this channel's project (or none)
  const files = (input.attachmentIds ?? []).map((id) =>
    db.files.find((f) => f.id === id && !f.deletedAt),
  );
  if (
    files.some(
      (f) =>
        !f ||
        f.messageId ||
        f.versions[0]!.uploadedById !== sender.id ||
        (f.projectId && f.projectId !== channel.projectId),
    )
  ) {
    fail('VALIDATION_ERROR', 'Attachments must be your own new uploads', [
      { field: 'attachmentIds', message: 'Invalid attachment' },
    ]);
  }
  const message: MessageRecord = {
    id: newId(),
    channelId: channel.id,
    senderId: sender.id,
    body: input.body,
    attachmentIds: input.attachmentIds ?? [],
    replyToMessageId: input.replyToMessageId ?? null,
    mentions,
    reactions: [],
    editedAt: null,
    deletedAt: null,
    createdAt: nowIso(),
  };
  db.messages.push(message);
  for (const f of files) f!.messageId = message.id;
  stateOf(sender.id, channel.id).lastReadAt = message.createdAt; // your own message is read
  emit(channel.memberIds, { type: 'message.created', data: toMessage(db, message) });

  const preview = input.body.slice(0, 140);
  const common = {
    entityType: 'PROJECT' as const,
    entityId: channel.projectId ?? channel.id,
    projectId: channel.projectId,
    actor: sender,
  };
  notify({
    ...common,
    userIds: mentions,
    type: 'MESSAGE',
    title: `${sender.name} mentioned you in ${channelLabel(channel)}`,
    body: preview,
  });
  if (channel.type === 'DIRECT') {
    const others = channel.memberIds.filter(
      (id) => !mentions.includes(id) && !stateOf(id, channel.id).isMuted,
    );
    notify({
      ...common,
      userIds: others,
      type: 'MESSAGE',
      title: `New message from ${sender.name}`,
      body: preview,
    });
  }
  return message;
}

export function emitTyping(user: UserRecord, channel: ChannelRecord) {
  emit(
    channel.memberIds.filter((id) => id !== user.id),
    { type: 'typing', data: { channelId: channel.id, user: summaryOf(getDb(), user.id) } },
  );
}

/** Channels a user belongs to (project channels only for live projects). */
export function channelsOf(userId: string) {
  const db = getDb();
  const live = new Set(alive(db.projects).map((p) => p.id));
  return db.channels.filter(
    (c) => c.memberIds.includes(userId) && (!c.projectId || live.has(c.projectId)),
  );
}

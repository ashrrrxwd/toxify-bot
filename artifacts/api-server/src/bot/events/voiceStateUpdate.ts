import { Events, VoiceState, ChannelType, PermissionFlagsBits } from "discord.js";
import {
  getGuildSettings,
  addVoicemasterChannel,
  removeVoicemasterChannel,
  isVoicemasterChannel,
  voiceJoin,
  voiceLeave,
} from "../store.js";
import { logger } from "../../lib/logger.js";

export const event = {
  name: Events.VoiceStateUpdate,
  once: false,
  async execute(oldState: VoiceState, newState: VoiceState): Promise<void> {
    const guild = newState.guild;
    const settings = getGuildSettings(guild.id);
    const member = newState.member ?? oldState.member;
    if (!member || member.user.bot) return;

    // ── Voice time tracking ────────────────────────────────────────────────
    const joinedChannel = !oldState.channelId && newState.channelId;
    const leftChannel = oldState.channelId && !newState.channelId;
    const switched = oldState.channelId && newState.channelId && oldState.channelId !== newState.channelId;

    if (joinedChannel && newState.channelId) {
      voiceJoin(member.id, guild.id, newState.channelId);
    } else if (leftChannel) {
      voiceLeave(member.id, guild.id);
    } else if (switched && oldState.channelId && newState.channelId) {
      voiceLeave(member.id, guild.id);
      voiceJoin(member.id, guild.id, newState.channelId);
    }

    // ── VoiceMaster ────────────────────────────────────────────────────────
    if (!settings.voicemasterChannelId) return;

    if (newState.channelId === settings.voicemasterChannelId) {
      try {
        const parentId = settings.voicemasterCategoryId ?? newState.channel?.parentId ?? undefined;
        const newChannel = await guild.channels.create({
          name: `${member.displayName}'s Channel`,
          type: ChannelType.GuildVoice,
          parent: parentId,
          userLimit: 0,
          permissionOverwrites: [
            {
              id: member.id,
              allow: [
                PermissionFlagsBits.ManageChannels,
                PermissionFlagsBits.MuteMembers,
                PermissionFlagsBits.DeafenMembers,
                PermissionFlagsBits.MoveMembers,
              ],
            },
          ],
        });
        await member.voice.setChannel(newChannel);
        addVoicemasterChannel(newChannel.id, member.id);
        logger.info({ channelId: newChannel.id, userId: member.id }, "VoiceMaster channel created");
      } catch (err) {
        logger.warn({ err }, "Failed to create VoiceMaster channel");
      }
    }

    if (oldState.channelId && isVoicemasterChannel(oldState.channelId)) {
      try {
        const oldChannel = oldState.channel;
        if (oldChannel && oldChannel.members.size === 0) {
          await oldChannel.delete();
          removeVoicemasterChannel(oldState.channelId);
          logger.info({ channelId: oldState.channelId }, "VoiceMaster channel deleted (empty)");
        }
      } catch (err) {
        logger.warn({ err }, "Failed to delete empty VoiceMaster channel");
      }
    }
  },
};

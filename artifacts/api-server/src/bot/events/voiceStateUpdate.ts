import { Events, VoiceState, ChannelType, PermissionFlagsBits } from "discord.js";
import { getGuildSettings, addVoicemasterChannel, removeVoicemasterChannel, isVoicemasterChannel } from "../store.js";
import { logger } from "../../lib/logger.js";

export const event = {
  name: Events.VoiceStateUpdate,
  once: false,
  async execute(oldState: VoiceState, newState: VoiceState): Promise<void> {
    const guild = newState.guild;
    const settings = getGuildSettings(guild.id);

    if (!settings.voicemasterChannelId) return;

    const member = newState.member;
    if (!member) return;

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

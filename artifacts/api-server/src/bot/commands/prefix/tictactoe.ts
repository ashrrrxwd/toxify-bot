import {
  Message,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ButtonInteraction,
} from "discord.js";
import { createTTTGame, getTTTGame, updateTTTGame, deleteTTTGame, TTTGame } from "../../store.js";

async function reply(msg: Message, content: string | object): Promise<void> {
  if (typeof content === "string") await msg.reply(content).catch(() => null);
  else await msg.reply(content as any).catch(() => null);
}

const EMOJI = { X: "❌", O: "⭕", null: "⬜" } as const;

function checkWinner(board: (null | "X" | "O")[]): "X" | "O" | "draw" | null {
  const wins = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
  for (const [a,b,c] of wins) {
    if (board[a] && board[a] === board[b] && board[b] === board[c]) return board[a] as "X" | "O";
  }
  if (board.every(Boolean)) return "draw";
  return null;
}

function buildBoard(game: TTTGame, disabled = false): ActionRowBuilder<ButtonBuilder>[] {
  const rows: ActionRowBuilder<ButtonBuilder>[] = [];
  for (let row = 0; row < 3; row++) {
    const actionRow = new ActionRowBuilder<ButtonBuilder>();
    for (let col = 0; col < 3; col++) {
      const idx = row * 3 + col;
      const cell = game.board[idx];
      actionRow.addComponents(
        new ButtonBuilder()
          .setCustomId(`ttt_${idx}`)
          .setEmoji(cell ? (cell === "X" ? "❌" : "⭕") : "⬜")
          .setStyle(cell === "X" ? ButtonStyle.Danger : cell === "O" ? ButtonStyle.Primary : ButtonStyle.Secondary)
          .setDisabled(disabled || cell !== null)
      );
    }
    rows.push(actionRow);
  }
  return rows;
}

function buildEmbed(game: TTTGame, status: string, color: number): EmbedBuilder {
  const xUser = `<@${game.playerX}>`;
  const oUser = `<@${game.playerO}>`;
  return new EmbedBuilder()
    .setColor(color)
    .setTitle("⬜ TicTacToe")
    .addFields(
      { name: "❌ X", value: xUser, inline: true },
      { name: "⭕ O", value: oUser, inline: true },
      { name: "Status", value: status, inline: false }
    ).setTimestamp();
}

export async function handleTicTacToe(message: Message, args: string[]): Promise<void> {
  if (!message.guildId) return;
  const opponent = message.mentions.users.first();
  if (!opponent) { await reply(message, "Usage: `,tictactoe @user`"); return; }
  if (opponent.id === message.author.id) { await reply(message, "❌ You can't play against yourself!"); return; }
  if (opponent.bot) { await reply(message, "❌ You can't play against a bot!"); return; }

  const game: Omit<TTTGame, never> = {
    board: new Array(9).fill(null),
    playerX: message.author.id,
    playerO: opponent.id,
    currentTurn: "X",
    guildId: message.guildId,
  };

  const fakeGame = game as TTTGame;
  const embed = buildEmbed(fakeGame, `${message.author}'s turn ❌`, 0x5865f2);
  const sentMsg = await message.reply({ embeds: [embed], components: buildBoard(fakeGame) }).catch(() => null);
  if (!sentMsg) return;

  createTTTGame(sentMsg.id, message.author.id, opponent.id, message.guildId);
}

export async function handleTTTButton(interaction: ButtonInteraction): Promise<void> {
  const idx = parseInt(interaction.customId.replace("ttt_", ""));
  const game = getTTTGame(interaction.message.id);
  if (!game) { await interaction.reply({ content: "❌ Game not found.", ephemeral: true }); return; }

  const currentPlayerId = game.currentTurn === "X" ? game.playerX : game.playerO;
  if (interaction.user.id !== currentPlayerId) {
    await interaction.reply({ content: "❌ It's not your turn!", ephemeral: true }); return;
  }

  game.board[idx] = game.currentTurn;
  const winner = checkWinner(game.board);

  if (winner) {
    deleteTTTGame(interaction.message.id);
    if (winner === "draw") {
      const embed = buildEmbed(game, "🤝 It's a **draw**!", 0xf1c40f);
      await interaction.update({ embeds: [embed], components: buildBoard(game, true) });
    } else {
      const winnerId = winner === "X" ? game.playerX : game.playerO;
      const embed = buildEmbed(game, `🎉 <@${winnerId}> wins!`, 0x2ecc71);
      await interaction.update({ embeds: [embed], components: buildBoard(game, true) });
    }
    return;
  }

  game.currentTurn = game.currentTurn === "X" ? "O" : "X";
  updateTTTGame(interaction.message.id, game);

  const nextId = game.currentTurn === "X" ? game.playerX : game.playerO;
  const embed = buildEmbed(game, `<@${nextId}>'s turn ${game.currentTurn === "X" ? "❌" : "⭕"}`, 0x5865f2);
  await interaction.update({ embeds: [embed], components: buildBoard(game) });
}

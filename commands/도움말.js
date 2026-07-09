const {
  SlashCommandBuilder,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
} = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('도움말')
    .setDescription('Nova 봇의 기능을 안내합니다.'),

  async execute(interaction) {
    const embed = new EmbedBuilder()
      .setTitle('🌙 Nova 도움말')
      .setDescription('슬래시 명령어 기반의 가벼운 서버 보조 봇입니다.')
      .addFields(
        { name: '/도움말', value: '명령어 목록을 확인합니다.' },
        { name: '/검색', value: '자동완성으로 항목을 찾아봅니다.' },
      )
      .setFooter({ text: 'Nova • 필요한 기능만 가볍게 실행합니다.' });

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId('help_commands')
        .setLabel('명령어 보기')
        .setStyle(ButtonStyle.Primary),

      new ButtonBuilder()
        .setCustomId('help_close')
        .setLabel('닫기')
        .setStyle(ButtonStyle.Secondary),
    );

    await interaction.reply({
      embeds: [embed],
      components: [row],
      ephemeral: true,
    });
  },
};
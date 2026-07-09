const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('핑')
    .setDescription('봇과 Discord 서버의 응답 속도를 확인합니다.'),

  async execute(interaction) {
    const sent = await interaction.reply({
      content: '핑을 확인하는 중...',
      fetchReply: true,
    });

    const responseLatency = sent.createdTimestamp - interaction.createdTimestamp;
    const websocketLatency = Math.round(interaction.client.ws.ping);

    const embed = new EmbedBuilder()
      .setTitle('🏓 Nova Ping')
      .setDescription('현재 봇 연결 상태입니다.')
      .addFields(
        {
          name: '응답 속도',
          value: `\`${responseLatency}ms\``,
          inline: true,
        },
        {
          name: 'Discord API',
          value: `\`${websocketLatency}ms\``,
          inline: true,
        },
      )
      .setFooter({ text: 'Nova • 상태 확인' })
      .setTimestamp();

    await interaction.editReply({
      content: null,
      embeds: [embed],
    });
  },
};
const {
  SlashCommandBuilder,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
} = require('discord.js');

const searchItems = require('../data/search-items');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('검색')
    .setDescription('서버 정보를 검색합니다.')
    .addStringOption((option) =>
      option
        .setName('검색어')
        .setDescription('찾을 항목을 입력하세요.')
        .setAutocomplete(true)
        .setRequired(true),
    ),

  async autocomplete(interaction) {
    const focused = interaction.options.getFocused().toLowerCase();

    const choices = searchItems
      .filter((item) => item.name.includes(focused))
      .slice(0, 25)
      .map((item) => ({
        name: item.name,
        value: item.value,
      }));

    await interaction.respond(choices);
  },

  async execute(interaction) {
    const value = interaction.options.getString('검색어');
    const item = searchItems.find((entry) => entry.value === value);

    if (!item) {
      return interaction.reply({
        content: '검색 결과를 찾지 못했습니다.',
        ephemeral: true,
      });
    }

    const embed = new EmbedBuilder()
      .setTitle(`🔎 ${item.name}`)
      .setDescription(item.description)
      .setFooter({ text: 'Nova 검색 결과' });

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`search_more:${item.value}`)
        .setLabel('자세히 보기')
        .setStyle(ButtonStyle.Primary),
    );

    await interaction.reply({
      embeds: [embed],
      components: [row],
      ephemeral: true,
    });
  },
};
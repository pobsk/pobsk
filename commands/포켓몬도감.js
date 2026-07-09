const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const fs = require('fs');
const path = require('path');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('포켓몬도감')
    .setDescription('도감 폴더 내 모든 데이터를 검색합니다.')
    .addStringOption(option => 
      option.setName('이름')
        .setDescription('포켓몬 이름')
        .setRequired(true)
    ),

  async execute(interaction) {
    await interaction.deferReply();
    const queryName = interaction.options.getString('이름').trim();
    const folderPath = '/home/container/data/json/pokedex';
    
    try {
      // 1. 폴더 내 모든 파일 목록 가져오기
      const files = fs.readdirSync(folderPath).filter(file => file.endsWith('.json'));
      let allPokemon = [];

      // 2. 모든 파일을 순회하며 데이터 합치기
      for (const file of files) {
        const filePath = path.join(folderPath, file);
        const fileContent = fs.readFileSync(filePath, 'utf-8');
        const data = JSON.parse(fileContent);
        // 데이터가 배열이면 합치고, 객체면 배열로 만들어 합침
        if (Array.isArray(data)) {
          allPokemon = allPokemon.concat(data);
        } else {
          allPokemon.push(data);
        }
      }

      // 3. 통합된 리스트에서 검색
      const pokemon = allPokemon.find(p => p.name === queryName);

      if (!pokemon) {
        return interaction.editReply({ content: `❌ 도감 내 모든 파일(${files.length}개)을 뒤져봤지만 **"${queryName}"** 정보를 찾을 수 없습니다.` });
      }

      // 4. 임베드 출력
      const embed = new EmbedBuilder()
        .setColor(0xEE1515)
        .setTitle(`📖 ${pokemon.name} 도감 정보`)
        .setThumbnail(pokemon.image || null)
        .addFields(
          { name: '✨ 타입', value: (pokemon.types || []).join(', '), inline: true },
          { name: '🔥 약점', value: (pokemon.weaknesses || []).join(', '), inline: true },
          { name: '🌱 진화', value: pokemon.evolution ? pokemon.evolution.text : '없음', inline: false }
        );

      await interaction.editReply({ embeds: [embed] });

    } catch (e) {
      console.error(e);
      await interaction.editReply({ content: `❌ 오류 발생: ${e.message}` });
    }
  }
};
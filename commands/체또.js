const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const fs = require('node:fs');
const path = require('node:path');

// 📂 데이터 저장 경로 설정 (/home/container/data/json/chetto.json)
const DATA_DIR = '/home/container/data/json';
const FILE_PATH = path.join(DATA_DIR, 'chetto.json');

// 디렉토리가 존재하지 않으면 자동으로 깊은 폴더까지 생성하는 함수
function ensureDirectoryExists(dirPath) {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
}

// 파일에서 체또 데이터를 안전하게 불러오는 함수
function loadData() {
  try {
    ensureDirectoryExists(DATA_DIR);
    if (fs.existsSync(FILE_PATH)) {
      const fileContent = fs.readFileSync(FILE_PATH, 'utf-8');
      return JSON.parse(fileContent);
    }
  } catch (error) {
    console.error('💾 [체또] 데이터를 불러오는 중 오류가 발생했습니다:', error);
  }
  return {}; // 파일이 없거나 에러가 나면 빈 객체{} 반환
}

// 변경된 데이터를 파일에 깔끔하게 저장하는 함수
function saveData(data) {
  try {
    ensureDirectoryExists(DATA_DIR);
    fs.writeFileSync(FILE_PATH, JSON.stringify(data, null, 2), 'utf-8');
  } catch (error) {
    console.error('💾 [체또] 데이터를 저장하는 중 오류가 발생했습니다:', error);
  }
}

// 유저 데이터가 없을 때 기본 체또 지갑을 생성해주는 함수
function getOrCreateUser(userId, data) {
  if (!data[userId]) {
    data[userId] = {
      points: 0,
      lastAttendance: null,
      winCount: 0,
    };
  }
  return data[userId];
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('체또')
    .setDescription('💰 체또 포인트 미니게임 시스템입니다.')
    .addSubcommand((sub) =>
      sub.setName('출석').setDescription('일일 출석 체크를 하고 포인트를 획득합니다.')
    )
    .addSubcommand((sub) =>
      sub.setName('정보').setDescription('내 현재 체또 포인트와 보유 자산을 확인합니다.')
    )
    .addSubcommand((sub) =>
      sub.setName('뽑기').setDescription('100 포인트를 사용하여 체또 복권을 한 장 뽑습니다.')
    ),

  async execute(interaction) {
    const subcommand = interaction.options.getSubcommand();
    const userId = interaction.user.id;
    
    // 1. 파일에서 최신 데이터 불러오기
    const data = loadData();
    const user = getOrCreateUser(userId, data);

    // ----------------------------------------------------
    // [1] /체또 출석
    // ----------------------------------------------------
    if (subcommand === '출석') {
      const today = new Date().toDateString(); // 오늘 날짜 저장 (하루 1회 제한용)

      if (user.lastAttendance === today) {
        return interaction.reply({
          content: '❌ **하루 한 번만 가능해요!** 오늘은 이미 출석체크를 하셨습니다. 내일 다시 시도해 주세요.',
          ephemeral: true,
        });
      }

      // 100 ~ 500 사이의 무작위 포인트 지급
      const earnedPoints = Math.floor(Math.random() * 401) + 100;
      user.points += earnedPoints;
      user.lastAttendance = today;

      // 2. 변경사항 파일에 저장
      saveData(data);

      return interaction.reply({
        content: `✅ **${interaction.user.username}**님 출석 완료! **+${earnedPoints}P**를 획득했습니다! (보유: ${user.points.toLocaleString()}P)`,
      });
    }

    // ----------------------------------------------------
    // [2] /체또 정보
    // ----------------------------------------------------
    if (subcommand === '정보') {
      const displayName = interaction.member?.displayName || interaction.user.username;
      
      const embed = new EmbedBuilder()
        .setColor(0x00FF7F)
        .setTitle(`📋 ${displayName}님의 체또 지갑`)
        .addFields(
          { name: '💰 현재 포인트', value: `\`${user.points.toLocaleString()} P\``, inline: true },
          { name: '🎫 복권 1등 당첨', value: `\`${user.winCount} 회\``, inline: true },
          { name: '📅 최근 출석일', value: user.lastAttendance ? `\`${user.lastAttendance}\`` : '`기록 없음`', inline: false }
        )
        .setFooter({ text: 'Nova 체또 시스템' })
        .setTimestamp();

      return interaction.reply({ embeds: [embed] });
    }

    // ----------------------------------------------------
    // [3] /체또 뽑기 (복권)
    // ----------------------------------------------------
    if (subcommand === '뽑기') {
      if (user.points < 100) {
        return interaction.reply({
          content: '❌ **포인트 부족!** 복권을 뽑으려면 최소 **100P**가 필요합니다. (/체또 출석)',
          ephemeral: true,
        });
      }

      // 100포인트 차감
      user.points -= 100;

      // 확률 계산 (0 ~ 99.99 난수)
      const rand = Math.random() * 100;
      let resultMessage = '';
      let reward = 0;
      let embedColor = 0x808080; // 기본 꽝 색상 (회색)

      if (rand < 1) { // 1% 확률 1등
        reward = 5000;
        user.winCount += 1;
        embedColor = 0xFFD700; // 골드
        resultMessage = `🎉 **[1등 당첨]** 미쳤다! 대박이 터졌습니다!\n**+5,000 P**를 획득하셨습니다!`;
      } else if (rand < 10) { // 9% 확률 2등
        reward = 500;
        embedColor = 0xC0C0C0; // 실버
        resultMessage = `⭐ **[2등 당첨]** 오! 축하합니다!\n**+500 P**를 획득하셨습니다!`;
      } else if (rand < 40) { // 30% 확률 3등
        reward = 150;
        embedColor = 0xCD7F32; // 브론즈
        resultMessage = `✨ **[3등 당첨]** 본전 이상은 쳤네요!\n**+150 P**를 획득하셨습니다!`;
      } else { // 60% 확률 꽝
        resultMessage = `😢 **[꽝]** 아쉽게도 낙첨되었습니다.\n다음 기회를 노려보세요!`;
      }

      user.points += reward;

      // 2. 변경사항 파일에 저장
      saveData(data);

      const embed = new EmbedBuilder()
        .setColor(embedColor)
        .setTitle('🎫 체또 복권 결과')
        .setDescription(`${interaction.user.username}님의 복권 결과입니다.\n\n${resultMessage}`)
        .addFields({ name: '💰 남은 자산', value: `\`${user.points.toLocaleString()} P\`` })
        .setTimestamp();

      return interaction.reply({ embeds: [embed] });
    }
  },
};
const { 
  SlashCommandBuilder, 
  EmbedBuilder, 
  ActionRowBuilder, 
  ButtonBuilder, 
  ButtonStyle, 
  ModalBuilder, 
  TextInputBuilder, 
  TextInputStyle,
  PermissionFlagsBits,
  ChannelType,
  ChannelSelectMenuBuilder
} = require('discord.js');
const fs = require('node:fs');
const path = require('node:path');

const DATA_DIR = '/home/container/data/json';
const FILE_PATH = path.join(DATA_DIR, 'chesik.json');

function ensureDirectoryExists(dirPath) {
  if (!fs.existsSync(dirPath)) fs.mkdirSync(dirPath, { recursive: true });
}

function loadData() {
  try {
    ensureDirectoryExists(DATA_DIR);
    let parsed = { stocks: {}, stockCodes: {}, coupons: {}, users: {}, settings: {} };
    
    if (fs.existsSync(FILE_PATH)) {
      const fileContent = fs.readFileSync(FILE_PATH, 'utf-8');
      parsed = JSON.parse(fileContent);
    }
    
    // 구조 안정화 및 필수 필드 보장
    if (!parsed.coupons) parsed.coupons = {};
    if (!parsed.stocks) parsed.stocks = {};
    if (!parsed.stockCodes) parsed.stockCodes = {}; 
    if (!parsed.users) parsed.users = {};
    if (!parsed.settings) {
      parsed.settings = { channelId: null, initPoints: 1000, allowEvents: true, minAttend: 100, maxAttend: 500 };
    } else {
      if (parsed.settings.initPoints === undefined) parsed.settings.initPoints = 1000;
      if (parsed.settings.allowEvents === undefined) parsed.settings.allowEvents = true;
      if (parsed.settings.minAttend === undefined) parsed.settings.minAttend = 100;
      if (parsed.settings.maxAttend === undefined) parsed.settings.maxAttend = 500;
    }

    const KNOWN_CODES = { 
      '루주라': '124', '대포무노': '224', '가디안': '282', 
      '이어룸': '428', '마스카나': '908', '글레이시아': '471',
      '이븐곰': '760', '이본곰': '760', '앱솔': '359'
    };

    let needsSave = false;
    for (const [name, code] of Object.entries(KNOWN_CODES)) {
      if (!parsed.stockCodes[name] || parsed.stockCodes[name] === '???') {
        parsed.stockCodes[name] = code;
        needsSave = true;
      }
    }

    if (Object.keys(parsed.stocks).length === 0) {
      const defaults = ['루주라', '대포무노', '가디안', '마스카나', '이어룸', '글레이시아'];
      defaults.forEach(name => { parsed.stocks[name] = 1000; });
      needsSave = true;
    }

    for (const name of Object.keys(parsed.stocks)) {
      if (!parsed.stockCodes[name]) {
        parsed.stockCodes[name] = '???';
        needsSave = true;
      }
    }

    if (needsSave) {
      fs.writeFileSync(FILE_PATH, JSON.stringify(parsed, null, 2), 'utf-8');
    }

    return parsed;
  } catch (error) {
    console.error('💾 [체식] 데이터 로드 실패:', error);
  }
  
  return { 
    stocks: {}, stockCodes: {}, coupons: {}, users: {}, 
    settings: { channelId: null, initPoints: 1000, allowEvents: true, minAttend: 100, maxAttend: 500 } 
  };
}

function saveData(data) {
  try {
    ensureDirectoryExists(DATA_DIR);
    fs.writeFileSync(FILE_PATH, JSON.stringify(data, null, 2), 'utf-8');
  } catch (error) {
    console.error('💾 [체식] 데이터 저장 실패:', error);
  }
}

function getOrCreateUser(userId, data) {
  const defaultPoints = data.settings?.initPoints ?? 1000;
  if (!data.users[userId]) {
    data.users[userId] = { points: defaultPoints, stocks: {}, lastAttendance: null };
  }
  if (!data.users[userId].stocks) data.users[userId].stocks = {};
  return data.users[userId];
}

function generateSettingsDashboard(data) {
  const channelId = data.settings?.channelId;
  const initPoints = data.settings?.initPoints ?? 1000;
  const allowEvents = data.settings?.allowEvents ?? true;
  const minAttend = data.settings?.minAttend ?? 100;
  const maxAttend = data.settings?.maxAttend ?? 500;

  const embed = new EmbedBuilder()
    .setColor(0x5865F2)
    .setTitle('⚙️ 체식 시스템 종합 관리자 데스크')
    .setDescription('하단의 버튼과 드롭다운 메뉴를 조작하여 서버 모의 주식 환경 설정을 실시간으로 제어합니다.')
    .addFields(
      { name: '📢 공지 전광판 채널', value: channelId ? `<#${channelId}>` : '`❌ 미지정 (공지 발송 안 됨)`', inline: true },
      { name: '💰 신규 가입 초기 자금', value: `\`${initPoints.toLocaleString()} P\``, inline: true },
      { name: '🎲 랜덤 이벤트 (상폐/재상장)', value: allowEvents ? '`🟢 무작위 발동 활성화`' : '`🔴 안정 최우선 (비활성화)`', inline: true },
      { name: '📅 일일 출석 보상 범위', value: `\`${minAttend.toLocaleString()} P\` ~ \`${maxAttend.toLocaleString()} P\` (랜덤 지급)`, inline: false }
    )
    .setFooter({ text: '체식 대시보드 제어판' })
    .setTimestamp();

  const channelSelect = new ChannelSelectMenuBuilder()
    .setCustomId('chesik:set_channel')
    .setPlaceholder('📢 시세 전광판 리포트를 송출할 채널을 고르세요...')
    .addChannelTypes(ChannelType.GuildText);
  
  const row1 = new ActionRowBuilder().addComponents(channelSelect);

  const btnInitPoints = new ButtonBuilder()
    .setCustomId('chesik:set_init_points')
    .setLabel('💰 초기 자금 수정')
    .setStyle(ButtonStyle.Secondary);

  const btnAttendPoints = new ButtonBuilder()
    .setCustomId('chesik:set_attend_points')
    .setLabel('📅 출석 보상 수정')
    .setStyle(ButtonStyle.Primary);

  const btnToggleEvents = new ButtonBuilder()
    .setCustomId('chesik:toggle_events')
    .setLabel(allowEvents ? '🎲 랜덤 이벤트 끄기' : '🎲 랜덤 이벤트 켜기')
    .setStyle(allowEvents ? ButtonStyle.Danger : ButtonStyle.Success);

  const row2 = new ActionRowBuilder().addComponents(btnInitPoints, btnAttendPoints, btnToggleEvents);

  return { embeds: [embed], components: [row1, row2] };
}

async function runDailyUpdate(client) {
  const data = loadData();
  const channelId = data.settings?.channelId;
  const allowEvents = data.settings?.allowEvents ?? true;
  
  if (!channelId) {
    console.error("❌ [체식] 전광판 채널이 지정되지 않았습니다.");
    return null;
  }
  
  const channel = await client.channels.fetch(channelId).catch(() => null);
  if (!channel) {
    console.error("❌ [체식] 채널을 찾을 수 없습니다.");
    return null;
  }

  const now = new Date();
  // 💡 [시간대 패치 반영] 한국 시간(KST) 기준으로 날짜 문자열(YYYY-MM-DD)을 정확하게 추출
  const todayStr = now.toLocaleDateString('ko-KR', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).replace(/\. /g, '-').replace(/\./, '');
  
  const embed = new EmbedBuilder()
    .setColor(0x00A8FF)
    .setTitle(`📈 일일 주식 시세 갱신 (${todayStr})`);

  let delistingText = '';
  let relistingText = '';
  let changeText = '📊 **일일 시세 변동**\n';

  const currentStocks = Object.keys(data.stocks);
  if (allowEvents && currentStocks.length > 2 && Math.random() < 0.05) {
    const target = currentStocks[Math.floor(Math.random() * currentStocks.length)];
    const code = data.stockCodes[target] || '???'; 
    const oldPrice = data.stocks[target];
    
    let totalInvestment = 0;
    let holdersCount = 0;

    for (const uId in data.users) {
      const qty = data.users[uId].stocks?.[target] || 0;
      if (qty > 0) {
        totalInvestment += qty * oldPrice;
        holdersCount++;
        delete data.users[uId].stocks[target];
      }
    }
    delete data.stocks[target]; 
    delistingText = `⛔ **상장폐지(가격 0)**\n⛔ **${target}** (${code}) 상장폐지 (가격 0) — 총 투자액 **${totalInvestment.toLocaleString()}P**, 보유자 **${holdersCount}명**\n\n`;
  }

  const missingStocks = Object.keys(data.stockCodes).filter(name => !data.stocks[name]);
  if (allowEvents && missingStocks.length > 0 && Math.random() < 0.15) {
    const target = missingStocks[Math.floor(Math.random() * missingStocks.length)];
    const code = data.stockCodes[target] || '???';
    data.stocks[target] = 1000; 
    relistingText = `🟢 **재상장(1,000P 복귀)**\n🟢 **${target}** (${code}) 재상장 (시작가 1,000P)\n\n`;
  }

  for (const [name, oldPrice] of Object.entries(data.stocks)) {
    const code = data.stockCodes[name] || '???'; 
    let changePercent = (Math.random() * 80 - 35) / 100;
    
    if (Math.random() < 0.05) changePercent = (0.3 + Math.random() * 0.4); 
    if (Math.random() < 0.05) changePercent = (-0.4 - Math.random() * 0.4); 

    let newPrice = Math.floor(oldPrice * (1 + changePercent));
    if (newPrice < 10) newPrice = 10;
    
    data.stocks[name] = newPrice;

    let totalShares = 0;
    for (const uId in data.users) {
      totalShares += data.users[uId].stocks?.[name] || 0;
    }

    const marketCap = totalShares * newPrice;
    const marketCapChange = totalShares * (newPrice - oldPrice);
    
    const actualChangePercent = (((newPrice - oldPrice) / oldPrice) * 100).toFixed(2);
    const sign = newPrice >= oldPrice ? '▲' : '▼';
    const capSign = marketCapChange >= 0 ? '+' : '';

    changeText += `${sign} **${name}** (${code}) ${oldPrice.toLocaleString()} → ${newPrice.toLocaleString()} (${newPrice >= oldPrice ? '+' : ''}${actualChangePercent}%)\n`;
    changeText += `시총 \`${marketCap.toLocaleString()}P\` 시총변화량 \`${capSign}${marketCapChange.toLocaleString()}P\`\n\n`;
  }

  let description = '';
  if (delistingText) description += delistingText;
  if (relistingText) description += relistingText;
  description += changeText;
  embed.setDescription(description);

  // 💡 하단의 timestamp도 한국 시간 표기 포맷에 맞게 안정적으로 동작하도록 Date 객체 유지
  const kstDate = new Date(now.getTime() + (9 * 60 * 60 * 1000));
  const ampm = kstDate.getUTCHours() >= 12 ? '오후' : '오전';
  const hours = kstDate.getUTCHours() % 12 || 12;
  const minutes = String(kstDate.getUTCMinutes()).padStart(2, '0');
  embed.setFooter({ text: `${todayStr} ${ampm} ${hours}:${minutes}` });

  saveData(data);
  await channel.send({ embeds: [embed] });
  return todayStr;
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('체식')
    .setDescription('📈 체식 모의 주식 및 포인트 시스템입니다.')
    .addSubcommand((sub) => sub.setName('출석').setDescription('일일 출석 체크를 진행하여 포인트를 얻습니다.'))
    .addSubcommand((sub) => sub.setName('정보').setDescription('내 자산 및 보유 주식을 확인합니다.'))
    .addSubcommand((sub) => sub.setName('시세').setDescription('📊 현재 주식 시장의 전광판 실시간 시세를 확인합니다.'))
    .addSubcommand((sub) => sub.setName('랭킹').setDescription('🏆 보유 포인트와 주식 가치를 합산한 서버 자산가 순위를 봅니다.'))
    .addSubcommand((sub) => sub.setName('매수').setDescription('주식을 매수합니다.'))
    .addSubcommand((sub) => sub.setName('매도').setDescription('주식을 매도합니다.'))
    .addSubcommand((sub) => sub.setName('쿠폰').setDescription('비밀쿠폰 입력창을 엽니다.'))
    .addSubcommand((sub) => sub.setName('설정').setDescription('[관리자] 주식 전광판 채널, 초기 금액, 이벤트를 일괄 조작하는 대시보드를 엽니다.'))
    .addSubcommand((sub) => sub.setName('갱신').setDescription('[관리자] 즉시 일일 주식 시세를 강제 갱신하고 채널에 공지합니다.'))
    .addSubcommand((sub) => 
      sub.setName('추가')
        .setDescription('[관리자] 새로운 주식 종목을 추가합니다.')
        .addStringOption(opt => opt.setName('종목명').setDescription('추가할 종목 이름').setRequired(true))
        .addIntegerOption(opt => opt.setName('가격').setDescription('종목의 시작 가격 (포인트)').setRequired(true))
        .addStringOption(opt => opt.setName('코드').setDescription('종목 코드 또는 도감번호를 입력하세요 (미입력 시 ???)').setRequired(false))
    )
    .addSubcommand((sub) => 
      sub.setName('수정')
        .setDescription('[관리자] 기존 주식 종목의 가격을 수동으로 변경합니다.')
        .addStringOption(opt => opt.setName('종목명').setDescription('가격을 수정할 종목 이름').setRequired(true))
        .addIntegerOption(opt => opt.setName('가격').setDescription('새로 지정할 가격 (포인트)').setRequired(true))
    )
    .addSubcommand((sub) => 
      sub.setName('삭제')
        .setDescription('[관리자] 기존 주식 종목을 제거(상장폐지)합니다.')
        .addStringOption(opt => opt.setName('종목명').setDescription('삭제할 종목 이름').setRequired(true))
    )
    .addSubcommand((sub) =>
      sub.setName('쿠폰생성')
        .setDescription('[관리자] 비밀 쿠폰을 발행합니다.')
        .addStringOption(opt => opt.setName('쿠폰명').setDescription('사용할 쿠폰 코드 단어').setRequired(true))
        .addIntegerOption(opt => opt.setName('포인트').setDescription('지급할 포인트 액수').setRequired(true))
        .addIntegerOption(opt => opt.setName('개수').setDescription('최대 선착순 사용 가능 인원수').setRequired(true))
    ),

  startMarketPriceFluctuation(client) {
    console.log('📈 체식 주식 시장 거래소 오픈 (매일 오후 8:30 자동 전광판 모드 활성화)');
    const scheduleNextUpdate = () => {
      const now = new Date();
      const target = new Date();
      target.setHours(20, 30, 0, 0); 
      if (now > target) target.setDate(target.getDate() + 1); 
      const delay = target.getTime() - now.getTime();
      setTimeout(async () => {
        try { await runDailyUpdate(client); } catch (err) { console.error('❌ 자동 일일 주식 갱신 실패:', err); }
        scheduleNextUpdate(); 
      }, delay);
    };
    scheduleNextUpdate();
  },

  async execute(interaction) {
    const subcommand = interaction.options.getSubcommand();
    const userId = interaction.user.id;
    const data = loadData();

    if (subcommand === '설정') {
      if (!interaction.member.permissions.has(PermissionFlagsBits.ManageMessages)) {
        return interaction.reply({ content: '❌ 이 명령어는 관리자 권한이 필요합니다.', ephemeral: true });
      }
      const dashboard = generateSettingsDashboard(data);
      return interaction.reply({ ...dashboard, ephemeral: true });
    }

    if (subcommand === '갱신') {
      if (!interaction.member.permissions.has(PermissionFlagsBits.ManageMessages)) {
        return interaction.reply({ content: '❌ 이 명령어는 관리자 권한이 필요합니다.', ephemeral: true });
      }
      if (!data.settings?.channelId) {
        return interaction.reply({ content: '❌ 전광판 채널이 설정되지 않았습니다. `/체식 설정`을 먼저 실행하세요.', ephemeral: true });
      }
      
      await interaction.deferReply({ ephemeral: true });
      try {
        const dateResult = await runDailyUpdate(interaction.client);
        if (!dateResult) return interaction.editReply({ content: '❌ 리포트 발송에 실패했습니다.' });
        return interaction.editReply({ content: `✅ 일일 주식 시세 강제 갱신 및 전광판 송출이 완료되었습니다! (${dateResult})` });
      } catch (err) {
        return interaction.editReply({ content: '❌ 전광판 채널 전송 중 에러가 발생했습니다.' });
      }
    }

    if (subcommand === '추가') {
      if (!interaction.member.permissions.has(PermissionFlagsBits.ManageMessages)) {
        return interaction.reply({ content: '❌ 이 명령어는 관리자 권한이 필요합니다.', ephemeral: true });
      }
      const stockName = interaction.options.getString('종목명').trim();
      const price = interaction.options.getInteger('가격');
      const stockCode = interaction.options.getString('코드')?.trim() || '???';

      if (price <= 0) return interaction.reply({ content: '❌ 가격은 1P 이상이어야 합니다.', ephemeral: true });

      data.stocks[stockName] = price;
      data.stockCodes[stockName] = stockCode; 
      saveData(data);
      
      return interaction.reply({ content: `✅ 주식 시장에 **${stockName}** (${stockCode} / 시작가: ${price}P) 종목이 추가되었습니다!`, ephemeral: true });
    }

    if (subcommand === '수정') {
      if (!interaction.member.permissions.has(PermissionFlagsBits.ManageMessages)) {
        return interaction.reply({ content: '❌ 이 명령어는 관리자 권한이 필요합니다.', ephemeral: true });
      }
      const stockName = interaction.options.getString('종목명').trim();
      const newPrice = interaction.options.getInteger('가격');
      if (newPrice <= 0) return interaction.reply({ content: '❌ 가격은 1P 이상이어야 합니다.', ephemeral: true });

      if (!data.stocks[stockName]) {
        return interaction.reply({ content: `❌ **${stockName}** 품목은 존재하지 않습니다.`, ephemeral: true });
      }

      const oldPrice = data.stocks[stockName];
      data.stocks[stockName] = newPrice;
      saveData(data);
      return interaction.reply({ content: `🛠️ **${stockName}** 종목의 가격이 \`${oldPrice}P\`에서 **\`${newPrice}P\`**로 변경되었습니다.`, ephemeral: true });
    }

    if (subcommand === '삭제') {
      if (!interaction.member.permissions.has(PermissionFlagsBits.ManageMessages)) {
        return interaction.reply({ content: '❌ 이 명령어는 관리자 권한이 필요합니다.', ephemeral: true });
      }
      const stockName = interaction.options.getString('종목명').trim();
      if (!data.stocks[stockName]) return interaction.reply({ content: `❌ 존재하지 않는 종목입니다.`, ephemeral: true });

      delete data.stocks[stockName];
      if (data.stockCodes) delete data.stockCodes[stockName]; 
      
      for (const uId in data.users) {
        if (data.users[uId].stocks && data.users[uId].stocks[stockName] !== undefined) {
          delete data.users[uId].stocks[stockName];
        }
      }
      saveData(data);
      return interaction.reply({ content: `🗑️ **${stockName}** 종목이 시스템상에서 완전히 제거되었습니다.`, ephemeral: true });
    }

    if (subcommand === '쿠폰생성') {
      if (!interaction.member.permissions.has(PermissionFlagsBits.ManageMessages)) {
        return interaction.reply({ content: '❌ 이 명령어는 관리자 권한이 필요합니다.', ephemeral: true });
      }
      const couponName = interaction.options.getString('쿠폰명').trim();
      const points = interaction.options.getInteger('포인트');
      const maxUses = interaction.options.getInteger('개수');

      data.coupons[couponName] = { points, maxUses, usedCount: 0, usedUsers: [] };
      saveData(data);

      const adminName = interaction.member?.displayName || interaction.user.username;
      const embed = new EmbedBuilder()
        .setColor(0x5865F2)
        .setTitle('📢 공지')
        .setDescription(`관리자 요청으로 비밀쿠폰 ${maxUses}개 발행했습니다.\n**${points}포인트**\n소진 시까지 사용 가능`)
        .setFooter({ text: `보낸 사람: ${adminName}` })
        .setTimestamp();

      return interaction.reply({ embeds: [embed] });
    }

    const user = getOrCreateUser(userId, data);

    if (subcommand === '출석') {
      const today = new Date().toDateString();
      if (user.lastAttendance === today) {
        return interaction.reply({ content: '❌ 오늘은 이미 출석체크를 완료하셨습니다.', ephemeral: true });
      }

      const min = data.settings?.minAttend ?? 100;
      const max = data.settings?.maxAttend ?? 500;
      
      const earnedPoints = Math.floor(Math.random() * (max - min + 1)) + min;
      user.points += earnedPoints;
      user.lastAttendance = today;
      saveData(data);

      const userDisplayName = interaction.member?.displayName || interaction.user.username;
      return interaction.reply({ content: `✅ **${userDisplayName}**님, 출석 완료! **+${earnedPoints} 포인트** 획득! (지급 범위: ${min}~${max}P)`, ephemeral: true });
    }

    if (subcommand === '정보') {
      const displayName = interaction.member?.displayName || interaction.user.username;
      let stockListString = '';
      for (const [name, qty] of Object.entries(user.stocks)) {
        if (qty > 0) {
          const isDelisted = data.stocks[name] === undefined;
          if (isDelisted) {
            stockListString += `• **${name}**: \`${qty}주\` ⚠️ *(상장폐지됨 - 0P)*\n`;
          } else {
            const currentPrice = data.stocks[name];
            stockListString += `• **${name}**: \`${qty}주\` (현재가치: ${(qty * currentPrice).toLocaleString()}P)\n`;
          }
        }
      }
      if (!stockListString) stockListString = '`보유 주식 없음`';

      const embed = new EmbedBuilder()
        .setColor(0x3498DB)
        .setTitle(`📋 ${displayName}님의 체식 지갑`)
        .addFields(
          { name: '💰 현재 포인트', value: `\`${user.points.toLocaleString()} P\``, inline: true },
          { name: '📈 보유 주식 현황', value: stockListString, inline: false }
        )
        .setTimestamp();

      return interaction.reply({ embeds: [embed], ephemeral: true });
    }

    if (subcommand === '시세') {
      const stockEntries = Object.entries(data.stocks);
      if (stockEntries.length === 0) return interaction.reply({ content: '📉 현재 주식 시장에 상장된 종목이 없습니다.', ephemeral: true });

      const embed = new EmbedBuilder()
        .setColor(0x2ECC71)
        .setTitle('📊 체식 주식 시장 현재가 전광판')
        .setDescription('시장에 상장된 주식의 현재 시세 목록입니다. (매일 오후 8:30 대규모 리포트 발행)\n\n')
        .setTimestamp();

      let stockString = '';
      stockEntries.forEach(([name, price]) => {
        const code = data.stockCodes[name] || '???'; 
        stockString += `• **${name}** (${code}) : \`${price.toLocaleString()} P\`\n`;
      });

      embed.setDescription(embed.data.description + stockString);
      return interaction.reply({ embeds: [embed] });
    }

    if (subcommand === '랭킹') {
      const leaderboard = [];
      for (const [uId, uData] of Object.entries(data.users)) {
        let stockWealth = 0;
        if (uData.stocks) {
          for (const [sName, qty] of Object.entries(uData.stocks)) {
            stockWealth += qty * (data.stocks[sName] || 0);
          }
        }
        const totalWealth = (uData.points || 0) + stockWealth;
        if (totalWealth > 0) leaderboard.push({ uId, totalWealth });
      }

      leaderboard.sort((a, b) => b.totalWealth - a.totalWealth);
      const top10 = leaderboard.slice(0, 10);

      if (top10.length === 0) return interaction.reply({ content: '📊 자산가 데이터가 없습니다.', ephemeral: true });

      const embed = new EmbedBuilder()
        .setColor(0xF1C40F)
        .setTitle('🏆 체식 자산가 랭킹 (TOP 10)')
        .setDescription('현재 자산과 보유 주식 가치를 합산한 종합 순위입니다.\n\n')
        .setTimestamp();

      let rankString = '';
      top10.forEach((member, index) => {
        let medal = `**${index + 1}등**`;
        if (index === 0) medal = '🥇';
        if (index === 1) medal = '🥈';
        if (index === 2) medal = '🥉';
        rankString += `${medal} <@${member.uId}> — \`${member.totalWealth.toLocaleString()} P\`\n`;
      });

      embed.setDescription(embed.data.description + rankString);
      return interaction.reply({ embeds: [embed] });
    }

    if (subcommand === '매수') {
      const stockEntries = Object.entries(data.stocks);
      if (stockEntries.length === 0) return interaction.reply({ content: '📉 시장에 상장된 종목이 없습니다.', ephemeral: true });

      const rows = [];
      let currentRow = new ActionRowBuilder();
      stockEntries.forEach(([name, price], index) => {
        if (index > 0 && index % 5 === 0) { rows.push(currentRow); currentRow = new ActionRowBuilder(); }
        currentRow.addComponents(new ButtonBuilder().setCustomId(`chesik:buy_select:${name}`).setLabel(`${name} (${price})`).setStyle(ButtonStyle.Primary));
      });
      rows.push(currentRow);
      return interaction.reply({ content: '🟢 **매수할 종목을 선택하세요**', components: rows, ephemeral: true });
    }

    if (subcommand === '매도') {
      const row = new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('chesik:sell_main').setLabel('주식 매도하기').setStyle(ButtonStyle.Danger));
      return interaction.reply({ content: '🔴 **주식 매도**\n\n• 버튼을 눌러 보유 종목/수량 정보를 확인하고 수량만 입력하세요.', components: [row], ephemeral: true });
    }

    if (subcommand === '쿠폰') {
      const row = new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('chesik:coupon_main').setLabel('비밀쿠폰 입력').setStyle(ButtonStyle.Primary));
      return interaction.reply({ content: '비밀쿠폰을 사용하려면 아래 버튼을 눌러 쿠폰명을 입력하세요.', components: [row], ephemeral: true });
    }
  },

  async handleButton(interaction) {
    const [, action, stockName] = interaction.customId.split(':');
    const data = loadData();

    if (action === 'set_init_points') {
      const modal = new ModalBuilder().setCustomId('chesik:init_points_modal').setTitle('초기 자금 설정');
      const input = new TextInputBuilder()
        .setCustomId('points_input')
        .setLabel('새로 등록될 유저들의 첫 지급 자금액수')
        .setStyle(TextInputStyle.Short)
        .setValue((data.settings.initPoints ?? 1000).toString())
        .setRequired(true);
      
      modal.addComponents(new ActionRowBuilder().addComponents(input));
      return interaction.showModal(modal);
    }

    if (action === 'set_attend_points') {
      const modal = new ModalBuilder().setCustomId('chesik:attend_points_modal').setTitle('출석 보상 범위 설정');
      
      const minInput = new TextInputBuilder()
        .setCustomId('min_input')
        .setLabel('최소 획득 포인트')
        .setStyle(TextInputStyle.Short)
        .setValue((data.settings.minAttend ?? 100).toString())
        .setRequired(true);

      const maxInput = new TextInputBuilder()
        .setCustomId('max_input')
        .setLabel('최대 획득 포인트')
        .setStyle(TextInputStyle.Short)
        .setValue((data.settings.maxAttend ?? 500).toString())
        .setRequired(true);

      modal.addComponents(
        new ActionRowBuilder().addComponents(minInput),
        new ActionRowBuilder().addComponents(maxInput)
      );
      return interaction.showModal(modal);
    }

    if (action === 'toggle_events') {
      data.settings.allowEvents = !(data.settings.allowEvents ?? true);
      saveData(data);
      
      const nextDashboard = generateSettingsDashboard(data);
      return interaction.update(nextDashboard);
    }

    if (action === 'coupon_main') {
      const modal = new ModalBuilder().setCustomId('chesik:coupon_modal').setTitle('비밀쿠폰 입력');
      const input = new TextInputBuilder().setCustomId('coupon_code').setLabel('쿠폰 코드를 입력해 주세요.').setStyle(TextInputStyle.Short).setRequired(true);
      modal.addComponents(new ActionRowBuilder().addComponents(input));
      return interaction.showModal(modal);
    }

    if (action === 'buy_select') {
      const price = data.stocks[stockName];
      if (!price) return interaction.reply({ content: '❌ 존재하지 않는 종목입니다.', ephemeral: true });
      const modal = new ModalBuilder().setCustomId(`chesik:buy_modal:${stockName}`).setTitle(`${stockName} 매수`);
      const input = new TextInputBuilder().setCustomId('quantity').setLabel(`매수할 수량 (주당 ${price}P)`).setStyle(TextInputStyle.Short).setRequired(true);
      modal.addComponents(new ActionRowBuilder().addComponents(input));
      return interaction.showModal(modal);
    }

    if (action === 'sell_main') {
      const user = getOrCreateUser(interaction.user.id, data);
      const owned = Object.entries(user.stocks).filter(([, qty]) => qty > 0);
      if (owned.length === 0) return interaction.reply({ content: '❌ 매도할 수 있는 주식이 없습니다.', ephemeral: true });

      const rows = [];
      let currentRow = new ActionRowBuilder();
      owned.forEach(([name, qty], index) => {
        if (index > 0 && index % 5 === 0) { rows.push(currentRow); currentRow = new ActionRowBuilder(); }
        const isDelisted = data.stocks[name] === undefined;
        const buttonLabel = isDelisted ? `🗑️ ${name} (${qty}주 - 상장폐지)` : `${name} (${qty}주 보유)`;
        currentRow.addComponents(new ButtonBuilder().setCustomId(`chesik:sell_select:${name}`).setLabel(buttonLabel).setStyle(ButtonStyle.Danger));
      });
      rows.push(currentRow);
      return interaction.reply({ content: '📉 **매도할 종목을 선택한 후 수량을 입력하세요.**', components: rows, ephemeral: true });
    }

    if (action === 'sell_select') {
      const price = data.stocks[stockName] || 0;
      const modal = new ModalBuilder().setCustomId(`chesik:sell_modal:${stockName}`).setTitle(`${stockName} 매도`);
      const input = new TextInputBuilder().setCustomId('quantity').setLabel(`매도할 수량 (주당 ${price}P)`).setStyle(TextInputStyle.Short).setRequired(true);
      modal.addComponents(new ActionRowBuilder().addComponents(input));
      return interaction.showModal(modal);
    }
  },

  async handleSelectMenu(interaction) {
    const [, action] = interaction.customId.split(':');
    const data = loadData();

    if (action === 'set_channel') {
      const selectedChannelId = interaction.values[0];
      data.settings.channelId = selectedChannelId;
      saveData(data);

      const nextDashboard = generateSettingsDashboard(data);
      return interaction.update(nextDashboard);
    }
  },

  async handleModal(interaction) {
    const [, action, stockName] = interaction.customId.split(':');
    const data = loadData();

    if (action === 'init_points_modal') {
      const pointsInput = interaction.fields.getTextInputValue('points_input').trim();
      const points = parseInt(pointsInput, 10);
      
      if (isNaN(points) || points < 0) {
        return interaction.reply({ content: '❌ 올바른 액수(숫자)를 입력해 주세요.', ephemeral: true });
      }

      data.settings.initPoints = points;
      saveData(data);

      const nextDashboard = generateSettingsDashboard(data);
      return interaction.update(nextDashboard);
    }

    if (action === 'attend_points_modal') {
      const minInput = interaction.fields.getTextInputValue('min_input').trim();
      const maxInput = interaction.fields.getTextInputValue('max_input').trim();
      
      const min = parseInt(minInput, 10);
      const max = parseInt(maxInput, 10);

      if (isNaN(min) || isNaN(max) || min < 0 || max < 0) {
        return interaction.reply({ content: '❌ 보상 포인트는 0 이상의 숫자 형식만 입력할 수 있습니다.', ephemeral: true });
      }
      if (min > max) {
        return interaction.reply({ content: '❌ 최소 보상 포인트가 최대 보상 포인트보다 클 수 없습니다.', ephemeral: true });
      }

      data.settings.minAttend = min;
      data.settings.maxAttend = max;
      saveData(data);

      const nextDashboard = generateSettingsDashboard(data);
      return interaction.update(nextDashboard);
    }

    if (action === 'coupon_modal') {
      const couponCode = interaction.fields.getTextInputValue('coupon_code').trim();
      const coupon = data.coupons[couponCode];
      if (!coupon) return interaction.reply({ content: '❌ 올바르지 않거나 만료된 쿠폰 번호입니다.', ephemeral: true });
      if (coupon.usedUsers.includes(interaction.user.id)) return interaction.reply({ content: '❌ 귀하는 이미 이 쿠폰을 사용하셨습니다.', ephemeral: true });
      if (coupon.usedCount >= coupon.maxUses) return interaction.reply({ content: '❌ 선착순 소진된 쿠폰입니다.', ephemeral: true });

      const user = getOrCreateUser(interaction.user.id, data);
      user.points += coupon.points;
      coupon.usedCount += 1;
      coupon.usedUsers.push(interaction.user.id);
      saveData(data);
      return interaction.reply({ content: `🎉 비밀쿠폰 적용 완료! **+${coupon.points.toLocaleString()} 포인트** 지급!`, ephemeral: true });
    }

    const qtyInput = interaction.fields.getTextInputValue('quantity').trim();
    const qty = parseInt(qtyInput, 10);
    const user = getOrCreateUser(interaction.user.id, data);
    const isDelisted = data.stocks[stockName] === undefined;
    const price = isDelisted ? 0 : data.stocks[stockName];

    if (isNaN(qty) || qty < 0) return interaction.reply({ content: '❌ 숫자를 올바르게 입력해 주세요.', ephemeral: true });

    if (action === 'buy_modal') {
      if (qty <= 0) return interaction.reply({ content: '❌ 매수 수량은 1주 이상이어야 합니다.', ephemeral: true });
      if (price === 0) return interaction.reply({ content: '❌ 거래 폐지된 종목은 매수할 수 없습니다.', ephemeral: true });
      const totalCost = price * qty;
      if (user.points < totalCost) return interaction.reply({ content: `❌ 포인트 부족!`, ephemeral: true });

      user.points -= totalCost;
      user.stocks[stockName] = (user.stocks[stockName] || 0) + qty;
      saveData(data);
      return interaction.reply({ content: `🟢 **${stockName}** 주식 **${qty}주** 매수 완료!`, ephemeral: true });
    }

    if (action === 'sell_modal') {
      if (qty === 0) {
        if (!isDelisted) return interaction.reply({ content: '❌ 일반 주식은 1주 이상부터 매도할 수 있습니다.', ephemeral: true });
        delete user.stocks[stockName];
        saveData(data);
        return interaction.reply({ content: `🗑️ 상장폐지된 **${stockName}** 종목을 지갑에서 완전히 정리했습니다.`, ephemeral: true });
      }

      const currentOwned = user.stocks[stockName] || 0;
      if (currentOwned < qty) return interaction.reply({ content: `❌ 보유 수량이 부족합니다.`, ephemeral: true });

      const totalReturn = price * qty;
      user.stocks[stockName] -= qty;
      if (user.stocks[stockName] <= 0) delete user.stocks[stockName];
      user.points += totalReturn;
      saveData(data);
      return interaction.reply({ content: `🔴 **${stockName}** 주식 **${qty}주** 처리 완료!`, ephemeral: true });
    }
  }
};
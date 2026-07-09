require('dotenv').config();

const {
  Client,
  Collection,
  Events,
  GatewayIntentBits,
  REST,
  Routes,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ActivityType,
} = require('discord.js');

const helpCommand = require('./commands/도움말');
const searchCommand = require('./commands/검색');
const pingCommand = require('./commands/핑');
const pokemonHomeNewsCommand = require('./commands/포켓몬홈_뉴스');
const noticeCommand = require('./commands/공지');
const chesikCommand = require('./commands/체식');
const pokemonSearchCommand = require('./commands/포켓몬도감');

const client = new Client({
  intents: [GatewayIntentBits.Guilds],
});

client.commands = new Collection();

const commandList = [
  helpCommand,
  searchCommand,
  pingCommand,
  pokemonHomeNewsCommand,
  noticeCommand,
  chesikCommand,
  pokemonSearchCommand,
];

for (const command of commandList) {
  client.commands.set(command.data.name, command);
}

async function registerGuildCommands() {
  const rest = new REST({ version: '10' })
    .setToken(process.env.DISCORD_TOKEN);

  await rest.put(
    Routes.applicationGuildCommands(
      process.env.CLIENT_ID,
      process.env.GUILD_ID,
    ),
    {
      body: commandList.map((command) => command.data.toJSON()),
    },
  );

  console.log('슬래시 명령어 자동 등록 완료');
}

function startStatusRotation() {
  let currentIndex = 0;

  const updateStatus = () => {
    const statuses = [
      {
        name: `${client.guilds.cache.size}개의 서버에서 활동 중`,
        type: ActivityType.Playing,
      },
      {
        name: '가장 밑바닥에 있었기 때문에 가장 높은 곳을 갈망했다.',
        type: ActivityType.Watching,
      },
      {
        name: '노바봇 개발하는 중',
        type: ActivityType.Playing,
      },
    ];

    const status = statuses[currentIndex];

    client.user.setPresence({
      status: 'online',
      activities: [
        {
          name: status.name,
          type: status.type,
        },
      ],
    });

    currentIndex = (currentIndex + 1) % statuses.length;
  };

  updateStatus();

  setInterval(updateStatus, 15_000);
}

// 봇 ready 상태 이벤트 핸들러
client.once(Events.ClientReady, async (readyClient) => {
  console.log(`${readyClient.user.tag} 로그인 완료`);

  startStatusRotation();

  // 📈 체식 주식 실시간 변동 스케줄러 실행 연동 완료
  try {
    chesikCommand.startMarketPriceFluctuation(readyClient);
  } catch (err) {
    console.error('주식 루프 구동 실패:', err);
  }

  try {
    await registerGuildCommands();
  } catch (error) {
    console.error('명령어 등록 실패:', error);
  }
});

client.on(Events.InteractionCreate, async (interaction) => {
  try {
    if (interaction.isAutocomplete()) {
      const command = client.commands.get(interaction.commandName);

      if (command?.autocomplete) {
        await command.autocomplete(interaction);
      }

      return;
    }

    if (interaction.isChatInputCommand()) {
      const command = client.commands.get(interaction.commandName);

      if (!command) return;

      await command.execute(interaction);

      return;
    }

    // 📢 모달창 제출 컴포넌트 핸들러
    if (interaction.isModalSubmit()) {
      if (interaction.customId.startsWith('notice:')) {
        await noticeCommand.handleModal(interaction);
        return;
      }
      
      // 체식 모달 연동 완료
      if (interaction.customId.startsWith('chesik:')) {
        await chesikCommand.handleModal(interaction);
        return;
      }
    }

    // 📢 채널 선택 메뉴 핸들러
    if (interaction.isChannelSelectMenu()) {
      if (interaction.customId.startsWith('notice:')) {
        await noticeCommand.handleSelectMenu(interaction);
        return;
      }

      // ✨ 체식 대시보드용 채널 선택기 연동 보완 완료
      if (interaction.customId.startsWith('chesik:')) {
        await chesikCommand.handleSelectMenu(interaction);
        return;
      }
    }

    // 🔘 버튼 상호작용 핸들러
    if (interaction.isButton()) {
      if (interaction.customId.startsWith('notice:')) {
        await noticeCommand.handleButton(interaction);
        return;
      }

      if (interaction.customId.startsWith('phn:')) {
        await pokemonHomeNewsCommand.handleButton(interaction);
        return;
      }

      // 체식 버튼 상호작용 연동 완료
      if (interaction.customId.startsWith('chesik:')) {
        await chesikCommand.handleButton(interaction);
        return;
      }

      if (interaction.customId === 'help_commands') {
        const embed = new EmbedBuilder()
          .setTitle('📚 Nova 명령어')
          .setDescription('현재 사용할 수 있는 명령어입니다.')
          .addFields(
            { name: '/도움말', value: '도움말을 표시합니다.' },
            { name: '/검색', value: '서버 정보를 자동완성으로 찾습니다.' },
            { name: '/핑', value: '봇과 Discord 연결 상태를 확인합니다.' },
            { name: '/포홈뉴스', value: '포켓몬홈 공식 뉴스를 확인합니다.' },
            { name: '/체식', value: '📈 체식 올인원 모의 주식 시스템을 작동합니다.' }
          );

        await interaction.update({
          embeds: [embed],
          components: [
            new ActionRowBuilder().addComponents(
              new ButtonBuilder()
                .setCustomId('help_close')
                .setLabel('닫기')
                .setStyle(ButtonStyle.Secondary),
            ),
          ],
        });

        return;
      }

      if (interaction.customId === 'help_close') {
        await interaction.update({
          content: '도움말을 닫았습니다.',
          embeds: [],
          components: [],
        });

        return;
      }

      if (interaction.customId.startsWith('search_more:')) {
        const key = interaction.customId.split(':')[1];

        await interaction.reply({
          content: `“${key}”의 상세 내용은 아직 준비 중입니다.`,
          ephemeral: true,
        });
      }
    }
  } catch (error) {
    console.error(error);

    if (
      interaction.isRepliable()
      && !interaction.replied
      && !interaction.deferred
    ) {
      await interaction.reply({
        content: '처리 중 오류가 발생했습니다.',
        ephemeral: true,
      });
    }
  }
});

client.login(process.env.DISCORD_TOKEN);
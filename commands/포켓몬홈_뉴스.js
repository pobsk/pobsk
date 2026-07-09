const {
  SlashCommandBuilder,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
} = require('discord.js');

const LIST_URL = 'https://news.pokemon-home.com/ko/json/list.json';
const BASE_URL = 'https://news.pokemon-home.com/ko/';

const CATEGORY_CHOICES = [
  { name: '전체', value: 'all' },
  { name: '점검', value: 'maintenance' },
  { name: '공지', value: 'notice' },
  { name: '이벤트', value: 'event' },
  { name: '업데이트', value: 'update' },
];

const LANGUAGE_CHOICES = [
  { name: '한국어', value: 'ko' },
];

const CATEGORY_LABELS = {
  all: '전체',
  maintenance: '점검',
  notice: '공지',
  event: '이벤트',
  update: '업데이트',
};

const CONTENT_NAMES = {
  HM: 'Pokémon HOME',
  CHP: 'Pokémon Champions',
  SC: '포켓몬스터 스칼렛',
  VI: '포켓몬스터 바이올렛',
  LZA: 'Pokémon LEGENDS Z-A',
  LA: 'Pokémon LEGENDS 아르세우스',
  BD: '포켓몬스터 브릴리언트 다이아몬드',
  SP: '포켓몬스터 샤이닝 펄',
  SW: '포켓몬스터 소드',
  SH: '포켓몬스터 실드',
  LGP: '포켓몬스터 레츠고! 피카츄',
  LGE: '포켓몬스터 레츠고! 이브이',
  GO: 'Pokémon GO',
};

function getItems(data) {
  if (Array.isArray(data)) return data;
  return data.list || data.news || data.data || [];
}

function toUnixSeconds(value) {
  const number = Number(value);

  if (!number) return null;

  return number > 10_000_000_000
    ? Math.floor(number / 1000)
    : number;
}

function makeCustomId(action, page, category, language) {
  return `phn:${action}:${page}:${category}:${language}`;
}

function getRelatedContents(linkRom) {
  if (!linkRom) return '없음';

  const codes = Array.isArray(linkRom)
    ? linkRom
    : String(linkRom)
      .split(/[,|/\s]+/)
      .map((code) => code.trim())
      .filter(Boolean);

  const names = codes.map((code) => {
    return CONTENT_NAMES[code.toUpperCase()] || code;
  });

  return names.length ? names.join(', ') : '없음';
}

async function fetchNews() {
  const response = await fetch(LIST_URL);

  if (!response.ok) {
    throw new Error(`뉴스 요청 실패: ${response.status}`);
  }

  const data = await response.json();

  return getItems(data).sort(
    (a, b) => Number(b.pubAt || 0) - Number(a.pubAt || 0),
  );
}

function filterNews(items, category) {
  if (category === 'all') return items;

  const keyword = CATEGORY_LABELS[category];

  return items.filter((item) => {
    const kind = String(item.kindTxt || '').trim();

    return kind === keyword || kind.includes(keyword);
  });
}

function createMessage(items, page, category, language) {
  const safePage = Math.max(0, Math.min(page, items.length - 1));
  const news = items[safePage];

  const articleUrl = new URL(news.link, BASE_URL).href;

  const imageUrl = news.banner
    ? new URL(news.banner, BASE_URL).href
    : null;

  const publishedAt = toUnixSeconds(news.pubAt);

  const embed = new EmbedBuilder()
    .setTitle(news.title || '포켓몬홈 뉴스')
    .setURL(articleUrl)
    .addFields(
      {
        name: '뉴스 범위',
        value: CATEGORY_LABELS[category] || '전체',
        inline: true,
      },
      {
        name: '언어',
        value: language === 'ko' ? '한국어' : language,
        inline: true,
      },
      {
        name: '분류',
        value: news.kindTxt || '기타',
        inline: true,
      },
      {
        name: '게시 시각',
        value: publishedAt ? `<t:${publishedAt}:F>` : '정보 없음',
        inline: false,
      },
      {
        name: '관련 콘텐츠',
        value: getRelatedContents(news.linkRom),
        inline: false,
      },
    )
    .setFooter({ text: '포켓몬홈 공식 뉴스' });

  if (imageUrl && !news.banner.includes('@default.png')) {
    embed.setImage(imageUrl);
  }

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(makeCustomId('prev', safePage, category, language))
      .setLabel('이전')
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(safePage === 0),

    new ButtonBuilder()
      .setCustomId(makeCustomId('next', safePage, category, language))
      .setLabel('다음')
      .setStyle(ButtonStyle.Primary)
      .setDisabled(safePage >= items.length - 1),

    new ButtonBuilder()
      .setCustomId(makeCustomId('refresh', safePage, category, language))
      .setLabel('새로고침')
      .setStyle(ButtonStyle.Success),
  );

  return {
    embeds: [embed],
    components: [row],
  };
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('포홈뉴스')
    .setDescription('포켓몬홈 공식 뉴스를 확인합니다.')
    .addStringOption((option) =>
      option
        .setName('종류')
        .setDescription('확인할 뉴스 종류를 선택하세요.')
        .setRequired(true)
        .addChoices(...CATEGORY_CHOICES),
    )
    .addStringOption((option) =>
      option
        .setName('언어')
        .setDescription('뉴스 언어를 선택하세요.')
        .setRequired(true)
        .addChoices(...LANGUAGE_CHOICES),
    ),

  async execute(interaction) {
    const category = interaction.options.getString('종류');
    const language = interaction.options.getString('언어');

    await interaction.deferReply();

    try {
      const allItems = await fetchNews();
      const items = filterNews(allItems, category);

      if (!items.length) {
        await interaction.editReply('선택한 종류의 뉴스가 없습니다.');
        return;
      }

      await interaction.editReply(createMessage(items, 0, category, language));
    } catch (error) {
      console.error('포켓몬홈 뉴스 오류:', error);
      await interaction.editReply(
        '포켓몬홈 뉴스를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.',
      );
    }
  },

  async handleButton(interaction) {
    const [, action, pageText, category, language] =
      interaction.customId.split(':');

    const currentPage = Number(pageText);

    try {
      const allItems = await fetchNews();
      const items = filterNews(allItems, category);

      if (!items.length) {
        await interaction.update({
          content: '선택한 종류의 뉴스가 없습니다.',
          embeds: [],
          components: [],
        });
        return;
      }

      let nextPage = currentPage;

      if (action === 'prev') nextPage -= 1;
      if (action === 'next') nextPage += 1;

      await interaction.update(createMessage(items, nextPage, category, language));
    } catch (error) {
      console.error('포켓몬홈 뉴스 버튼 오류:', error);

      if (!interaction.replied && !interaction.deferred) {
        await interaction.reply({
          content: '뉴스를 불러오는 중 오류가 발생했습니다.',
          ephemeral: true,
        });
      }
    }
  },
};
const {
  SlashCommandBuilder,
  PermissionFlagsBits,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  ChannelSelectMenuBuilder, // 💡 채널 선택 메뉴 빌더 추가
  ChannelType,              // 💡 채널 타입 제한을 위해 추가
} = require('discord.js');

// 유저별 공지 초안을 임시 저장할 Map
const drafts = new Map();

// 커스텀 ID 생성 함수
function makeId(action, userId) {
  return `notice:${action}:${userId}`;
}

// 수정 시 기존 값을 모달에 채워넣어 주는 함수
function setInitialValue(input, value) {
  if (value && value.trim()) {
    input.setValue(value.trim());
  }
  return input;
}

// 공지 임베드 생성 함수
function createNoticeEmbed(draft, member) {
  const embed = new EmbedBuilder()
    .setColor(draft.color ? draft.color : 0x5865F2)
    .setTitle(`📢 ${draft.title}`)
    .setDescription(draft.content)
    .setFooter({
      text: `작성자: ${member.displayName}`,
      iconURL: member.displayAvatarURL(),
    })
    .setTimestamp();

  if (draft.thumbnailUrl) {
    embed.setThumbnail(draft.thumbnailUrl);
  }

  if (draft.imageUrl) {
    embed.setImage(draft.imageUrl);
  }

  return embed;
}

// 💡 미리보기 화면에 붙을 제어 컴포넌트들 (버튼 + 채널 선택 메뉴)
function createDraftComponents(userId) {
  // 1층: 수정, 취소 버튼
  const buttonsRow = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(makeId('edit', userId))
      .setLabel('수정')
      .setStyle(ButtonStyle.Secondary),

    new ButtonBuilder()
      .setCustomId(makeId('cancel', userId))
      .setLabel('취소')
      .setStyle(ButtonStyle.Danger),
  );

  // 2층: 게시할 채널 선택 드롭다운 메뉴
  const selectRow = new ActionRowBuilder().addComponents(
    new ChannelSelectMenuBuilder()
      .setCustomId(makeId('publish', userId))
      .setPlaceholder('📢 공지를 게시할 채널을 선택하세요.')
      .addChannelTypes(ChannelType.GuildText) // 💡 일반 텍스트 채널만 목록에 나오도록 제한
  );

  return [buttonsRow, selectRow]; // 두 줄의 컴포넌트 배열 반환
}

// 공지 작성/수정 모달(입력창) 생성 함수
function createNoticeModal(userId, draft = {}) {
  const modal = new ModalBuilder()
    .setCustomId(makeId('modal', userId))
    .setTitle('공지 작성');

  const titleInput = setInitialValue(
    new TextInputBuilder()
      .setCustomId('title')
      .setLabel('공지 제목')
      .setStyle(TextInputStyle.Short)
      .setRequired(true)
      .setMinLength(1)
      .setMaxLength(45),
    draft.title,
  );

  const contentInput = setInitialValue(
    new TextInputBuilder()
      .setCustomId('content')
      .setLabel('공지 내용')
      .setStyle(TextInputStyle.Paragraph)
      .setRequired(true)
      .setMinLength(1)
      .setMaxLength(1000),
    draft.content,
  );

  const thumbnailInput = setInitialValue(
    new TextInputBuilder()
      .setCustomId('thumbnail')
      .setLabel('썸네일 이미지 URL (선택)')
      .setStyle(TextInputStyle.Short)
      .setRequired(false)
      .setMaxLength(400),
    draft.thumbnailUrl,
  );

  const imageInput = setInitialValue(
    new TextInputBuilder()
      .setCustomId('image')
      .setLabel('큰 이미지 URL (선택)')
      .setStyle(TextInputStyle.Short)
      .setRequired(false)
      .setMaxLength(400),
    draft.imageUrl,
  );

  const colorInput = setInitialValue(
    new TextInputBuilder()
      .setCustomId('color')
      .setLabel('임베드 색상 (#FF0000 등 Hex 코드, 선택)')
      .setStyle(TextInputStyle.Short)
      .setRequired(false)
      .setMaxLength(7),
    draft.color,
  );

  modal.addComponents(
    new ActionRowBuilder().addComponents(titleInput),
    new ActionRowBuilder().addComponents(contentInput),
    new ActionRowBuilder().addComponents(thumbnailInput),
    new ActionRowBuilder().addComponents(imageInput),
    new ActionRowBuilder().addComponents(colorInput),
  );

  return modal;
}

// URL 유효성 검사 함수
function isValidUrl(value) {
  if (!value) return true;

  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:';
  } catch {
    return false;
  }
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('공지')
    .setDescription('Embed 공지를 작성합니다.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages),

  // /공지 명령어 실행 시 모달 띄우기
  async execute(interaction) {
    await interaction.showModal(createNoticeModal(interaction.user.id));
  },

  // 모달 제출 처리 핸들러
  async handleModal(interaction) {
    const title = interaction.fields.getTextInputValue('title').trim();
    const content = interaction.fields.getTextInputValue('content').trim();
    const thumbnailUrl = interaction.fields.getTextInputValue('thumbnail').trim();
    const imageUrl = interaction.fields.getTextInputValue('image').trim();
    let color = interaction.fields.getTextInputValue('color').trim();

    if (!isValidUrl(thumbnailUrl) || !isValidUrl(imageUrl)) {
      await interaction.reply({
        content: '썸네일 또는 이미지 URL 형식이 올바르지 않습니다.',
        ephemeral: true,
      });
      return;
    }

    if (color && !/^#?[0-9A-Fa-f]{6}$/.test(color)) {
      await interaction.reply({
        content: '색상 코드는 `#FF0000` 또는 `FF0000` 같은 6자리 Hex 형식이어야 합니다.',
        ephemeral: true,
      });
      return;
    }

    if (color && !color.startsWith('#')) {
      color = `#${color}`;
    }

    const draft = {
      title,
      content,
      thumbnailUrl,
      imageUrl,
      color,
      channelId: interaction.channelId,
    };

    drafts.set(interaction.user.id, draft);

    await interaction.reply({
      content: '아래는 작성자에게만 보이는 공지 미리보기입니다.',
      embeds: [createNoticeEmbed(draft, interaction.member)],
      components: createDraftComponents(interaction.user.id), // 💡 버튼과 채널 선택기 로드
      ephemeral: true,
    });
  },

  // 미리보기 밑에 붙은 버튼(수정, 취소) 처리 핸들러
  async handleButton(interaction) {
    const [, action, ownerId] = interaction.customId.split(':');

    if (interaction.user.id !== ownerId) {
      await interaction.reply({
        content: '이 공지 초안은 작성자만 조작할 수 있습니다.',
        ephemeral: true,
      });
      return;
    }

    const draft = drafts.get(ownerId);

    if (!draft) {
      await interaction.update({
        content: '공지 초안이 만료되었거나 이미 처리되었습니다.',
        embeds: [],
        components: [],
      });
      return;
    }

    // [수정] 버튼 클릭 시
    if (action === 'edit') {
      await interaction.showModal(createNoticeModal(ownerId, draft));
      return;
    }

    // [취소] 버튼 클릭 시
    if (action === 'cancel') {
      drafts.delete(ownerId);

      await interaction.update({
        content: '공지 작성을 취소했습니다.',
        embeds: [],
        components: [],
      });
      return;
    }
  },

  // 💡 새롭게 추가된 채널 선택 메뉴 처리 핸들러
  async handleSelectMenu(interaction) {
    const [, action, ownerId] = interaction.customId.split(':');

    if (interaction.user.id !== ownerId) {
      await interaction.reply({
        content: '이 공지 초안은 작성자만 조작할 수 있습니다.',
        ephemeral: true,
      });
      return;
    }

    const draft = drafts.get(ownerId);

    if (!draft) {
      await interaction.update({
        content: '공지 초안이 만료되었거나 이미 처리되었습니다.',
        embeds: [],
        components: [],
      });
      return;
    }

    // 채널을 선택했을 때 (publish)
    if (action === 'publish') {
      // 유저가 선택한 채널의 ID 가져오기
      const targetChannelId = interaction.values[0];
      const channel = await interaction.client.channels.fetch(targetChannelId);

      if (!channel?.isTextBased()) {
        await interaction.reply({
          content: '공지를 게시할 수 없는 채널 형식입니다.',
          ephemeral: true,
        });
        return;
      }

      // 유저가 선택한 바로 그 채널로 임베드 발송!
      await channel.send({
        embeds: [createNoticeEmbed(draft, interaction.member)],
      });

      // 게시 완료 후 메모리에서 삭제
      drafts.delete(ownerId);

      // 미리보기 전용 창 정리 및 안내
      await interaction.update({
        content: `✅ <#${targetChannelId}> 채널에 공지를 성공적으로 게시했습니다!`,
        embeds: [],
        components: [],
      });
    }
  },
};
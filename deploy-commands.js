require('dotenv').config();

const { REST, Routes } = require('discord.js');

const helpCommand = require('./commands/도움말');
const searchCommand = require('./commands/검색');

const commands = [
  helpCommand.data.toJSON(),
  searchCommand.data.toJSON(),
];

const rest = new REST({ version: '10' })
  .setToken(process.env.DISCORD_TOKEN);

async function deployCommands() {
  await rest.put(
    Routes.applicationGuildCommands(
      process.env.CLIENT_ID,
      process.env.GUILD_ID,
    ),
    { body: commands },
  );

  console.log('슬래시 명령어 등록 완료');
}

deployCommands().catch(console.error);
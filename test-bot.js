require('dotenv').config();
const { Client, GatewayIntentBits } = require('discord.js');

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.GuildMembers
    ]
});

client.once('ready', () => {
    console.log(`✅ Bot is online as ${client.user.tag}`);
    console.log(`Intents enabled:`, client.options.intents.bitfield);
});

client.on('messageCreate', (message) => {
    if (message.author.bot) return;
    console.log(`Message received: ${message.content}`);
});

client.login(process.env.DISCORD_TOKEN);
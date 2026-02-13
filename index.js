const { Client, GatewayIntentBits, Collection } = require('discord.js');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

// Verify token exists
if (!process.env.DISCORD_TOKEN) {
    console.error('❌ DISCORD_TOKEN is missing in .env file!');
    process.exit(1);
}

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.GuildMembers
    ]
});

client.commands = new Collection();
client.timeRecords = new Map();

// Load commands
const commandsPath = path.join(__dirname, 'commands');
try {
    if (!fs.existsSync(commandsPath)) {
        fs.mkdirSync(commandsPath, { recursive: true });
        console.log('📁 Created commands folder');
    }
    
    const commandFiles = fs.readdirSync(commandsPath).filter(file => file.endsWith('.js'));
    
    for (const file of commandFiles) {
        const filePath = path.join(commandsPath, file);
        const command = require(filePath);
        if ('data' in command && 'execute' in command) {
            client.commands.set(command.data.name, command);
            console.log(`✅ Loaded command: ${command.data.name}`);
        }
    }
    console.log(`✅ Loaded ${commandFiles.length} commands`);
} catch (error) {
    console.error('❌ Error loading commands:', error);
}

client.once('ready', () => {
    console.log(`✅ ${client.user.tag} is online!`);
    console.log(`📊 Serving ${client.guilds.cache.size} guilds`);
    client.user.setActivity('Ensense & Frontdesk', { type: 'WATCHING' });
});

client.on('messageCreate', async message => {
    // Ignore bot messages
    if (message.author.bot) return;
    
    const content = message.content;
    
    // ============ NATURAL LANGUAGE COMMANDS (NO DASH) ============
    
    // Check for DSU command (no dash required)
    if (content.trim().startsWith('DSU ')) {
        console.log(`📝 Natural command: DSU from ${message.author.tag}`);
        const dsuCommand = client.commands.get('dsu');
        if (dsuCommand) {
            try {
                await dsuCommand.execute(message, [], client);
            } catch (error) {
                console.error('Error executing DSU command:', error);
                const reply = await message.reply('❌ There was an error processing your DSU command.');
                setTimeout(() => reply.delete().catch(console.error), 3000);
            }
        }
        return;
    }
    
    // Check for EOD command (no dash required)
    if (content.trim().startsWith('EOD ')) {
        console.log(`📝 Natural command: EOD from ${message.author.tag}`);
        const eodCommand = client.commands.get('eod');
        if (eodCommand) {
            try {
                await eodCommand.execute(message, [], client);
            } catch (error) {
                console.error('Error executing EOD command:', error);
                const reply = await message.reply('❌ There was an error processing your EOD command.');
                setTimeout(() => reply.delete().catch(console.error), 3000);
            }
        }
        return;
    }

    const trimmedContent = content.trim().toLowerCase();
    if (trimmedContent === 'b' || trimmedContent === 'back') {
        console.log(`📝 Natural command: b/back from ${message.author.tag}`);
        const backCommand = client.commands.get('b');
        if (backCommand) {
            try {
                await backCommand.execute(message, [], client);
            } catch (error) {
                console.error('Error executing back command:', error);
                const reply = await message.reply('❌ There was an error processing your return from break.');
                setTimeout(() => reply.delete().catch(console.error), 3000);
            }
        }
        return;
    }
    
    // ============ DASH COMMANDS ============
    
    // Check for commands with dash prefix
    if (content.startsWith('-')) {
        const args = content.slice(1).split(/ +/);
        const commandName = args.shift().toLowerCase();
        
        const command = client.commands.get(commandName);
        if (!command) {
            console.log(`Unknown command: ${commandName}`);
            return;
        }
        
        try {
            console.log(`Executing command ${commandName} from ${message.author.tag}`);
            await command.execute(message, args, client);
        } catch (error) {
            console.error(`Error executing command ${commandName}:`, error);
            const reply = await message.reply('❌ There was an error executing that command!');
            setTimeout(() => reply.delete().catch(console.error), 3000);
        }
        return;
    }
});

client.login(process.env.DISCORD_TOKEN).catch(error => {
    console.error('❌ Failed to login:', error);
    if (error.code === 'TokenInvalid') {
        console.error('Your Discord token is invalid. Please reset it in the Discord Developer Portal.');
    }
});
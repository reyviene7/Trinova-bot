const moment = require('moment-timezone');

module.exports = {
    data: {
        name: 'afk',
        description: 'Set yourself as AFK/break'
    },
    async execute(message, args, client) {
        const userId = message.author.id;
        const session = client.timeRecords.get(userId);
        
        if (!session) {
            const reply = await message.reply('❌ You need to start your shift first with `DSU`!');
            setTimeout(() => reply.delete().catch(console.error), 3000);
            return;
        }
        
        // Parse command: -afk going solana -d 3h
        const commandStr = message.content.slice(5).trim();
        
        // Extract reason and duration
        let reason = '';
        let duration = null;
        
        if (commandStr.includes('-d')) {
            const parts = commandStr.split('-d');
            reason = parts[0].trim();
            duration = parts[1].trim();
        } else {
            reason = commandStr;
        }
        
        if (!reason) {
            const reply = await message.reply('❌ Please provide a reason for your break!');
            setTimeout(() => reply.delete().catch(console.error), 3000);
            return;
        }
        
        const now = moment().tz('Asia/Manila');
        
        // Parse duration
        let durationMs = 0;
        let durationText = '';
        
        if (duration) {
            const matches = duration.match(/(\d+)([hm])/);
            if (matches) {
                const value = parseInt(matches[1]);
                const unit = matches[2];
                
                if (unit === 'h') {
                    durationMs = value * 60 * 60 * 1000;
                    durationText = `${value} hour${value > 1 ? 's' : ''}`;
                } else if (unit === 'm') {
                    durationMs = value * 60 * 1000;
                    durationText = `${value} minute${value > 1 ? 's' : ''}`;
                }
            }
        }
        
        const breakSession = {
            startTime: now.toISOString(),
            startTimeFormatted: now.format('hh:mm A'),
            reason: reason,
            duration: duration,
            durationText: durationText,
            durationMs: durationMs,
            expectedReturn: durationMs ? moment().tz('Asia/Manila').add(durationMs, 'ms').format('hh:mm A') : 'Not specified',
            isActive: true
        };
        
        session.breaks.push(breakSession);
        session.isOnBreak = true;
        session.currentBreakIndex = session.breaks.length - 1;
        
        // Send AFK message
        const backTime = durationText || 'soon';
        const response = `🔴 **${message.author.username}** will be back ${backTime}\n📝 **Reason:** ${reason}`;
        
        const botMessage = await message.channel.send(response);
        
        // Auto-delete the AFK response after 3 seconds
        setTimeout(() => {
            botMessage.delete().catch(console.error);
        }, 3000);
        
        // Schedule return reminder if duration is specified
        if (durationMs > 0) {
            setTimeout(async () => {
                if (session.isActive && session.isOnBreak) {
                    const reminder = await message.channel.send(`⏰ ${message.author}, your break time is up! Use \`b\` to return.`);
                    // Auto-delete reminder after 10 seconds
                    setTimeout(() => reminder.delete().catch(console.error), 10000);
                }
            }, durationMs);
        }
    }
};
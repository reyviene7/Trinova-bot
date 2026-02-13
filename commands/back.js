const moment = require('moment-timezone');

module.exports = {
    data: {
        name: 'b',
        aliases: ['back'],
        description: 'Return from break'
    },
    async execute(message, args, client) {
        const userId = message.author.id;
        const session = client.timeRecords.get(userId);
        
        if (!session) {
            const reply = await message.reply('❌ You don\'t have an active session!');
            setTimeout(() => reply.delete().catch(console.error), 3000);
            return;
        }
        
        if (!session.isOnBreak) {
            const reply = await message.reply('❌ You are not currently on break!');
            setTimeout(() => reply.delete().catch(console.error), 3000);
            return;
        }
        
        const currentBreak = session.breaks[session.currentBreakIndex];
        if (!currentBreak) {
            const reply = await message.reply('❌ Error finding your break session!');
            setTimeout(() => reply.delete().catch(console.error), 3000);
            return;
        }
        
        const now = moment().tz('Asia/Manila');
        currentBreak.endTime = now.toISOString();
        currentBreak.endTimeFormatted = now.format('hh:mm A');
        currentBreak.isActive = false;
        
        // Calculate break duration
        const breakStart = moment(currentBreak.startTime);
        const breakEnd = now;
        const durationMinutes = breakEnd.diff(breakStart, 'minutes');
        const durationHours = breakEnd.diff(breakStart, 'hours', true);
        
        currentBreak.actualDuration = `${durationMinutes} minutes (${durationHours.toFixed(2)} hours)`;
        
        session.isOnBreak = false;
        
        const embed = {
            color: 0x00ff00,
            title: '👋 Welcome Back!',
            description: `${message.author}, I've removed your AFK status.`,
            fields: [
                { name: 'Break Started', value: currentBreak.startTimeFormatted, inline: true },
                { name: 'Break Ended', value: currentBreak.endTimeFormatted, inline: true },
                { name: 'Duration', value: currentBreak.actualDuration, inline: true },
                { name: 'Reason', value: currentBreak.reason, inline: false }
            ],
            timestamp: new Date()
        };
        
        const botMessage = await message.channel.send({ embeds: [embed] });
        
        // Auto-delete the Back response after 3 seconds
        setTimeout(() => {
            botMessage.delete().catch(console.error);
        }, 3000);
    }
};
const moment = require('moment-timezone');

module.exports = {
    data: {
        name: 'report',
        description: 'Generate team report (Admin only)'
    },
    async execute(message, args, client) {
        // Check if user has admin permissions
        if (!message.member.permissions.has('Administrator')) {
            return message.reply('❌ Only administrators can use this command!');
        }
        
        const date = args.join(' ') || moment().tz('Asia/Manila').format('MMMM DD, YYYY');
        
        const activeSessions = Array.from(client.timeRecords.values())
            .filter(session => session.date === date);
        
        if (activeSessions.length === 0) {
            return message.reply(`No active sessions found for ${date}`);
        }
        
        const embed = {
            color: 0xff9900,
            title: `📋 Team Report - ${date}`,
            fields: [
                {
                    name: '👥 Active Employees',
                    value: activeSessions.length.toString(),
                    inline: true
                },
                {
                    name: '🎯 Status',
                    value: `${activeSessions.filter(s => !s.isOnBreak).length} Working\n${activeSessions.filter(s => s.isOnBreak).length} On Break`,
                    inline: true
                }
            ],
            timestamp: new Date()
        };
        
        // List all active employees
        let employeeList = '';
        activeSessions.forEach(session => {
            const status = session.isOnBreak ? '🔴 On Break' : '🟢 Working';
            employeeList += `<@${session.userId}> - ${status}\n`;
        });
        
        embed.fields.push({ name: 'Employee Status', value: employeeList, inline: false });
        
        await message.channel.send({ embeds: [embed] });
    }
};
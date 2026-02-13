const moment = require('moment-timezone');
const db = require('../utils/database');

module.exports = {
    data: {
        name: 'total',
        description: 'View your total working hours',
        aliases: ['totals', 'hours', 'stats']
    },
    async execute(message, args, client) {
        const isAdmin = message.member.permissions.has('Administrator');
        let targetUser = message.author;
        let targetId = message.author.id;
        let targetUsername = message.author.username;
        let subcommand = null;
        
        // First, check if there's a mention or user ID in the args
        let filteredArgs = [];
        let mentionFound = false;
        
        for (let i = 0; i < args.length; i++) {
            const arg = args[i];
            
            // Check for mention
            if (arg.startsWith('<@') && arg.endsWith('>')) {
                if (isAdmin) {
                    try {
                        const mentionId = arg.replace(/<@!?/, '').replace('>', '');
                        targetUser = await client.users.fetch(mentionId);
                        targetId = targetUser.id;
                        targetUsername = targetUser.username;
                        mentionFound = true;
                    } catch (error) {
                        return message.reply('❌ Could not find that user!');
                    }
                } else {
                    return message.reply('❌ Only administrators can view other users\' time statistics!');
                }
            }
            // Check for user ID
            else if (arg.match(/^\d+$/) && arg.length >= 17 && arg.length <= 19) {
                if (isAdmin) {
                    try {
                        targetUser = await client.users.fetch(arg);
                        targetId = targetUser.id;
                        targetUsername = targetUser.username;
                        mentionFound = true;
                    } catch (error) {
                        return message.reply('❌ Could not find user with that ID!');
                    }
                } else {
                    return message.reply('❌ Only administrators can view other users\' time statistics!');
                }
            }
            // Not a mention or ID, so it's part of the command
            else {
                filteredArgs.push(arg);
            }
        }
        
        // Get the subcommand from filtered args
        subcommand = filteredArgs[0]?.toLowerCase();
        
        // Default to showing all options if no subcommand
        if (!subcommand) {
            const embed = {
                color: 0x0099ff,
                title: '📊 Time Tracking Commands',
                description: isAdmin ? 
                    'Use these commands to view working hours (Admins can @mention users):' :
                    'Use these commands to view your working hours:',
                fields: [
                    {
                        name: '📅 Today',
                        value: '`-total today` - View today\'s hours',
                        inline: false
                    },
                    {
                        name: '📆 This Week',
                        value: '`-total week` or `-total thisweek` - View this week\'s total hours',
                        inline: false
                    },
                    {
                        name: '🗓️ This Month',
                        value: '`-total month` or `-total thismonth` - View this month\'s total hours',
                        inline: false
                    },
                    {
                        name: '⌛ All Time',
                        value: '`-total all` or `-total alltime` - View all time total hours',
                        inline: false
                    },
                    {
                        name: '📋 History',
                        value: '`-total history` - View your recent shifts',
                        inline: false
                    }
                ],
                footer: {
                    text: isAdmin ? 'Admins: @mention any user to view their stats' : 'TriNova Time Tracker'
                },
                timestamp: new Date()
            };
            
            return message.channel.send({ embeds: [embed] });
        }
        
        // Handle different subcommands
        if (subcommand === 'today') {
            return this.showToday(message, targetId, targetUsername, isAdmin, targetId !== message.author.id);
        } else if (subcommand === 'week' || subcommand === 'thisweek') {
            return this.showWeek(message, targetId, targetUsername, isAdmin, targetId !== message.author.id);
        } else if (subcommand === 'month' || subcommand === 'thismonth') {
            return this.showMonth(message, targetId, targetUsername, isAdmin, targetId !== message.author.id);
        } else if (subcommand === 'all' || subcommand === 'alltime') {
            return this.showAllTime(message, targetId, targetUsername, isAdmin, targetId !== message.author.id);
        } else if (subcommand === 'history') {
            const limit = filteredArgs[1] || 5;
            return this.showHistory(message, targetId, targetUsername, limit, isAdmin, targetId !== message.author.id);
        } else {
            return message.reply('❌ Unknown subcommand. Use `-total` to see available commands.');
        }
    },

    async showToday(message, userId, username, isAdmin = false, isViewingOther = false) {
        const today = moment().tz('Asia/Manila').format('MMMM DD, YYYY');
        const shifts = db.getUserShifts(userId);
        const todayShift = shifts.find(shift => shift.date === today);
        
        // Check if user has active session
        const activeSession = message.client.timeRecords.get(userId);
        
        const embed = {
            color: 0x00ff00,
            title: `📅 Today's Hours - ${today}`,
            fields: []
        };
        
        // Set the employee field based on who we're viewing
        if (isViewingOther) {
            embed.fields.push(
                { name: '👤 Employee', value: `<@${userId}>`, inline: true },
                { name: '👑 Admin View', value: `Requested by <@${message.author.id}>`, inline: true }
            );
        } else {
            embed.fields.push(
                { name: '👤 Employee', value: `<@${userId}>`, inline: true }
            );
        }
        
        if (todayShift) {
            embed.fields.push(
                { name: '⏰ Shift', value: `${todayShift.startTimeFormatted} - ${todayShift.endTimeFormatted}`, inline: true },
                { name: '💻 Work Time', value: todayShift.totalWorkFormatted, inline: true },
                { name: '📊 Time Made', value: `**${isViewingOther ? `<@${userId}> has` : 'You have'} made ${todayShift.totalWorkFormatted} today**`, inline: false }
            );
        } else if (activeSession) {
            embed.fields.push(
                { name: '⏰ Status', value: '🟢 Currently working', inline: true },
                { name: '⏱️ Started At', value: activeSession.startTimeFormatted, inline: true },
                { name: '📊 Note', value: 'Shift is still in progress. Use `EOD` to end it.', inline: false }
            );
        } else {
            embed.fields.push(
                { name: '📊 Today\'s Hours', value: `No shifts recorded for ${isViewingOther ? `<@${userId}>` : 'you'} today.`, inline: false },
                { name: 'ℹ️', value: 'Start your shift with `DSU Month DD, YYYY (ST: HH:MM AM/PM)`', inline: false }
            );
        }
        
        embed.timestamp = new Date();
        embed.footer = { text: 'TriNova Time Tracker' };
        
        await message.channel.send({ embeds: [embed] });
    },

    async showWeek(message, userId, username, isAdmin = false, isViewingOther = false) {
        const shifts = db.getCurrentWeekShifts(userId);
        const totalMinutes = db.calculateTotalMinutes(shifts);
        const formattedTotal = db.formatMinutes(totalMinutes);
        
        const now = moment().tz('Asia/Manila');
        const startOfWeek = now.clone().startOf('isoWeek').format('MMMM DD');
        const endOfWeek = now.clone().endOf('isoWeek').format('MMMM DD, YYYY');
        
        // Group shifts by day
        const dailyBreakdown = {};
        shifts.forEach(shift => {
            const day = moment(shift.date, 'MMMM DD, YYYY').format('dddd');
            if (!dailyBreakdown[day]) {
                dailyBreakdown[day] = 0;
            }
            dailyBreakdown[day] += shift.totalWorkMinutes || 0;
        });
        
        let breakdownText = '';
        const daysOfWeek = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
        
        daysOfWeek.forEach(day => {
            if (dailyBreakdown[day]) {
                const mins = dailyBreakdown[day];
                const hours = Math.floor(mins / 60);
                const minutes = mins % 60;
                const timeStr = hours > 0 ? `${hours}h ${minutes}m` : `${minutes}m`;
                breakdownText += `📅 ${day}: ${timeStr}\n`;
            } else {
                breakdownText += `📅 ${day}: 0h 0m\n`;
            }
        });
        
        const embed = {
            color: 0xff9900,
            title: `📆 Weekly Hours Summary`,
            description: `${startOfWeek} - ${endOfWeek}`,
            fields: []
        };
        
        // Set the employee field based on who we're viewing
        if (isViewingOther) {
            embed.fields.push(
                { name: '👤 Employee', value: `<@${userId}>`, inline: true },
                { name: '👑 Admin View', value: `Requested by <@${message.author.id}>`, inline: true }
            );
        } else {
            embed.fields.push(
                { name: '👤 Employee', value: `<@${userId}>`, inline: true }
            );
        }
        
        embed.fields.push(
            { name: '📊 Total Week Hours', value: formattedTotal, inline: true },
            { name: '📋 Daily Breakdown', value: breakdownText, inline: false },
            { name: '📈 Total Days Worked', value: `${shifts.length} day${shifts.length !== 1 ? 's' : ''}`, inline: true },
            { name: '📉 Average Per Day', value: shifts.length > 0 ? db.formatMinutes(Math.floor(totalMinutes / shifts.length)) : '0 mins', inline: true }
        );
        
        embed.footer = { text: 'Total week hours duty' };
        embed.timestamp = new Date();
        
        await message.channel.send({ embeds: [embed] });
    },

    async showMonth(message, userId, username, isAdmin = false, isViewingOther = false) {
        const shifts = db.getCurrentMonthShifts(userId);
        const totalMinutes = db.calculateTotalMinutes(shifts);
        const formattedTotal = db.formatMinutes(totalMinutes);
        
        const now = moment().tz('Asia/Manila');
        const monthName = now.format('MMMM YYYY');
        
        // Group by week
        const weeklyBreakdown = {};
        shifts.forEach(shift => {
            const weekNum = moment(shift.date, 'MMMM DD, YYYY').isoWeek();
            if (!weeklyBreakdown[weekNum]) {
                weeklyBreakdown[weekNum] = 0;
            }
            weeklyBreakdown[weekNum] += shift.totalWorkMinutes || 0;
        });
        
        let breakdownText = '';
        Object.keys(weeklyBreakdown).sort().forEach(week => {
            const mins = weeklyBreakdown[week];
            const hours = Math.floor(mins / 60);
            const minutes = mins % 60;
            breakdownText += `📊 Week ${week}: ${hours}h ${minutes}m\n`;
        });
        
        const embed = {
            color: 0x9b59b6,
            title: `🗓️ Monthly Hours Summary - ${monthName}`,
            fields: []
        };
        
        // Set the employee field based on who we're viewing
        if (isViewingOther) {
            embed.fields.push(
                { name: '👤 Employee', value: `<@${userId}>`, inline: true },
                { name: '👑 Admin View', value: `Requested by <@${message.author.id}>`, inline: true }
            );
        } else {
            embed.fields.push(
                { name: '👤 Employee', value: `<@${userId}>`, inline: true }
            );
        }
        
        embed.fields.push(
            { name: '📊 Total Month Hours', value: formattedTotal, inline: true },
            { name: '📋 Days Worked', value: `${shifts.length} days`, inline: true },
            { name: '📈 Weekly Breakdown', value: breakdownText || 'No data yet this month', inline: false }
        );
        
        embed.footer = { text: 'Total month hours duty' };
        embed.timestamp = new Date();
        
        await message.channel.send({ embeds: [embed] });
    },

    async showAllTime(message, userId, username, isAdmin = false, isViewingOther = false) {
        const shifts = db.getAllTimeShifts(userId);
        const totalMinutes = db.calculateTotalMinutes(shifts);
        const formattedTotal = db.formatMinutes(totalMinutes);
        
        // Calculate stats
        const totalDays = shifts.length;
        let totalBreaks = 0;
        shifts.forEach(shift => totalBreaks += shift.breaks?.length || 0);
        
        // Find first shift date
        let firstShiftDate = 'N/A';
        if (shifts.length > 0) {
            const dates = shifts.map(s => moment(s.date, 'MMMM DD, YYYY').valueOf());
            const firstDate = moment(Math.min(...dates));
            firstShiftDate = firstDate.format('MMMM DD, YYYY');
        }
        
        const embed = {
            color: 0xe67e22,
            title: `⌛ All Time Hours Summary`,
            description: `Since ${firstShiftDate}`,
            fields: []
        };
        
        // Set the employee field based on who we're viewing
        if (isViewingOther) {
            embed.fields.push(
                { name: '👤 Employee', value: `<@${userId}>`, inline: true },
                { name: '👑 Admin View', value: `Requested by <@${message.author.id}>`, inline: true }
            );
        } else {
            embed.fields.push(
                { name: '👤 Employee', value: `<@${userId}>`, inline: true }
            );
        }
        
        embed.fields.push(
            { name: '📊 Total All Time Hours', value: formattedTotal, inline: true },
            { name: '📋 Total Shifts', value: `${totalDays} days`, inline: true },
            { name: '☕ Total Breaks Taken', value: `${totalBreaks} breaks`, inline: true },
            { name: '📈 Average Per Day', value: totalDays > 0 ? db.formatMinutes(Math.floor(totalMinutes / totalDays)) : '0 mins', inline: true }
        );
        
        embed.footer = { text: 'Total all time working hours' };
        embed.timestamp = new Date();
        
        await message.channel.send({ embeds: [embed] });
    },

    async showHistory(message, userId, username, limit = 5, isAdmin = false, isViewingOther = false) {
        const shifts = db.getUserShifts(userId);
        
        // Get last N shifts (default 5, max 10)
        const numShifts = Math.min(parseInt(limit) || 5, 10);
        const recentShifts = shifts.slice(-numShifts).reverse();
        
        if (recentShifts.length === 0) {
            return message.reply(`📋 No shift history found for <@${userId}>.`);
        }
        
        let historyText = '';
        recentShifts.forEach((shift, index) => {
            historyText += `**${index + 1}. ${shift.date}**\n`;
            historyText += `   ⏰ ${shift.startTimeFormatted} - ${shift.endTimeFormatted}\n`;
            historyText += `   💻 Worked: ${shift.totalWorkFormatted}\n`;
            if (shift.breaks?.length > 0) {
                historyText += `   ☕ Breaks: ${shift.breaks.length}\n`;
            }
            historyText += '\n';
        });
        
        const embed = {
            color: 0x3498db,
            title: `📋 Recent Shift History - ${username}`,
            fields: []
        };
        
        // Set the employee field based on who we're viewing
        if (isViewingOther) {
            embed.fields.push(
                { name: '👤 Employee', value: `<@${userId}>`, inline: true },
                { name: '👑 Admin View', value: `Requested by <@${message.author.id}>`, inline: true }
            );
        } else {
            embed.fields.push(
                { name: '👤 Employee', value: `<@${userId}>`, inline: true }
            );
        }
        
        embed.fields.push(
            { name: '📊 Total Shifts', value: `${shifts.length} days`, inline: true },
            { name: `📅 Last ${recentShifts.length} Shifts`, value: historyText, inline: false }
        );
        
        embed.footer = { text: 'Use -total history <number> to see more (max 10)' };
        embed.timestamp = new Date();
        
        await message.channel.send({ embeds: [embed] });
    }
};
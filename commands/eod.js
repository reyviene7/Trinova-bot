const moment = require('moment-timezone');
const db = require('../utils/database');

module.exports = {
    data: {
        name: 'eod',
        description: 'End your shift and generate report'
    },
    async execute(message, args, client) {
        const userId = message.author.id;
        const session = client.timeRecords.get(userId);
        
        if (!session) {
            const reply = await message.reply('❌ You don\'t have an active session to end!');
            setTimeout(() => reply.delete().catch(console.error), 3000);
            return;
        }
        
        // Parse EOD message for task statuses
        const content = message.content;
        const lines = content.split('\n');
        
        // Extract task statuses from EOD message
        // Format: 
        // EOD February 12, 2026
        // Bodyline - in progress
        // Kiwalan Prospect Client Meeting - done
        const eodTasks = [];
        let eodDate = null;
        
        for (const line of lines) {
            const trimmedLine = line.trim();
            
            // Parse EOD date
            if (trimmedLine.startsWith('EOD')) {
                const dateMatch = trimmedLine.match(/EOD\s+([A-Za-z]+\s+\d{1,2},\s+\d{4})/i);
                if (dateMatch) {
                    eodDate = dateMatch[1].trim();
                }
                continue;
            }
            
            // Parse tasks with status
            if (trimmedLine.includes('-')) {
                const parts = trimmedLine.split('-');
                if (parts.length >= 2) {
                    const taskName = parts[0].trim();
                    const status = parts[1].trim().toLowerCase();
                    eodTasks.push({
                        name: taskName,
                        status: status
                    });
                }
            }
        }
        
        const now = moment().tz('Asia/Manila');
        session.endTime = now.toISOString();
        session.endTimeFormatted = now.format('hh:mm A');
        session.isActive = false;
        
        // Calculate total shift time
        const startTime = moment(session.startTime);
        const endTime = moment(session.endTime);
        const totalShiftMs = endTime.diff(startTime);
        
        // Calculate break time
        let totalBreakMs = 0;
        session.breaks.forEach(breakSession => {
            if (breakSession.endTime) {
                const breakStart = moment(breakSession.startTime);
                const breakEnd = moment(breakSession.endTime);
                totalBreakMs += breakEnd.diff(breakStart);
            }
        });
        
        const totalWorkMs = totalShiftMs - totalBreakMs;
        
        // Format durations
        const formatDuration = (ms) => {
            const hours = Math.floor(ms / (1000 * 60 * 60));
            const minutes = Math.floor((ms % (1000 * 60 * 60)) / (1000 * 60));
            
            if (hours === 0) {
                return `${minutes} mins`;
            } else if (minutes === 0) {
                return `${hours}h`;
            } else {
                return `${hours}h ${minutes}m`;
            }
        };
        
        const totalShift = formatDuration(totalShiftMs);
        const totalBreak = formatDuration(totalBreakMs);
        const totalWork = formatDuration(totalWorkMs);
        
        // Calculate work time in minutes for the message
        const totalWorkMinutes = Math.floor(totalWorkMs / (1000 * 60));
        
        // Check if this is an overnight shift
        const shiftStartDate = moment(session.startTime).format('MMMM DD, YYYY');
        const shiftEndDate = now.format('MMMM DD, YYYY');
        const isOvernight = shiftStartDate !== shiftEndDate;
        
        const shiftData = {
            userId: session.userId,
            username: session.username,
            date: session.date, // This is the original start date
            endDate: now.format('MMMM DD, YYYY'), // Track when shift actually ended
            startTime: session.startTime,
            startTimeFormatted: session.startTimeFormatted,
            endTime: session.endTime,
            endTimeFormatted: session.endTimeFormatted,
            totalShiftMs: totalShiftMs,
            totalWorkMs: totalWorkMs,
            totalBreakMs: totalBreakMs,
            totalShiftFormatted: totalShift,
            totalWorkFormatted: totalWork,
            totalBreakFormatted: totalBreak,
            totalWorkMinutes: Math.floor(totalWorkMs / (1000 * 60)),
            breaks: session.breaks,
            todoTasks: session.todoTasks,
            eodTasks: eodTasks,
            role: session.role,
            isOvertime: session.isOvertime || false,
            isOvernight: isOvernight
        };
        
        db.saveShift(userId, shiftData);
        console.log(`💾 Saved shift for ${session.username} - Started: ${session.date}, Ended: ${now.format('MMMM DD, YYYY')} (${totalWork})`);

        // Create the "time made" message
        let timeMadeMessage = '';
        if (totalWorkMinutes < 60) {
            timeMadeMessage = `You have made ${totalWorkMinutes} mins today`;
        } else {
            const hours = Math.floor(totalWorkMinutes / 60);
            const minutes = totalWorkMinutes % 60;
            if (minutes === 0) {
                timeMadeMessage = `You have made ${hours} hours today`;
            } else {
                timeMadeMessage = `You have made ${hours} hours and ${minutes} mins today`;
            }
        }
        
        // Add overtime/night shift indicator
        if (isOvernight) {
            timeMadeMessage += `\n⚠️ This was an overnight shift (Started: ${session.startTimeFormatted} on ${session.date})`;
        } else if (session.isOvertime) {
            timeMadeMessage += `\n⚠️ This was an overtime shift for ${session.date}`;
        }
        
        let footerText = `EOD - ${session.date}`;

        // Try to get first task from EOD tasks
        if (eodTasks.length > 0) {
            footerText = `${eodTasks[0].name} - ${eodTasks[0].status}`;
        } 
        // Fallback to first task from session tasks
        else if (session.todoTasks && session.todoTasks.length > 0) {
            const firstTask = session.todoTasks[0];
            const status = firstTask.status === 'done' || firstTask.completed ? 'done' : 'in progress';
            footerText = `${firstTask.description} - ${status}`;
        }

        // Create EOD report
        const embed = {
            color: isOvernight ? 0x9b59b6 : (session.isOvertime ? 0xff9900 : 0x0099ff),
            title: `📊 EOD Report - ${session.date}`,
            description: `**End of Day Summary**\n${timeMadeMessage}`,
            fields: [
                { 
                    name: '👤 Employee', 
                    value: `<@${userId}>`, 
                    inline: true 
                },
                { 
                    name: '🎭 Role', 
                    value: session.role, 
                    inline: true 
                },
                { 
                    name: '⏰ Shift Duration', 
                    value: `${session.startTimeFormatted} - ${session.endTimeFormatted}`, 
                    inline: false 
                },
                { 
                    name: '📊 Time Summary', 
                    value: `🕒 Total Shift: ${totalShift}\n☕ Break Time: ${totalBreak}\n💻 Work Time: ${totalWork}`, 
                    inline: false 
                }
            ],
            footer: { 
                text: footerText
            },
            timestamp: new Date()
        };
        
        // Add shift type indicator
        let shiftTypeText = '';
        if (isOvernight) {
            shiftTypeText = `🌙 Overnight Shift (Started ${session.date} at ${session.startTimeFormatted})`;
        } else if (session.isOvertime) {
            shiftTypeText = `⚠️ Overtime Shift for ${session.date}`;
        } else {
            shiftTypeText = `📅 Regular Shift for ${session.date}`;
        }
        
        embed.fields.push({
            name: '📌 Shift Type',
            value: shiftTypeText,
            inline: false
        });
        
        // Add break details
        if (session.breaks.length > 0) {
            let breakDetails = '';
            session.breaks.forEach((breakSession, index) => {
                if (breakSession.endTime) {
                    breakDetails += `**Break ${index + 1}:** ${breakSession.startTimeFormatted} - ${breakSession.endTimeFormatted} | ${breakSession.reason} (${breakSession.actualDuration})\n`;
                } else {
                    breakDetails += `**Break ${index + 1}:** ${breakSession.startTimeFormatted} - Ongoing | ${breakSession.reason}\n`;
                }
            });
            
            embed.fields.push({ 
                name: '☕ Break Details', 
                value: breakDetails || 'No breaks taken', 
                inline: false 
            });
        }
        
        // Add task summary from EOD message
        if (eodTasks.length > 0) {
            let taskSummary = '';
            eodTasks.forEach(task => {
                const statusEmoji = task.status === 'done' ? '✅' : '🔄';
                taskSummary += `${statusEmoji} ${task.name} - ${task.status}\n`;
            });
            
            embed.fields.push({ 
                name: '📋 Task Status', 
                value: taskSummary, 
                inline: false 
            });
        } else if (session.todoTasks && session.todoTasks.length > 0) {
            // Fallback to session tasks if no EOD tasks provided
            let taskSummary = '';
            const completedTasks = session.todoTasks.filter(t => t.status === 'done' || t.completed);
            const pendingTasks = session.todoTasks.filter(t => t.status !== 'done' && !t.completed);
            
            taskSummary += `✅ Completed: ${completedTasks.length}/${session.todoTasks.length}\n\n`;
            
            if (completedTasks.length > 0) {
                taskSummary += '**Completed:**\n';
                completedTasks.forEach(task => {
                    taskSummary += `✅ ${task.description}\n`;
                });
                taskSummary += '\n';
            }
            
            if (pendingTasks.length > 0) {
                taskSummary += '**In Progress:**\n';
                pendingTasks.forEach(task => {
                    taskSummary += `🔄 ${task.description}\n`;
                });
            }
            
            embed.fields.push({ 
                name: '📋 Task Summary', 
                value: taskSummary, 
                inline: false 
            });
        }
        
        const botMessage = await message.channel.send({ embeds: [embed] });
        
        // Auto-delete the EOD response after 3 seconds
        setTimeout(() => {
            botMessage.delete().catch(console.error);
        }, 3000);
        
        // Clear session
        client.timeRecords.delete(userId);
    }
};
const moment = require('moment-timezone');
const db = require('../utils/database');

module.exports = {
    data: {
        name: 'dsu',
        description: 'Start your daily shift with date, time, and tasks'
    },
    
    async execute(message, args, client) {
        const userId = message.author.id;
        const username = message.author.tag;
        
        // Check if user already has active session
        if (client.timeRecords.has(userId)) {
            const reply = await message.reply('❌ You already have an active shift! Use `EOD` to end it before starting a new one.');
            setTimeout(() => reply.delete().catch(console.error), 3000);
            return;
        }
        
        // Get the full message content
        const content = message.content;
        
        // More flexible regex - handles various space formats
        // Matches: "DSU February 11, 2026 (ST: 8:33 AM)" or "DSU February 11, 2026 (ST:8:33AM)"
        const dsuRegex = /DSU\s+([A-Za-z]+\s+\d{1,2},\s+\d{4})\s*\(\s*ST\s*:\s*(\d{1,2}\s*:\s*\d{2}\s*[AP]M)\s*\)/i;
        const match = content.match(dsuRegex);
        
        if (!match) {
            const reply = await message.reply('❌ Invalid format! Please use: `DSU Month DD, YYYY (ST: HH:MM AM/PM)`\nExample: `DSU February 11, 2026 (ST: 8:33 AM)`');
            setTimeout(() => reply.delete().catch(console.error), 3000);
            return;
        }
        
        const dateStr = match[1].trim(); // "February 11, 2026"
        let timeStr = match[2].trim(); // "8:33 AM" or "8:33AM"
        
        // Clean up time string (remove extra spaces)
        timeStr = timeStr.replace(/\s+/g, ' ').replace(/\s*([AP]M)/i, '$1');
        
        // Parse the date and time
        const startDateTime = moment.tz(`${dateStr} ${timeStr}`, 'MMMM DD, YYYY h:mm A', 'Asia/Manila');
        
        if (!startDateTime.isValid()) {
            const reply = await message.reply('❌ Invalid date or time format!');
            setTimeout(() => reply.delete().catch(console.error), 3000);
            return;
        }
        
        // ============ DATE VALIDATION ============
        const today = moment().tz('Asia/Manila').startOf('day');
        const shiftDate = startDateTime.clone().startOf('day');
        
        // Check if shift date is in the future
        if (shiftDate.isAfter(today)) {
            const reply = await message.reply('❌ Cannot start a shift for a future date! Please use today\'s date or a past date for overtime.');
            setTimeout(() => reply.delete().catch(console.error), 3000);
            return;
        }
        
        // Check if shift date is more than 7 days in the past (optional, prevents very old shifts)
        const sevenDaysAgo = moment().tz('Asia/Manila').subtract(7, 'days').startOf('day');
        if (shiftDate.isBefore(sevenDaysAgo)) {
            const reply = await message.reply('❌ Cannot start a shift from more than 7 days ago. Please contact an administrator if you need to record older overtime.');
            setTimeout(() => reply.delete().catch(console.error), 3000);
            return;
        }
        
        // Check if trying to start a shift for a date that already has a completed shift
        const userShifts = db.getUserShifts(userId);
        const existingShift = userShifts.find(shift => 
            moment(shift.date, 'MMMM DD, YYYY').isSame(shiftDate, 'day')
        );
        
        if (existingShift) {
            const reply = await message.reply(`❌ You already have a completed shift recorded for ${dateStr}. Cannot start another shift for the same day.`);
            setTimeout(() => reply.delete().catch(console.error), 3000);
            return;
        }
        // ==========================================

        // Debug logging
        console.log('=== DSU COMMAND DEBUG ===');
        console.log('Full message content:');
        console.log(message.content);
        console.log('Lines:');
        message.content.split('\n').forEach((line, i) => {
            console.log(`Line ${i}: "${line}"`);
        });
        console.log('========================');
        
        // Extract todo tasks (lines after the DSU line)
        const lines = content.split('\n');
        const todoTasks = [];
        let foundDSULine = false;
        
        for (const line of lines) {
            const trimmedLine = line.trim();
            if (trimmedLine.startsWith('DSU')) {
                foundDSULine = true;
                continue;
            }
            
            if (foundDSULine && trimmedLine.length > 0 && !trimmedLine.startsWith('DSU')) {
                // Remove leading dash if present, then trim
                let task = trimmedLine;
                if (task.startsWith('-')) {
                    task = task.substring(1).trim();
                } else if (task.startsWith('•') || task.startsWith('*')) {
                    task = task.substring(1).trim();
                }
                
                if (task) {
                    todoTasks.push({
                        description: task,
                        status: 'pending',
                        completedAt: null
                    });
                    console.log(`📋 Added task: ${task}`);
                }
            }
        }
        
        // Create session with parsed date/time and todos
        const session = {
            userId,
            username,
            date: startDateTime.format('MMMM DD, YYYY'),
            startTime: startDateTime.toISOString(),
            startTimeFormatted: startDateTime.format('hh:mm A'),
            todoTasks: todoTasks,
            breaks: [],
            isActive: true,
            isOnBreak: false,
            isOvertime: shiftDate.isBefore(today), // Flag for overtime shifts
            originalDate: startDateTime.format('MMMM DD, YYYY'),
            role: message.member?.roles?.cache?.first()?.name || 'Member',
            createdAt: moment().tz('Asia/Manila').toISOString()
        };
        
        client.timeRecords.set(userId, session);
        
        // Get first task for footer
        const firstTask = todoTasks.length > 0 ? todoTasks[0].description : 'No objectives set';

        // Create embed response
        const embed = {
            color: session.isOvertime ? 0xff9900 : 0x00ff00, // Orange for overtime, green for normal
            title: session.isOvertime ? `🌙 Overtime DSU - ${session.date}` : `🌅 DSU - ${session.date}`,
            description: `**ST: ${session.startTimeFormatted}**${session.isOvertime ? '\n⚠️ **Overtime Shift**' : ''}`,
            fields: [
                { 
                    name: '👤 User', 
                    value: `<@${userId}>`, 
                    inline: true 
                },
                { 
                    name: '🎭 Role', 
                    value: session.role, 
                    inline: true 
                },
                { 
                    name: '⏰ Start Time', 
                    value: session.startTimeFormatted, 
                    inline: true 
                }
            ],
            timestamp: new Date(),
            footer: { 
                text: firstTask
            }
        };
        
        // Add todo tasks to embed if there are any
        if (todoTasks.length > 0) {
            let tasksList = '';
            todoTasks.forEach((task, index) => {
                tasksList += `• ${task.description}\n`;
            });
            
            embed.fields.push({
                name: '📋 Today\'s Objectives',
                value: tasksList,
                inline: false
            });
        }
        
        const botMessage = await message.channel.send({ embeds: [embed] });
        
        // Auto-delete the DSU response after 3 seconds
        setTimeout(() => {
            botMessage.delete().catch(console.error);
        }, 3000);
    }
};
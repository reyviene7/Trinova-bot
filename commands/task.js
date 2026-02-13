const moment = require('moment-timezone');

module.exports = {
    data: {
        name: 'task',
        description: 'Manage your daily tasks'
    },
    async execute(message, args, client) {
        const userId = message.author.id;
        const session = client.timeRecords.get(userId);
        
        if (!session) {
            return message.reply('❌ You need to start your shift first with `DSU`!');
        }
        
        const subcommand = args[0]?.toLowerCase();
        
        if (subcommand === 'done' || subcommand === 'complete') {
            // -task done 1 - mark task #1 as complete
            const taskNumber = parseInt(args[1]) - 1;
            
            if (isNaN(taskNumber) || taskNumber < 0 || taskNumber >= session.todoTasks.length) {
                return message.reply('❌ Invalid task number!');
            }
            
            const task = session.todoTasks[taskNumber];
            task.completed = true;
            task.completedAt = moment().tz('Asia/Manila').toISOString();
            
            await message.reply(`✅ Marked task "${task.description}" as complete!`);
            
        } else if (subcommand === 'add') {
            // -task add New task description
            const taskDesc = args.slice(1).join(' ');
            
            if (!taskDesc) {
                return message.reply('❌ Please provide a task description!');
            }
            
            session.todoTasks.push({
                description: taskDesc,
                completed: false,
                completedAt: null
            });
            
            await message.reply(`📋 Added new task: "${taskDesc}"`);
            
        } else if (subcommand === 'list') {
            // -task list - show all tasks
            if (session.todoTasks.length === 0) {
                return message.reply('📋 No tasks for today!');
            }
            
            let tasksList = '';
            session.todoTasks.forEach((task, index) => {
                const status = task.completed ? '✅' : '⭕';
                tasksList += `${status} Task ${index + 1}: ${task.description}\n`;
            });
            
            const embed = {
                color: 0x0099ff,
                title: `📋 Tasks for ${session.date}`,
                description: tasksList,
                footer: { text: 'Use -task done <number> to mark tasks as complete' }
            };
            
            await message.channel.send({ embeds: [embed] });
        }
    }
};
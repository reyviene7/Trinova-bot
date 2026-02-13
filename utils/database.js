const fs = require('fs');
const path = require('path');
const moment = require('moment-timezone');

class TimeDatabase {
    constructor() {
        this.dataDir = path.join(__dirname, '../data');
        this.shiftsFile = path.join(this.dataDir, 'shifts.json');
        this.ensureFile();
    }

    ensureFile() {
        if (!fs.existsSync(this.dataDir)) {
            fs.mkdirSync(this.dataDir, { recursive: true });
        }
        if (!fs.existsSync(this.shiftsFile)) {
            fs.writeFileSync(this.shiftsFile, JSON.stringify({}));
        }
    }

    read() {
        try {
            const data = fs.readFileSync(this.shiftsFile, 'utf8');
            return JSON.parse(data);
        } catch (error) {
            return {};
        }
    }

    write(data) {
        fs.writeFileSync(this.shiftsFile, JSON.stringify(data, null, 2));
    }

    // Save completed shift to user's history
    saveShift(userId, shiftData) {
        const db = this.read();
        
        if (!db[userId]) {
            db[userId] = [];
        }
        
        // Add timestamp for when this was saved
        shiftData.savedAt = moment().tz('Asia/Manila').toISOString();
        
        db[userId].push(shiftData);
        this.write(db);
        
        return shiftData;
    }

    // Get all shifts for a user
    getUserShifts(userId) {
        const db = this.read();
        return db[userId] || [];
    }

    // Get shifts for a specific date range
    getShiftsInDateRange(userId, startDate, endDate) {
        const shifts = this.getUserShifts(userId);
        const start = moment(startDate);
        const end = moment(endDate);
        
        return shifts.filter(shift => {
            const shiftDate = moment(shift.date, 'MMMM DD, YYYY');
            return shiftDate.isBetween(start, end, 'day', '[]');
        });
    }

    // Get shifts for current week (Monday-Sunday)
    getCurrentWeekShifts(userId) {
        const now = moment().tz('Asia/Manila');
        const startOfWeek = moment(now).startOf('isoWeek'); // Monday
        const endOfWeek = moment(now).endOf('isoWeek'); // Sunday
        
        return this.getShiftsInDateRange(userId, startOfWeek, endOfWeek);
    }

    // Get shifts for current month
    getCurrentMonthShifts(userId) {
        const now = moment().tz('Asia/Manila');
        const startOfMonth = moment(now).startOf('month');
        const endOfMonth = moment(now).endOf('month');
        
        return this.getShiftsInDateRange(userId, startOfMonth, endOfMonth);
    }

    // Get all time shifts
    getAllTimeShifts(userId) {
        return this.getUserShifts(userId);
    }

    // Calculate total minutes from shifts
    calculateTotalMinutes(shifts) {
        return shifts.reduce((total, shift) => {
            return total + (shift.totalWorkMinutes || 0);
        }, 0);
    }

    // Format minutes into readable string
    formatMinutes(minutes) {
        const hours = Math.floor(minutes / 60);
        const mins = minutes % 60;
        
        if (hours === 0) {
            return `${mins} mins`;
        } else if (mins === 0) {
            return `${hours} hours`;
        } else {
            return `${hours} hours and ${mins} mins`;
        }
    }
}

module.exports = new TimeDatabase();
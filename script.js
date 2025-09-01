// Global variables
let currentSession = null;
let countdownInterval = null;
let reminderTimeout = null;

// UI Elements
const setupMode = document.getElementById('setupMode');
const activeMode = document.getElementById('activeMode');
const phoneStatus = document.getElementById('phoneStatus');
const modeTabs = document.querySelectorAll('.mode-tab');
const modeContents = document.querySelectorAll('.mode-content');
const activateBtn = document.getElementById('activateBtn');
const endBtn = document.getElementById('endBtn');
const extendBtn = document.getElementById('extendBtn');
const customOverride = document.getElementById('customOverride');
const customContacts = document.getElementById('customContacts');
const notification = document.getElementById('notification');

// Application initialization
document.addEventListener('DOMContentLoaded', function() {
    initializeApp();
});

/**
 * Initialize the application
 */
function initializeApp() {
    setupEventListeners();
    loadSessionHistory();
    checkForActiveSession();
}

/**
 * Set up all event listeners
 */
function setupEventListeners() {
    // Mode switching
    modeTabs.forEach(tab => {
        tab.addEventListener('click', () => switchMode(tab));
    });

    // Custom override toggle
    customOverride.addEventListener('change', toggleCustomContacts);

    // Main action buttons
    activateBtn.addEventListener('click', activateSilentMode);
    endBtn.addEventListener('click', endSilentMode);
    extendBtn.addEventListener('click', extendSession);

    // Form validation
    document.getElementById('hours').addEventListener('input', validateTimeInput);
    document.getElementById('minutes').addEventListener('input', validateTimeInput);
}

/**
 * Switch between timer and calendar modes
 */
function switchMode(selectedTab) {
    modeTabs.forEach(t => t.classList.remove('active'));
    modeContents.forEach(c => c.classList.remove('active'));
    
    selectedTab.classList.add('active');
    document.getElementById(selectedTab.dataset.mode + 'Mode').classList.add('active');
}

/**
 * Toggle custom contacts section
 */
function toggleCustomContacts() {
    customContacts.style.display = customOverride.checked ? 'block' : 'none';
}

/**
 * Validate time input fields
 */
function validateTimeInput(event) {
    const input = event.target;
    const value = parseInt(input.value);
    const max = parseInt(input.max);
    const min = parseInt(input.min);

    if (value > max) {
        input.value = max;
    } else if (value < min) {
        input.value = min;
    }
}

/**
 * Activate silent mode with selected settings
 */
function activateSilentMode() {
    const sessionData = getSessionData();
    
    if (!sessionData) {
        return; // Validation failed
    }

    // Create session object
    currentSession = {
        startTime: Date.now(),
        duration: sessionData.duration,
        type: sessionData.type,
        details: sessionData.details,
        reminderSent: false,
        overrides: getOverrideSettings()
    };

    // Update UI
    updateUIForActiveSession();

    // Start countdown and set reminders
    startCountdown();
    setReminder();

    // Save session
    saveCurrentSession();

    showNotification('🔇 Silent mode activated');
}

/**
 * Get session data based on selected mode
 */
function getSessionData() {
    const activeTab = document.querySelector('.mode-tab.active').dataset.mode;
    
    if (activeTab === 'timer') {
        return getTimerSessionData();
    } else {
        return getCalendarSessionData();
    }
}

/**
 * Get timer mode session data
 */
function getTimerSessionData() {
    const hours = parseInt(document.getElementById('hours').value) || 0;
    const minutes = parseInt(document.getElementById('minutes').value) || 0;
    
    if (hours === 0 && minutes === 0) {
        showNotification('Please set a duration greater than 0');
        return null;
    }

    return {
        duration: (hours * 60 + minutes) * 60 * 1000, // Convert to milliseconds
        type: 'Timer',
        details: `${hours}h ${minutes}m`
    };
}

/**
 * Get calendar mode session data
 */
function getCalendarSessionData() {
    const selectedEvent = document.getElementById('calendarEvent').value;
    
    if (!selectedEvent) {
        showNotification('Please select a calendar event');
        return null;
    }

    // Predefined event durations
    const eventDurations = {
        'meeting': 60 * 60 * 1000,      // 1 hour
        'class': 90 * 60 * 1000,        // 1.5 hours
        'presentation': 60 * 60 * 1000   // 1 hour
    };

    return {
        duration: eventDurations[selectedEvent],
        type: 'Calendar',
        details: selectedEvent.charAt(0).toUpperCase() + selectedEvent.slice(1)
    };
}

/**
 * Get override settings
 */
function getOverrideSettings() {
    return {
        family: document.getElementById('familyOverride').checked,
        emergency: document.getElementById('emergencyOverride').checked,
        custom: document.getElementById('customOverride').checked,
        customContacts: getCustomContacts()
    };
}

/**
 * Get custom contacts
 */
function getCustomContacts() {
    const contacts = [];
    const contactInputs = document.querySelectorAll('.contact-input');
    
    contactInputs.forEach(input => {
        const name = input.querySelector('input[type="text"]').value;
        const phone = input.querySelector('input[type="tel"]').value;
        
        if (name && phone) {
            contacts.push({ name, phone });
        }
    });
    
    return contacts;
}

/**
 * Update UI for active session
 */
function updateUIForActiveSession() {
    setupMode.style.display = 'none';
    activeMode.style.display = 'block';
    phoneStatus.textContent = 'Silent Mode Active';
    document.getElementById('sessionDetails').innerHTML = 
        `${currentSession.type}: ${currentSession.details}`;
}

/**
 * Start countdown timer
 */
function startCountdown() {
    countdownInterval = setInterval(() => {
        if (!currentSession) return;

        const elapsed = Date.now() - currentSession.startTime;
        const remaining = currentSession.duration - elapsed;

        if (remaining <= 0) {
            endSilentMode();
            return;
        }

        updateCountdownDisplay(remaining);
    }, 1000);
}

/**
 * Update countdown display
 */
function updateCountdownDisplay(remaining) {
    const hours = Math.floor(remaining / (1000 * 60 * 60));
    const minutes = Math.floor((remaining % (1000 * 60 * 60)) / (1000 * 60));
    const seconds = Math.floor((remaining % (1000 * 60)) / 1000);

    document.getElementById('countdown').textContent = 
        `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
}

/**
 * Set reminder notification
 */
function setReminder() {
    if (!document.getElementById('reminderEnabled').checked || 
        currentSession.duration <= 5 * 60 * 1000) {
        return;
    }

    reminderTimeout = setTimeout(() => {
        showNotification('📱 Silent mode will end in 5 minutes');
        currentSession.reminderSent = true;
        saveCurrentSession();
    }, currentSession.duration - 5 * 60 * 1000);
}

/**
 * End silent mode
 */
function endSilentMode() {
    if (!currentSession) return;

    // Clear timers
    clearTimers();

    // Add to history
    addToHistory();

    // Reset UI
    resetUIAfterSession();

    // Clear session data
    clearCurrentSession();

    showNotification('🔊 Silent mode ended - Ringer restored!');
}

/**
 * Extend current session by 15 minutes
 */
function extendSession() {
    if (!currentSession) return;

    currentSession.duration += 15 * 60 * 1000; // Add 15 minutes
    saveCurrentSession();
    
    showNotification('⏰ Session extended by 15 minutes');

    // Reset reminder if needed
    resetReminder();
}

/**
 * Reset reminder after extension
 */
function resetReminder() {
    if (currentSession.reminderSent || !reminderTimeout) return;

    clearTimeout(reminderTimeout);
    
    const remaining = currentSession.duration - (Date.now() - currentSession.startTime);
    
    if (remaining > 5 * 60 * 1000) {
        reminderTimeout = setTimeout(() => {
            showNotification('📱 Silent mode will end in 5 minutes');
            currentSession.reminderSent = true;
            saveCurrentSession();
        }, remaining - 5 * 60 * 1000);
    }
}

/**
 * Clear all timers
 */
function clearTimers() {
    if (countdownInterval) {
        clearInterval(countdownInterval);
        countdownInterval = null;
    }
    
    if (reminderTimeout) {
        clearTimeout(reminderTimeout);
        reminderTimeout = null;
    }
}

/**
 * Reset UI after session ends
 */
function resetUIAfterSession() {
    setupMode.style.display = 'block';
    activeMode.style.display = 'none';
    phoneStatus.textContent = 'Phone Ready';
}

/**
 * Add completed session to history
 */
function addToHistory() {
    const historyList = document.getElementById('historyList');
    const sessionDuration = Math.floor(currentSession.duration / (1000 * 60)); // minutes
    const hours = Math.floor(sessionDuration / 60);
    const minutes = sessionDuration % 60;
    
    let durationText = '';
    if (hours > 0) durationText += `${hours}h `;
    if (minutes > 0) durationText += `${minutes}m`;

    const historyItem = document.createElement('div');
    historyItem.className = 'history-item';
    historyItem.innerHTML = `
        <span>${currentSession.details} - ${durationText}</span>
        <small>Just now</small>
    `;

    historyList.insertBefore(historyItem, historyList.firstChild);

    // Keep only last 5 items
    while (historyList.children.length > 5) {
        historyList.removeChild(historyList.lastChild);
    }

    saveSessionHistory();
}

/**
 * Show notification message
 */
function showNotification(message) {
    notification.textContent = message;
    notification.classList.add('show');

    setTimeout(() => {
        notification.classList.remove('show');
    }, 3000);
}

/**
 * Save current session to memory
 */
function saveCurrentSession() {
    // In a real app, this would save to localStorage or send to server
    console.log('Session saved:', currentSession);
}

/**
 * Clear current session data
 */
function clearCurrentSession() {
    currentSession = null;
    // In a real app, this would clear from localStorage
}

/**
 * Load session history
 */
function loadSessionHistory() {
    // In a real app, this would load from localStorage or server
    console.log('Session history loaded');
}

/**
 * Save session history
 */
function saveSessionHistory() {
    // In a real app, this would save to localStorage or server
    console.log('Session history saved');
}

/**
 * Check for active session on app start
 */
function checkForActiveSession() {
    // In a real app, this would check localStorage for active sessions
    console.log('Checking for active session');
}

/**
 * Simulate phone state changes for demo
 */
function simulatePhoneStateChanges() {
    setInterval(() => {
        if (currentSession) {
            const statusMessages = [
                'Silent Mode Active',
                '🔇 All notifications muted',
                '📱 Emergency calls allowed',
                'Silent Mode Active'
            ];
            phoneStatus.textContent = statusMessages[Math.floor(Math.random() * statusMessages.length)];
        }
    }, 5000);
}

// Start phone state simulation
simulatePhoneStateChanges();

// Export functions for potential module use
if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        activateSilentMode,
        endSilentMode,
        extendSession,
        showNotification
    };
}
// State variables
let processes = [];
let colors = ['#3498db', '#9b59b6', '#2ecc71', '#f1c40f', '#e67e22', '#1abc9c', '#34495e', '#d35400', '#16a085', '#27ae60'];
let colorIndex = 0;

// DOM Elements
const processIdInput = document.getElementById('processId');
const arrivalTimeInput = document.getElementById('arrivalTime');
const burstTimeInput = document.getElementById('burstTime');
const addBtn = document.getElementById('addBtn');
const errorMsg = document.getElementById('errorMsg');
const processQueueBody = document.getElementById('processQueueBody');
const simulateBtn = document.getElementById('simulateBtn');
const resetBtn = document.getElementById('resetBtn');
const algorithmSelect = document.getElementById('algorithm');
const resultsSection = document.getElementById('resultsSection');
const resultsBody = document.getElementById('resultsBody');
const ganttChart = document.getElementById('ganttChart');
const avgWaitTimeEl = document.getElementById('avgWaitTime');
const avgTurnTimeEl = document.getElementById('avgTurnTime');

// Event Listeners
addBtn.addEventListener('click', addProcess);
simulateBtn.addEventListener('click', runSimulation);
resetBtn.addEventListener('click', resetAll);

// Support Enter key for adding process
[processIdInput, arrivalTimeInput, burstTimeInput].forEach(input => {
    input.addEventListener('keypress', function(e) {
        if (e.key === 'Enter') addProcess();
    });
});

// Functions
function addProcess() {
    const id = processIdInput.value.trim();
    const arrival = parseInt(arrivalTimeInput.value);
    const burst = parseInt(burstTimeInput.value);

    // Validation
    if (!id || isNaN(arrival) || isNaN(burst)) {
        showError("Please fill all fields with valid values.");
        return;
    }

    if (arrival < 0 || burst < 0) {
        showError("Arrival and Burst times must be non-negative.");
        return;
    }

    if (burst === 0) {
        showError("Burst time must be greater than 0.");
        return;
    }

    if (processes.find(p => p.id === id)) {
        showError("Process ID already exists. Please use a unique ID.");
        return;
    }

    clearError();

    // Assign a color
    const color = colors[colorIndex % colors.length];
    colorIndex++;

    const process = { id, arrival, burst, color };
    processes.push(process);

    updateProcessQueueTable();
    
    // Clear inputs and focus
    processIdInput.value = '';
    arrivalTimeInput.value = '';
    burstTimeInput.value = '';
    processIdInput.focus();
}

function removeProcess(id) {
    processes = processes.filter(p => p.id !== id);
    updateProcessQueueTable();
}

function updateProcessQueueTable() {
    processQueueBody.innerHTML = '';
    processes.forEach(p => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td><strong>${p.id}</strong></td>
            <td>${p.arrival}</td>
            <td>${p.burst}</td>
            <td><button class="remove-btn" onclick="removeProcess('${p.id}')">Remove</button></td>
        `;
        processQueueBody.appendChild(tr);
    });
}

function showError(msg) {
    errorMsg.textContent = msg;
}

function clearError() {
    errorMsg.textContent = '';
}

function resetAll() {
    processes = [];
    colorIndex = 0;
    updateProcessQueueTable();
    resultsSection.style.display = 'none';
    clearError();
    processIdInput.value = '';
    arrivalTimeInput.value = '';
    burstTimeInput.value = '';
}

function runSimulation() {
    if (processes.length === 0) {
        showError("Please add at least one process to simulate.");
        resultsSection.style.display = 'none';
        return;
    }

    clearError();
    const algo = algorithmSelect.value;
    let results = [];
    let schedule = [];

    // Deep copy processes to avoid mutating original input arrays
    let procs = JSON.parse(JSON.stringify(processes));
    
    if (algo === 'FCFS') {
        ({ results, schedule } = simulateFCFS(procs));
    } else if (algo === 'SJF') {
        ({ results, schedule } = simulateSJF(procs));
    }

    renderResults(results, schedule);
    resultsSection.style.display = 'block';
    
    // Smooth scroll to results
    setTimeout(() => {
        resultsSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 100);
}

function simulateFCFS(procs) {
    // Sort by arrival time. If arrival times are equal, maintain input order (stable sort).
    procs.sort((a, b) => a.arrival - b.arrival);

    let currentTime = 0;
    let schedule = [];
    let results = [];

    for (let i = 0; i < procs.length; i++) {
        let p = procs[i];
        
        // Handle CPU idle time
        if (currentTime < p.arrival) {
            schedule.push({
                id: 'IDLE',
                start: currentTime,
                end: p.arrival,
                duration: p.arrival - currentTime,
                color: null
            });
            currentTime = p.arrival;
        }

        let start = currentTime;
        let comp = start + p.burst;
        let turnaround = comp - p.arrival;
        let waiting = turnaround - p.burst;

        schedule.push({
            id: p.id,
            start: start,
            end: comp,
            duration: p.burst,
            color: p.color
        });

        results.push({
            ...p,
            start,
            completion: comp,
            turnaround,
            waiting
        });

        currentTime = comp;
    }

    return { results, schedule };
}

function simulateSJF(procs) {
    let currentTime = 0;
    let schedule = [];
    let results = [];
    let completedCount = 0;
    const n = procs.length;

    // Track original colors mapping
    const colorMap = {};
    processes.forEach(p => colorMap[p.id] = p.color);

    // Initialize completion status
    procs.forEach(p => p.completed = false);

    while (completedCount < n) {
        // Find arrived processes that are not completed
        let available = procs.filter(p => p.arrival <= currentTime && !p.completed);

        if (available.length > 0) {
            // Sort by burst time, then arrival time if burst is tie
            available.sort((a, b) => {
                if (a.burst === b.burst) {
                    return a.arrival - b.arrival;
                }
                return a.burst - b.burst;
            });

            let p = available[0];
            
            let start = currentTime;
            let comp = start + p.burst;
            let turnaround = comp - p.arrival;
            let waiting = turnaround - p.burst;

            schedule.push({
                id: p.id,
                start: start,
                end: comp,
                duration: p.burst,
                color: colorMap[p.id]
            });

            results.push({
                id: p.id,
                arrival: p.arrival,
                burst: p.burst,
                start: start,
                completion: comp,
                turnaround: turnaround,
                waiting: waiting
            });

            currentTime = comp;
            
            // Mark as completed
            procs.find(proc => proc.id === p.id).completed = true;
            completedCount++;
        } else {
            // No process available, CPU is idle
            let uncompleted = procs.filter(p => !p.completed);
            uncompleted.sort((a, b) => a.arrival - b.arrival);
            let nextArrival = uncompleted[0].arrival;

            schedule.push({
                id: 'IDLE',
                start: currentTime,
                end: nextArrival,
                duration: nextArrival - currentTime,
                color: null
            });
            currentTime = nextArrival;
        }
    }

    return { results, schedule };
}

function renderResults(results, schedule) {
    // Sort results by completion time or process ID for table display
    // Here we sort by start time to match the Gantt chart flow
    results.sort((a, b) => a.start - b.start);

    // Populate Results Table
    resultsBody.innerHTML = '';
    let totalWait = 0;
    let totalTurn = 0;

    results.forEach(r => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td><strong>${r.id}</strong></td>
            <td>${r.arrival}</td>
            <td>${r.burst}</td>
            <td>${r.start}</td>
            <td>${r.completion}</td>
            <td>${r.turnaround}</td>
            <td>${r.waiting}</td>
        `;
        resultsBody.appendChild(tr);

        totalWait += r.waiting;
        totalTurn += r.turnaround;
    });

    // Calculate averages
    avgWaitTimeEl.textContent = (totalWait / results.length).toFixed(2);
    avgTurnTimeEl.textContent = (totalTurn / results.length).toFixed(2);

    // Render Gantt Chart
    ganttChart.innerHTML = '';
    
    schedule.forEach((block, index) => {
        const div = document.createElement('div');
        div.className = 'gantt-block' + (block.id === 'IDLE' ? ' idle' : '');
        
        // Flexbox proportional width setup
        div.style.flex = `${block.duration} 1 0%`;
        
        if (block.color && block.id !== 'IDLE') {
            div.style.backgroundColor = block.color;
        }

        div.textContent = block.id;

        // Render Start Time (Only for first block)
        if (index === 0) {
            const timeSpanStart = document.createElement('span');
            timeSpanStart.className = 'gantt-time-left';
            timeSpanStart.textContent = block.start;
            div.appendChild(timeSpanStart);
        }

        // Render End Time for all
        const timeSpanEnd = document.createElement('span');
        timeSpanEnd.className = 'gantt-time-right';
        timeSpanEnd.textContent = block.end;
        div.appendChild(timeSpanEnd);

        ganttChart.appendChild(div);
    });
}

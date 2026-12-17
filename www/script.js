const STORAGE_KEY = "taskflow_tasks_v2";
const THEME_KEY = "taskflow_theme_v1";

let tasks = JSON.parse(localStorage.getItem(STORAGE_KEY)) || [
    {
        id: 1,
        title: "Finish assignment draft",
        category: "study",
        notes: "Double-check formatting and submit before midnight.",
        due: "",
        priority: true,
        completed: false
    },
    {
        id: 2,
        title: "30-minute evening jog",
        category: "fitness",
        notes: "Around the park before dinner.",
        due: "",
        priority: false,
        completed: false
    },
    {
        id: 3,
        title: "Buy groceries",
        category: "personal",
        notes: "Milk, eggs, bread, coffee.",
        due: "",
        priority: false,
        completed: true
    }
];

let lastBackup = null;
let currentFilter = "all";
let searchQuery = "";
let activeTaskId = null;
let toastTimer = null;

// Elements
const listScreen = document.getElementById("listScreen");
const detailScreen = document.getElementById("detailScreen");
const greetingLabel = document.getElementById("greetingLabel");
const dateLabel = document.getElementById("dateLabel");
const themeBtn = document.getElementById("themeBtn");
const taskCounter = document.getElementById("taskCounter");
const progressFill = document.getElementById("progressFill");
const streakPill = document.getElementById("streakPill");
const searchInput = document.getElementById("searchInput");
const addTaskForm = document.getElementById("addTaskForm");
const taskInput = document.getElementById("taskInput");
const categorySelect = document.getElementById("categorySelect");
const quickPriority = document.getElementById("quickPriority");
const validationMsg = document.getElementById("validationMsg");
const tabs = document.querySelectorAll(".tab");
const taskList = document.getElementById("taskList");
const clearDoneBtn = document.getElementById("clearDoneBtn");
const clearAllBtn = document.getElementById("clearAllBtn");

const backBtn = document.getElementById("backBtn");
const detailDeleteBtn = document.getElementById("detailDeleteBtn");
const detailTitle = document.getElementById("detailTitle");
const detailCategory = document.getElementById("detailCategory");
const detailDue = document.getElementById("detailDue");
const detailNotes = document.getElementById("detailNotes");
const detailPriority = document.getElementById("detailPriority");
const detailCompleted = document.getElementById("detailCompleted");
const saveDetailBtn = document.getElementById("saveDetailBtn");

const confirmModal = document.getElementById("confirmModal");
const cancelClearBtn = document.getElementById("cancelClearBtn");
const confirmClearBtn = document.getElementById("confirmClearBtn");

const toast = document.getElementById("toast");
const toastText = document.getElementById("toastText");
const undoBtn = document.getElementById("undoBtn");

const confettiCanvas = document.getElementById("confettiCanvas");
const ctx = confettiCanvas.getContext("2d");

// Greeting & Date
const hour = new Date().getHours();
greetingLabel.textContent = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
dateLabel.textContent = new Date().toLocaleDateString(undefined, {
    weekday: "long",
    month: "short",
    day: "numeric"
});

// Theme setup
if (localStorage.getItem(THEME_KEY) === "dark") {
    document.body.classList.add("dark");
    themeBtn.textContent = "☀️";
}

themeBtn.addEventListener("click", () => {
    const isDark = document.body.classList.toggle("dark");
    themeBtn.textContent = isDark ? "☀️" : "🌙";
    localStorage.setItem(THEME_KEY, isDark ? "dark" : "light");
});

function saveTasks() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
}

function showToast(msg, allowUndo = false) {
    toastText.textContent = msg;
    undoBtn.classList.toggle("hidden", !allowUndo);
    toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
        toast.classList.remove("show");
        lastBackup = null;
    }, 3500);
}

undoBtn.addEventListener("click", () => {
    if (!lastBackup) return;
    tasks = lastBackup;
    lastBackup = null;
    saveTasks();
    renderTasks();
    toast.classList.remove("show");
});

function escapeHtml(str) {
    return str.replace(/[&<>"']/g, m => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[m]));
}

// Mini confetti burst
function launchConfetti() {
    confettiCanvas.width = confettiCanvas.offsetWidth;
    confettiCanvas.height = confettiCanvas.offsetHeight;
    const colors = ["#145d59", "#e88234", "#2d6a87", "#ffcf6e", "#56c2a8"];
    const pieces = Array.from({ length: 42 }, () => ({
        x: confettiCanvas.width / 2,
        y: confettiCanvas.height * 0.25,
        vx: (Math.random() - 0.5) * 9,
        vy: Math.random() * -7 - 2,
        size: Math.random() * 6 + 4,
        color: colors[Math.floor(Math.random() * colors.length)],
        life: 65
    }));

    function frame() {
        ctx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
        let alive = false;
        pieces.forEach(p => {
            if (p.life <= 0) return;
            alive = true;
            p.x += p.vx;
            p.y += p.vy;
            p.vy += 0.25;
            p.life--;
            ctx.fillStyle = p.color;
            ctx.globalAlpha = Math.max(0, p.life / 65);
            ctx.fillRect(p.x, p.y, p.size, p.size);
        });
        ctx.globalAlpha = 1;
        if (alive) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
}

// Render tasks
function renderTasks() {
    const total = tasks.length;
    const done = tasks.filter(t => t.completed).length;

    taskCounter.textContent = `${done}/${total}`;
    progressFill.style.width = total ? `${(done / total) * 100}%` : "0%";
    streakPill.textContent = `🔥 ${done} Done`;

    clearDoneBtn.disabled = done === 0;
    clearAllBtn.disabled = total === 0;

    const visible = tasks.filter(t => {
        const matchesFilter =
            currentFilter === "active" ? !t.completed :
                currentFilter === "done" ? t.completed : true;
        const matchesSearch = t.title.toLowerCase().includes(searchQuery) ||
            t.category.toLowerCase().includes(searchQuery);
        return matchesFilter && matchesSearch;
    });

    taskList.innerHTML = "";

    if (!visible.length) {
        taskList.innerHTML = `<div class="empty-state">${total === 0 ? "All clear! Add a task above." : "No matching tasks."}</div>`;
        return;
    }

    visible.forEach(task => {
        const wrap = document.createElement("div");
        wrap.className = "swipe-wrap";

        const delBtn = document.createElement("button");
        delBtn.className = "swipe-delete";
        delBtn.textContent = "Delete";
        delBtn.addEventListener("click", () => {
            lastBackup = [...tasks];
            tasks = tasks.filter(t => t.id !== task.id);
            saveTasks();
            renderTasks();
            showToast("Task deleted", true);
        });

        const card = document.createElement("div");
        card.className = `task-card ${task.completed ? "completed" : ""}`;

        const check = document.createElement("input");
        check.type = "checkbox";
        check.className = "task-check";
        check.checked = task.completed;
        check.addEventListener("change", () => {
            task.completed = check.checked;
            saveTasks();
            renderTasks();
            if (task.completed) {
                launchConfetti();
                const allDone = tasks.length > 0 && tasks.every(t => t.completed);
                showToast(allDone ? "All tasks completed! 🎉" : "Nice work! Task done.");
            } else {
                showToast("Moved back to active");
            }
        });

        const body = document.createElement("div");
        body.className = "task-body";
        const cat = task.category || "personal";
        body.innerHTML = `
      <div class="task-title">${escapeHtml(task.title)}</div>
      <div class="task-meta-row">
        <span class="cat-tag cat-${escapeHtml(cat)}">${escapeHtml(cat)}</span>
        ${task.due ? `<span class="due-text">Due ${escapeHtml(task.due)}</span>` : ""}
      </div>
    `;
        body.addEventListener("click", () => openDetails(task.id));

        card.append(check, body);

        if (task.priority) {
            const badge = document.createElement("span");
            badge.className = "priority-dot";
            badge.textContent = "High";
            card.append(badge);
        }

        attachSwipe(card);
        wrap.append(delBtn, card);
        taskList.append(wrap);
    });
}

// Swipe left to reveal Delete
function attachSwipe(card) {
    let startX = 0;
    let currentX = 0;
    let dragging = false;
    let opened = false;

    card.addEventListener("pointerdown", e => {
        if (e.target.type === "checkbox") return;
        startX = e.clientX;
        dragging = true;
        card.classList.add("dragging");
    });

    window.addEventListener("pointermove", e => {
        if (!dragging) return;
        const base = opened ? -84 : 0;
        currentX = Math.max(-92, Math.min(0, base + (e.clientX - startX)));
        card.style.transform = `translateX(${currentX}px)`;
    });

    window.addEventListener("pointerup", () => {
        if (!dragging) return;
        dragging = false;
        card.classList.remove("dragging");
        if (currentX < -42) {
            card.style.transform = "translateX(-84px)";
            opened = true;
        } else {
            card.style.transform = "translateX(0px)";
            opened = false;
        }
    });
}

// Live search
searchInput.addEventListener("input", () => {
    searchQuery = searchInput.value.trim().toLowerCase();
    renderTasks();
});

// Live validation
taskInput.addEventListener("input", () => {
    const val = taskInput.value.trim();
    if (val.length > 0 && val.length < 3) {
        taskInput.classList.add("invalid");
        validationMsg.textContent = "Enter at least 3 characters.";
    } else {
        taskInput.classList.remove("invalid");
        validationMsg.textContent = "";
    }
});

// Add task
addTaskForm.addEventListener("submit", e => {
    e.preventDefault();
    const title = taskInput.value.trim();
    if (title.length < 3) {
        taskInput.classList.add("invalid");
        validationMsg.textContent = "Enter at least 3 characters.";
        return;
    }

    tasks.unshift({
        id: Date.now(),
        title,
        category: categorySelect.value,
        notes: "",
        due: "",
        priority: quickPriority.checked,
        completed: false
    });

    taskInput.value = "";
    quickPriority.checked = false;
    taskInput.classList.remove("invalid");
    validationMsg.textContent = "";
    saveTasks();
    renderTasks();
    showToast("Task added");
});

// Filter tabs
tabs.forEach(tab => {
    tab.addEventListener("click", () => {
        tabs.forEach(t => t.classList.remove("active"));
        tab.classList.add("active");
        currentFilter = tab.dataset.filter;
        renderTasks();
    });
});

// Clear Done
clearDoneBtn.addEventListener("click", () => {
    const doneCount = tasks.filter(t => t.completed).length;
    if (!doneCount) return;
    lastBackup = [...tasks];
    tasks = tasks.filter(t => !t.completed);
    saveTasks();
    renderTasks();
    showToast(`Cleared ${doneCount} completed task${doneCount > 1 ? "s" : ""}`, true);
});

// Clear All with confirmation modal
clearAllBtn.addEventListener("click", () => {
    if (!tasks.length) return;
    confirmModal.classList.add("open");
});

cancelClearBtn.addEventListener("click", () => {
    confirmModal.classList.remove("open");
});

confirmClearBtn.addEventListener("click", () => {
    lastBackup = [...tasks];
    tasks = [];
    saveTasks();
    renderTasks();
    confirmModal.classList.remove("open");
    showToast("All tasks cleared", true);
});

// Navigation & details
function openDetails(id) {
    const task = tasks.find(t => t.id === id);
    if (!task) return;
    activeTaskId = id;
    detailTitle.value = task.title;
    detailCategory.value = task.category || "personal";
    detailDue.value = task.due;
    detailNotes.value = task.notes;
    detailPriority.checked = task.priority;
    detailCompleted.checked = task.completed;

    listScreen.classList.add("hidden-left");
    detailScreen.classList.add("active");
}

function closeDetails() {
    detailScreen.classList.remove("active");
    listScreen.classList.remove("hidden-left");
    activeTaskId = null;
}

backBtn.addEventListener("click", closeDetails);

detailDeleteBtn.addEventListener("click", () => {
    lastBackup = [...tasks];
    tasks = tasks.filter(t => t.id !== activeTaskId);
    saveTasks();
    renderTasks();
    closeDetails();
    showToast("Task deleted", true);
});

saveDetailBtn.addEventListener("click", () => {
    const task = tasks.find(t => t.id === activeTaskId);
    if (!task) return;

    const title = detailTitle.value.trim();
    if (title.length < 3) {
        showToast("Title must be at least 3 characters");
        return;
    }

    task.title = title;
    task.category = detailCategory.value;
    task.due = detailDue.value;
    task.notes = detailNotes.value.trim();
    task.priority = detailPriority.checked;
    task.completed = detailCompleted.checked;

    saveTasks();
    renderTasks();
    closeDetails();
    showToast("Changes saved");
});

renderTasks();
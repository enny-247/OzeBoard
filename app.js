// =========================================================================
// OZE BOARD - CENTRAL APP SCRIPT (Auth & Dashboard Control)
// ==========================================================================

// 1. Declare key and retrieve savedUser at the top level of app.js
const AUTH_KEY = "oze_board_user";
let savedUser = null;

try {
  savedUser = JSON.parse(localStorage.getItem(AUTH_KEY));
} catch (e) {
  console.error("Error parsing user from localStorage:", e);
}

// State Storage Keys
const TASKS_STORAGE_KEY = "oze_board_tasks_data";

// Initial Seed Data (Loaded on first visit so the board isn't empty)
const initialSeedTasks = [
  {
    id: "task-101",
    title: "Setup Oze Board Layout",
    description: "Build responsive CSS Grid for desktop, tablet, and mobile views.",
    status: "completed", // "todo" | "in-progress" | "completed"
    priority: "High",    // "Low" | "Medium" | "High"
    label: "Frontend",
    dueDate: "2026-08-04",
    createdAt: new Date().toISOString()
  },
  {
    id: "task-102",
    title: "Implement Drag and Drop",
    description: "Attach HTML5 Drag & Drop event listeners to cards and columns.",
    status: "in-progress",
    priority: "High",
    label: "JavaScript",
    dueDate: "2026-08-10",
    createdAt: new Date().toISOString()
  },
  {
    id: "task-103",
    title: "Add Task Search & Filters",
    description: "Filter tasks by priority, label, and title matching.",
    status: "todo",
    priority: "Medium",
    label: "Feature",
    dueDate: "2026-08-15",
    createdAt: new Date().toISOString()
  }
];

// ==========================================================================
// STATE ENGINE & LOCAL STORAGE HELPERS
// ==========================================================================

// Global in-memory state array
let boardTasks = [];

/**
 * Loads tasks from localStorage or initializes seed data
 */
function loadTasksState() {
  const storedData = localStorage.getItem(TASKS_STORAGE_KEY);
  if (storedData) {
    try {
      boardTasks = JSON.parse(storedData);
    } catch (e) {
      console.error("Failed to parse tasks from localStorage", e);
      boardTasks = initialSeedTasks;
    }
  } else {
    // First-time user setup: save initial seed tasks
    boardTasks = initialSeedTasks;
    saveTasksState();
  }
  return boardTasks;
}

/**
 * Saves current in-memory boardTasks array to localStorage
 */
function saveTasksState() {
  localStorage.setItem(TASKS_STORAGE_KEY, JSON.stringify(boardTasks));
}

/**
 * Create a new task item
 */
function addNewTask(taskData) {
  const newTask = {
    id: `task-${Date.now()}`,
    title: taskData.title,
    description: taskData.description || "",
    status: taskData.status || "todo",
    priority: taskData.priority || "Medium",
    label: taskData.label || "General",
    dueDate: taskData.dueDate || "",
    attachment: taskData.attachment || null,
    createdAt: new Date().toISOString()
  };
  boardTasks.push(newTask);
  saveTasksState();
  return newTask;
}

/**
 * Update an existing task by ID
 */
function updateTaskById(taskId, updatedFields) {
  const taskIndex = boardTasks.findIndex((t) => t.id === taskId);
  if (taskIndex !== -1) {
    boardTasks[taskIndex] = { ...boardTasks[taskIndex], ...updatedFields };
    saveTasksState();
    return boardTasks[taskIndex];
  }
  return null;
}

/**
 * Delete a task by ID
 */
function deleteTaskById(taskId) {
  boardTasks = boardTasks.filter((t) => t.id !== taskId);
  saveTasksState();
}

/**
 * Calculate dashboard completion metrics
 */
function getBoardStatistics() {
  const total = boardTasks.length;
  const completed = boardTasks.filter((t) => t.status === "completed").length;
  const inProgress = boardTasks.filter((t) => t.status === "in-progress").length;
  const todo = boardTasks.filter((t) => t.status === "todo").length;
  const percentage = total > 0 ? Math.round((completed / total) * 100) : 0;

  return { total, completed, inProgress, todo, percentage };
}

// ==========================================================================
// RENDER & UI UPDATER FUNCTIONS
// ==========================================================================

/**
 * Calculates due date status: "overdue", "due-soon", or "on-track"
 */
function getDueDateStatus(dueDateStr, status) {
  if (!dueDateStr || status === "completed") return { text: "Completed", class: "status-completed" };

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const dueDate = new Date(dueDateStr);
  dueDate.setHours(0, 0, 0, 0);

  const diffTime = dueDate - today;
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

  if (diffDays < 0) {
    return { text: "⚠️ Overdue", class: "status-overdue" };
  } else if (diffDays <= 2) {
    return { text: "⏰ Due Soon", class: "status-due-soon" };
  } else {
    return { text: "📅 On Track", class: "status-on-track" };
  }
}

/**
 * Creates the HTML string for a single task card with due date status badges
 */
function createTaskCardHTML(task) {
  const priorityClass = `badge-priority-${task.priority.toLowerCase()}`;
  const dateStatus = getDueDateStatus(task.dueDate, task.status);
  const formattedDate = task.dueDate
    ? new Date(task.dueDate).toLocaleDateString("en-US", { month: "short", day: "numeric" })
    : "No date";

  let attachmentHTML = "";
  if (task.attachment) {
    if (task.attachment.type.startsWith("image/")) {
      attachmentHTML = `
        <div class="card-attachment">
          <img src="${task.attachment.data}" alt="${task.attachment.name}" />
        </div>`;
    } else {
      attachmentHTML = `
        <div class="card-attachment">
          <a class="attachment-link" href="${task.attachment.data}" download="${task.attachment.name}">
            📎 ${task.attachment.name}
          </a>
        </div>`;
    }
  }

  return `
    <div class="task-card" data-id="${task.id}" draggable="true">
      <div class="card-tags">
        <span class="badge ${priorityClass}">${task.priority}</span>
        <span class="badge badge-label">${task.label || "General"}</span>
        <span class="badge ${dateStatus.class}">${dateStatus.text}</span>
      </div>
      <h3 class="card-title">${task.title}</h3>
      ${task.description ? `<p class="card-desc">${task.description}</p>` : ""}
      ${attachmentHTML}
      <div class="card-footer">
        <span class="due-date">📅 ${formattedDate}</span>
        <div class="card-actions">
          <button class="btn-icon btn-edit" data-id="${task.id}" title="Edit Task">✏️</button>
          <button class="btn-icon btn-delete" data-id="${task.id}" title="Delete Task">🗑️</button>
        </div>
      </div>
    </div>
  `;
}

/**
 * Checks for overdue or upcoming tasks and triggers a toast notification
 */
function checkDeadlineAlerts() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const overdueTasks = boardTasks.filter((t) => {
    if (t.status === "completed" || !t.dueDate) return false;
    const due = new Date(t.dueDate);
    due.setHours(0, 0, 0, 0);
    return due < today;
  });

  const dueSoonTasks = boardTasks.filter((t) => {
    if (t.status === "completed" || !t.dueDate) return false;
    const due = new Date(t.dueDate);
    due.setHours(0, 0, 0, 0);
    const diffDays = Math.ceil((due - today) / (1000 * 60 * 60 * 24));
    return diffDays >= 0 && diffDays <= 1;
  });

  if (overdueTasks.length > 0 || dueSoonTasks.length > 0) {
    showToastNotification(
      `⚠️ Attention: You have ${overdueTasks.length} overdue task(s) and ${dueSoonTasks.length} task(s) due within 24 hours!`
    );
  }
}

/**
 * Utility to display a temporary notification banner
 */
function showToastNotification(message) {
  let toastContainer = document.getElementById("toast-container");
  if (!toastContainer) {
    toastContainer = document.createElement("div");
    toastContainer.id = "toast-container";
    toastContainer.className = "toast-container";
    document.body.appendChild(toastContainer);
  }

  const toast = document.createElement("div");
  toast.className = "toast-message";
  toast.textContent = message;

  toastContainer.appendChild(toast);

  setTimeout(() => {
    toast.remove();
  }, 6000);
}

/**
 * Renders simple Calendar/Agenda View inside a designated view container
 */
function renderCalendarView() {
  const calendarContainer = document.getElementById("calendar-view-container");
  if (!calendarContainer) return;

  // Group tasks by dueDate
  const tasksByDate = {};
  boardTasks.forEach((task) => {
    const dateKey = task.dueDate || "No Due Date";
    if (!tasksByDate[dateKey]) tasksByDate[dateKey] = [];
    tasksByDate[dateKey].push(task);
  });

  let html = `<div class="calendar-grid">`;
  const sortedDates = Object.keys(tasksByDate).sort();

  sortedDates.forEach((date) => {
    html += `
      <div class="calendar-day-card">
        <div class="calendar-date-header">🗓️ ${date}</div>
        <ul class="calendar-task-list">
          ${tasksByDate[date]
            .map(
              (t) => `
            <li class="calendar-task-item status-${t.status}">
              <strong>[${t.priority}]</strong> ${t.title}
            </li>
          `
            )
            .join("")}
        </ul>
      </div>
    `;
  });

  html += `</div>`;
  calendarContainer.innerHTML = html;
}

// ==========================================================================
// FORM & MODAL CRUD HELPERS
// ==========================================================================

/**
 * Resets the modal form inputs back to default state
 */
function resetTaskForm() {
  document.getElementById("task-id-input").value = "";
  document.getElementById("task-title-input").value = "";
  document.getElementById("task-desc-input").value = "";
  document.getElementById("task-priority-input").value = "Medium";
  document.getElementById("task-status-input").value = "todo";
  document.getElementById("task-label-input").value = "";
  document.getElementById("task-date-input").value = "";
  
  const fileInput = document.getElementById("task-file");
  if (fileInput) fileInput.value = "";
  
  const previewContainer = document.getElementById("file-preview-container");
  if (previewContainer) {
    previewContainer.innerHTML = "";
    previewContainer.classList.add("hidden");
  }

  document.getElementById("modal-title").textContent = "Create New Task";
  document.getElementById("save-task-btn").textContent = "Save Task";
}

/**
 * Fills the modal form with an existing task's data for editing
 */
function openEditTaskModal(taskId) {
  const task = boardTasks.find((t) => t.id === taskId);
  if (!task) return;

  document.getElementById("task-id-input").value = task.id;
  document.getElementById("task-title-input").value = task.title;
  document.getElementById("task-desc-input").value = task.description || "";
  document.getElementById("task-priority-input").value = task.priority;
  document.getElementById("task-status-input").value = task.status;
  document.getElementById("task-label-input").value = task.label || "";
  document.getElementById("task-date-input").value = task.dueDate || "";

  const previewContainer = document.getElementById("file-preview-container");
  if (previewContainer) {
    if (task.attachment) {
      if (task.attachment.type.startsWith("image/")) {
        previewContainer.innerHTML = `<img src="${task.attachment.data}" alt="${task.attachment.name}" /> <span>${task.attachment.name}</span>`;
      } else {
        previewContainer.innerHTML = `<span>📎 ${task.attachment.name}</span>`;
      }
      previewContainer.classList.remove("hidden");
    } else {
      previewContainer.innerHTML = "";
      previewContainer.classList.add("hidden");
    }
  }

  document.getElementById("modal-title").textContent = "Edit Task";
  document.getElementById("save-task-btn").textContent = "Update Task";

  document.getElementById("task-modal").classList.remove("hidden");
}

// ==========================================================================
// DRAG AND DROP ENGINE (FIXED TARGET SELECTORS)
// ==========================================================================

let draggedTaskId = null;

function getStatusFromColumnId(columnId) {
  if (columnId === "list-todo") return "todo";
  if (columnId === "list-in-progress") return "in-progress";
  if (columnId === "list-completed") return "completed";
  return "todo";
}

/**
 * Attaches HTML5 Drag & Drop and Touch Drag-and-Drop event listeners directly to rendered cards and columns
 */
function attachDragAndDropListeners() {
  const cards = document.querySelectorAll(".task-card");
  const columns = document.querySelectorAll(".task-list");

  // 1. Attach to each Task Card
  cards.forEach((card) => {
    // Standard HTML5 Desktop Drag Events
    card.addEventListener("dragstart", (e) => {
      draggedTaskId = card.getAttribute("data-id");
      card.classList.add("dragging");
      e.dataTransfer.setData("text/plain", draggedTaskId);
      e.dataTransfer.effectAllowed = "move";
    });

    card.addEventListener("dragend", () => {
      card.classList.remove("dragging");
      draggedTaskId = null;
      columns.forEach((col) => col.classList.remove("drag-over"));
    });

    // Mobile Touch Drag and Drop Implementation
    let cloneCard = null;

    card.addEventListener("touchstart", (e) => {
      // Prevent drag initiation on action buttons
      if (e.target.closest(".btn-icon") || e.target.closest("a")) return;

      const touch = e.touches[0];
      draggedTaskId = card.getAttribute("data-id");

      cloneCard = card.cloneNode(true);
      cloneCard.classList.add("touch-dragging");
      cloneCard.style.width = `${card.offsetWidth}px`;
      cloneCard.style.left = `${touch.clientX - card.offsetWidth / 2}px`;
      cloneCard.style.top = `${touch.clientY - card.offsetHeight / 2}px`;

      document.body.appendChild(cloneCard);
      card.style.opacity = "0.4";
    }, { passive: false });

    card.addEventListener("touchmove", (e) => {
      if (!cloneCard) return;
      e.preventDefault(); // Stop screen scroll while dragging a card

      const touch = e.touches[0];
      cloneCard.style.left = `${touch.clientX - cloneCard.offsetWidth / 2}px`;
      cloneCard.style.top = `${touch.clientY - cloneCard.offsetHeight / 2}px`;

      const targetEl = document.elementFromPoint(touch.clientX, touch.clientY);
      const targetColumn = targetEl ? targetEl.closest(".task-list") : null;

      columns.forEach((col) => {
        if (col === targetColumn) {
          col.classList.add("drag-over");
        } else {
          col.classList.remove("drag-over");
        }
      });
    }, { passive: false });

    card.addEventListener("touchend", (e) => {
      card.style.opacity = "1";
      if (!cloneCard) return;

      const touch = e.changedTouches[0];
      const targetEl = document.elementFromPoint(touch.clientX, touch.clientY);
      const targetColumn = targetEl ? targetEl.closest(".task-list") : null;

      if (targetColumn && draggedTaskId) {
        const newStatus = getStatusFromColumnId(targetColumn.id);
        updateTaskById(draggedTaskId, { status: newStatus });
        renderBoard();
      }

      cloneCard.remove();
      cloneCard = null;
      draggedTaskId = null;
      columns.forEach((col) => col.classList.remove("drag-over"));
    });
  });

  // 2. Attach to each Task List Column Drop Zone
  columns.forEach((column) => {
    column.addEventListener("dragover", (e) => {
      e.preventDefault(); // MANDATORY to allow dropping
      e.dataTransfer.dropEffect = "move";
      column.classList.add("drag-over");
    });

    column.addEventListener("dragleave", (e) => {
      if (!column.contains(e.relatedTarget)) {
        column.classList.remove("drag-over");
      }
    });

    column.addEventListener("drop", (e) => {
      e.preventDefault();
      column.classList.remove("drag-over");

      const id = e.dataTransfer.getData("text/plain") || draggedTaskId;
      if (!id) return;

      const newStatus = getStatusFromColumnId(column.id);

      // Update state, persist in localStorage, and re-render
      updateTaskById(id, { status: newStatus });
      renderBoard();
    });
  });
}

/**
 * Renders filtered tasks into their respective column containers and updates stats
 */
function renderBoard() {
  const listTodo = document.getElementById("list-todo");
  const listInProgress = document.getElementById("list-in-progress");
  const listCompleted = document.getElementById("list-completed");

  if (!listTodo || !listInProgress || !listCompleted) return;

  // Retrieve current filter values from DOM
  const searchInput = document.getElementById("search-input");
  const priorityFilter = document.getElementById("priority-filter");

  const searchQuery = searchInput ? searchInput.value.trim().toLowerCase() : "";
  const selectedPriority = priorityFilter ? priorityFilter.value : "all";

  // Clear current UI contents
  listTodo.innerHTML = "";
  listInProgress.innerHTML = "";
  listCompleted.innerHTML = "";

  // Filter tasks based on search title/label and selected priority
  const filteredTasks = boardTasks.filter((task) => {
    const matchesSearch =
      task.title.toLowerCase().includes(searchQuery) ||
      (task.label && task.label.toLowerCase().includes(searchQuery)) ||
      (task.description && task.description.toLowerCase().includes(searchQuery));

    const matchesPriority =
      selectedPriority === "all" ||
      task.priority.toLowerCase() === selectedPriority.toLowerCase();

    return matchesSearch && matchesPriority;
  });

  // Append filtered cards to columns
  filteredTasks.forEach((task) => {
    const cardHTML = createTaskCardHTML(task);
    if (task.status === "todo") {
      listTodo.insertAdjacentHTML("beforeend", cardHTML);
    } else if (task.status === "in-progress") {
      listInProgress.insertAdjacentHTML("beforeend", cardHTML);
    } else if (task.status === "completed") {
      listCompleted.insertAdjacentHTML("beforeend", cardHTML);
    }
  });

  // Update Column Counts based on all tasks in memory
  const stats = getBoardStatistics();
  if (document.getElementById("count-todo")) document.getElementById("count-todo").textContent = stats.todo;
  if (document.getElementById("count-in-progress")) document.getElementById("count-in-progress").textContent = stats.inProgress;
  if (document.getElementById("count-completed")) document.getElementById("count-completed").textContent = stats.completed;

  // Update Top Stats Badge
  const statsBadge = document.getElementById("completion-stats");
  if (statsBadge) {
    statsBadge.textContent = `${stats.completed} / ${stats.total} Completed (${stats.percentage}%)`;
  }

  // Attach Drag & Drop listeners to currently visible cards
  attachDragAndDropListeners();

  // updating notification
  updateNotificationCenter();
}

document.addEventListener("DOMContentLoaded", () => {
  // Initialize state engine, render board tasks, and enable drag-and-drop
  loadTasksState();
  renderBoard();

  // Always read latest user registration & active session directly from localStorage
  try {
    savedUser = JSON.parse(localStorage.getItem(AUTH_KEY));
  } catch (e) {
    console.error("Error reading savedUser inside DOMContentLoaded:", e);
  }

  // Detect DOM elements
  const signupForm = document.getElementById("signup-form");
  const loginForm = document.getElementById("login-form");

  // ------------------------------------------------------------------------
  // 1. SIGN UP FORM LOGIC
  // ------------------------------------------------------------------------
  if (signupForm) {
    signupForm.addEventListener("submit", (e) => {
      e.preventDefault();

      const name = document.getElementById("signup-fullname").value.trim();
      const email = document.getElementById("signup-email").value.trim();
      const password = document.getElementById("input3").value.trim();

      if (!name || !email || !password) {
        alert("Please fill in all details (Name, Email, and Password) to sign up.");
        return;
      }

      // Save user credentials to LocalStorage
      const userData = { name, email, password };
      localStorage.setItem(AUTH_KEY, JSON.stringify(userData));

      alert("Sign up successful! Please sign in to enter your workspace.");

      // Smooth scroll focus to Sign In section
      if (loginForm) {
        loginForm.scrollIntoView({ behavior: "smooth" });
        document.getElementById("signin-fullname").focus();
      }
    });
  }

  // ------------------------------------------------------------------------
  // 2. SIGN IN (WELCOME) FORM LOGIC
  // ------------------------------------------------------------------------
  if (loginForm) {
    loginForm.addEventListener("submit", (e) => {
      e.preventDefault();

      const nameInput = document.getElementById("signin-fullname").value.trim();
      const emailInput = document.getElementById("input4").value.trim();

      if (!nameInput || !emailInput) {
        alert("Please provide both your name and email to log in.");
        return;
      }

      // Read fresh user state directly from localStorage at the moment of log in
      const currentSavedUser = JSON.parse(localStorage.getItem(AUTH_KEY));

      // Verify registration state from LocalStorage
      if (!currentSavedUser) {
        alert("Account not found. Please sign up first before signing in.");
        if (signupForm) {
          signupForm.scrollIntoView({ behavior: "smooth" });
          document.getElementById("signup-fullname").focus();
        }
        return;
      }

      // Validate submitted credentials against registered data
      if (
        currentSavedUser.name.toLowerCase() === nameInput.toLowerCase() &&
        currentSavedUser.email.toLowerCase() === emailInput.toLowerCase()
      ) {
        // Save current active session
        currentSavedUser.loggedInAt = new Date().toISOString();
        localStorage.setItem(AUTH_KEY, JSON.stringify(currentSavedUser));

        // Direct user to main dashboard page
        window.location.href = "index.html";
      } else {
        alert("Incorrect Name or Email. Please check your credentials or Sign Up.");
      }
    });

    // Handle form toggle navigation links
    const gotoSignup = document.getElementById("goto-signup-link");
    const gotoLogin = document.getElementById("goto-login-link");

    if (gotoSignup && signupForm) {
      gotoSignup.addEventListener("click", (e) => {
        e.preventDefault();
        signupForm.scrollIntoView({ behavior: "smooth" });
      });
    }

    if (gotoLogin && loginForm) {
      gotoLogin.addEventListener("click", (e) => {
        e.preventDefault();
        loginForm.scrollIntoView({ behavior: "smooth" });
      });
    }

    return; // Stop execution if running on login page
  }

  // ------------------------------------------------------------------------
  // 3. DASHBOARD PAGE LOGIC (index.html)
  // ------------------------------------------------------------------------
  const userDisplayName = document.getElementById("user-display-name");

  // Check if we are on index.html (dashboard page)
  if (userDisplayName) {
    // Auth Guard: Redirect if no user or no loggedInAt timestamp
    if (!savedUser || !savedUser.name || !savedUser.loggedInAt) {
      window.location.href = "login.html";
      return;
    }

    // Set user's name on dashboard
    userDisplayName.textContent = savedUser.name;

    // Clear All Tasks Handler
    const clearAllBtn = document.getElementById("clear-all-btn");
    if (clearAllBtn) {
      clearAllBtn.addEventListener("click", () => {
        if (confirm("⚠️ Are you sure you want to delete ALL tasks? This action cannot be undone.")) {
          boardTasks = [];
          saveTasksState();
          renderBoard();
          updateNotificationCenter();
          showToastNotification("🗑️ All tasks have been cleared.");
        }
      });
    }

    // View Toggle Handler (Kanban vs Calendar)
    const viewToggleBtn = document.getElementById("view-toggle-btn");
    const kanbanContainer = document.getElementById("kanban-view-container");
    const calendarContainer = document.getElementById("calendar-view-container");
    let currentView = "kanban";

    if (viewToggleBtn && kanbanContainer && calendarContainer) {
      viewToggleBtn.addEventListener("click", () => {
        if (currentView === "kanban") {
          currentView = "calendar";
          kanbanContainer.classList.add("hidden");
          calendarContainer.classList.remove("hidden");
          viewToggleBtn.textContent = "📋 OZEBoard View";
          renderCalendarView();
        } else {
          currentView = "kanban";
          calendarContainer.classList.add("hidden");
          kanbanContainer.classList.remove("hidden");
          viewToggleBtn.textContent = "📅 Calendar View";
          renderBoard();
        }
      });
    }

    // Logout Handler
    const logoutBtn = document.getElementById("logout-btn");
    if (logoutBtn) {
      logoutBtn.addEventListener("click", () => {
        localStorage.removeItem(AUTH_KEY);
        window.location.href = "login.html";
      });
    }

    // Modal & Task Handlers
    const openModalBtn = document.getElementById("open-add-task-btn");
    const closeModalBtn = document.getElementById("close-modal-btn");
    const cancelModalBtn = document.getElementById("cancel-modal-btn");
    const taskModal = document.getElementById("task-modal");
    const taskForm = document.getElementById("task-form");
    const themeToggleBtn = document.getElementById("theme-toggle-btn");
    const boardContainer = document.querySelector(".board-container");
    const fileInput = document.getElementById("task-file");
    const filePreview = document.getElementById("file-preview-container");

    if (fileInput && filePreview) {
      fileInput.addEventListener("change", async () => {
        if (fileInput.files.length > 0) {
          const file = fileInput.files[0];
          const base64Data = await fileToBase64(file);
          if (file.type.startsWith("image/")) {
            filePreview.innerHTML = `<img src="${base64Data}" alt="${file.name}" /> <span>${file.name}</span>`;
          } else {
            filePreview.innerHTML = `<span>📎 ${file.name}</span>`;
          }
          filePreview.classList.remove("hidden");
        }
      });
    }

    const openModal = () => {
      resetTaskForm();
      taskModal.classList.remove("hidden");
    };

    const closeModal = () => {
      taskModal.classList.add("hidden");
      resetTaskForm();
    };

    if (openModalBtn) openModalBtn.addEventListener("click", openModal);
    if (closeModalBtn) closeModalBtn.addEventListener("click", closeModal);
    if (cancelModalBtn) cancelModalBtn.addEventListener("click", closeModal);

    if (taskModal) {
      taskModal.addEventListener("click", (e) => {
        if (e.target === taskModal) closeModal();
      });
    }

    if (taskForm) {
      taskForm.addEventListener("submit", async (e) => {
        e.preventDefault();

        const taskId = document.getElementById("task-id-input").value;
        const existingTask = boardTasks.find((t) => t.id === taskId);

        let attachmentData = existingTask ? existingTask.attachment : null;
        if (fileInput && fileInput.files.length > 0) {
          const file = fileInput.files[0];
          const base64Data = await fileToBase64(file);
          attachmentData = {
            name: file.name,
            type: file.type,
            data: base64Data
          };
        }

        const taskData = {
          title: document.getElementById("task-title-input").value.trim(),
          description: document.getElementById("task-desc-input").value.trim(),
          priority: document.getElementById("task-priority-input").value,
          status: document.getElementById("task-status-input").value,
          label: document.getElementById("task-label-input").value.trim() || "General",
          dueDate: document.getElementById("task-date-input").value,
          attachment: attachmentData
        };

        if (taskId) {
          updateTaskById(taskId, taskData);
        } else {
          addNewTask(taskData);
        }

        renderBoard();
        closeModal();
      });
    }

    if (boardContainer) {
      boardContainer.addEventListener("click", (e) => {
        const editBtn = e.target.closest(".btn-edit");
        const deleteBtn = e.target.closest(".btn-delete");

        if (editBtn) {
          const taskId = editBtn.getAttribute("data-id");
          openEditTaskModal(taskId);
        }

        if (deleteBtn) {
          const taskId = deleteBtn.getAttribute("data-id");
          if (confirm("Are you sure you want to delete this task?")) {
            deleteTaskById(taskId);
            renderBoard();
          }
        }
      });
    }

    if (themeToggleBtn) {
      themeToggleBtn.addEventListener("click", () => {
        const isDark = document.body.getAttribute("data-theme") === "dark";
        if (isDark) {
          document.body.removeAttribute("data-theme");
          themeToggleBtn.textContent = "🌙 Dark Mode";
        } else {
          document.body.setAttribute("data-theme", "dark");
          themeToggleBtn.textContent = "☀️ Light Mode";
        }
      });
    }

    // Notifications & Filters
    const notificationBtn = document.getElementById("notification-btn");
    const notificationPanel = document.getElementById("notification-panel");
    const closeNotificationBtn = document.getElementById("close-notification-btn");

    updateNotificationCenter();

    if (notificationBtn && notificationPanel) {
      notificationBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        if (notificationPanel.classList.contains("hidden")) {
          notificationPanel.classList.remove("hidden");
          markNotificationsAsSeen();
        } else {
          notificationPanel.classList.add("hidden");
        }
      });
    }

    if (closeNotificationBtn && notificationPanel) {
      closeNotificationBtn.addEventListener("click", () => {
        notificationPanel.classList.add("hidden");
      });
    }

    document.addEventListener("click", (e) => {
      if (
        notificationPanel &&
        !notificationPanel.classList.contains("hidden") &&
        !notificationPanel.contains(e.target) &&
        !notificationBtn.contains(e.target)
      ) {
        notificationPanel.classList.add("hidden");
      }
    });

    const searchInput = document.getElementById("search-input");
    const priorityFilter = document.getElementById("priority-filter");

    if (searchInput) searchInput.addEventListener("input", () => renderBoard());
    if (priorityFilter) priorityFilter.addEventListener("change", () => renderBoard());

    if (savedUser && savedUser.name) {
      console.log(`Oze Board active for user: ${savedUser.name}`);
    }
  }
});

// State Key for Notification Read Status
const NOTIF_READ_KEY = "oze_board_notif_seen_hash";

/**
 * Scans boardTasks for urgent items and renders notification list
 */
function updateNotificationCenter() {
  const notificationDot = document.getElementById("notification-dot");
  const notificationList = document.getElementById("notification-list");

  if (!notificationList) return;

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  // Filter urgent incomplete tasks
  const urgentTasks = boardTasks.filter((task) => {
    if (task.status === "completed" || !task.dueDate) return false;

    const due = new Date(task.dueDate);
    due.setHours(0, 0, 0, 0);

    const diffDays = Math.ceil((due - today) / (1000 * 60 * 60 * 24));
    return diffDays <= 1; // Overdue or Due within 24 hours
  });

  // Unique hash based on urgent task IDs to detect NEW alerts
  const currentUrgentHash = urgentTasks.map((t) => t.id).sort().join(",");
  const lastSeenHash = localStorage.getItem(NOTIF_READ_KEY) || "";

  // Show Red Dot if there are unread notifications
  if (urgentTasks.length > 0 && currentUrgentHash !== lastSeenHash) {
    if (notificationDot) notificationDot.classList.remove("hidden");
  } else {
    if (notificationDot) notificationDot.classList.add("hidden");
  }

  // Populate Dropdown Items
  if (urgentTasks.length === 0) {
    notificationList.innerHTML = `<div class="notification-empty">🎉 No pending overdue or urgent tasks!</div>`;
    return;
  }

  let html = "";
  urgentTasks.forEach((task) => {
    const due = new Date(task.dueDate);
    due.setHours(0, 0, 0, 0);
    const isOverdue = due < today;
    const typeClass = isOverdue ? "overdue" : "due-soon";
    const labelText = isOverdue ? "⚠️ Overdue" : "⏰ Due Soon";

    html += `
      <div class="notification-item ${typeClass}">
        <strong>${labelText}: ${task.title}</strong>
        <span>Due Date: ${new Date(task.dueDate).toLocaleDateString("en-US", { month: "short", day: "numeric" })}</span>
      </div>
    `;
  });

  notificationList.innerHTML = html;
}

/**
 * Marks current notifications as seen and hides red dot
 */
function markNotificationsAsSeen() {
  const notificationDot = document.getElementById("notification-dot");
  if (notificationDot) notificationDot.classList.add("hidden");

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const urgentTaskIds = boardTasks
    .filter((task) => {
      if (task.status === "completed" || !task.dueDate) return false;
      const due = new Date(task.dueDate);
      due.setHours(0, 0, 0, 0);
      return Math.ceil((due - today) / (1000 * 60 * 60 * 24)) <= 1;
    })
    .map((t) => t.id)
    .sort()
    .join(",");

  localStorage.setItem(NOTIF_READ_KEY, urgentTaskIds);
}

/**
 * Converts a File object to a Base64 string for storage
 */
function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => resolve(reader.result);
    reader.onerror = (error) => reject(error);
  });
}

// Nav bar responsiveness
document.addEventListener("DOMContentLoaded", () => {
  const hamburger = document.getElementById("hamburger");
  const navMenu = document.getElementById("nav-menu");

  if (hamburger && navMenu) {
    hamburger.addEventListener("click", (e) => {
      e.stopPropagation();
      hamburger.classList.toggle("active");
      navMenu.classList.toggle("active");
    });

    // Close menu when clicking anywhere outside
    document.addEventListener("click", (e) => {
      if (!hamburger.contains(e.target) && !navMenu.contains(e.target)) {
        hamburger.classList.remove("active");
        navMenu.classList.remove("active");
      }
    });
  }
});
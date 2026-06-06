const API_BASE_URL = "https://nuvdx57376.execute-api.ap-southeast-1.amazonaws.com/prod";

const poolData = {
  UserPoolId: "ap-southeast-1_FjFZPrgH5",
  ClientId: "6mhup99g13qpjcrpr7fulkflpo",
};

const userPool = typeof AmazonCognitoIdentity !== "undefined"
  ? new AmazonCognitoIdentity.CognitoUserPool(poolData)
  : null;

const STORAGE_KEYS = {
  jwtToken: "jwt_token",
};

const state = {
  tasks: [],
  editingTaskId: null,
  user: null,
  registeredEmail: "",
};

const elements = {
  authSection: document.getElementById("auth-section"),
  appSection: document.getElementById("app-section"),
  userPill: document.getElementById("user-pill"),
  logoutButton: document.getElementById("btn-logout"),
  loginForm: document.getElementById("login-form"),
  signupForm: document.getElementById("signup-form"),
  loginCard: document.getElementById("login-card"),
  signupCard: document.getElementById("signup-card"),
  verifyCard: document.getElementById("verify-card"),
  goToSignupLink: document.getElementById("link-go-to-signup"),
  goToLoginLink: document.getElementById("link-go-to-login"),
  verifyToLoginLink: document.getElementById("link-verify-to-login"),
  goToVerifyLink: document.getElementById("link-go-to-verify"),
  verifyEmailInput: document.getElementById("verify-email"),
  verifyForm: document.getElementById("verify-form"),
  verificationCodeInput: document.getElementById("verification-code"),
  taskList: document.getElementById("task-list"),
  taskModal: document.getElementById("task-modal"),
  openModalButton: document.getElementById("btn-open-modal"),
  closeModalButton: document.getElementById("btn-close-modal"),
  cancelTaskButton: document.getElementById("btn-cancel-task"),
  taskForm: document.getElementById("task-form"),
  taskIdInput: document.getElementById("task-id"),
  taskTitleInput: document.getElementById("task-title"),
  taskDescriptionInput: document.getElementById("task-description"),
  taskPriorityInput: document.getElementById("task-priority"),
  taskDueDateInput: document.getElementById("task-dueDate"),
  taskStatusInput: document.getElementById("task-status"),
  modalTitle: document.getElementById("modal-title"),
  filterPriority: document.getElementById("filter-priority"),
  filterDueDate: document.getElementById("filter-dueDate"),
  clearFiltersButton: document.getElementById("btn-clear-filters"),
  statusMessage: document.getElementById("status-message"),
};

function getAuthHeader() {
  return sessionStorage.getItem(STORAGE_KEYS.jwtToken);
}

function setMessage(text, type = "info") {
  if (!text) {
    elements.statusMessage.className = "status-message is-hidden";
    elements.statusMessage.textContent = "";
    return;
  }

  elements.statusMessage.className =
    `status-message ${type === "error" ? "is-error" : type === "success" ? "is-success" : ""}`.trim();
  elements.statusMessage.textContent = text;
}

function toggleApp(isAuthenticated) {
  elements.authSection.classList.toggle("is-hidden", isAuthenticated);
  elements.appSection.classList.toggle("is-hidden", !isAuthenticated);
  elements.userPill.classList.toggle("is-hidden", !isAuthenticated);
  elements.logoutButton.classList.toggle("is-hidden", !isAuthenticated);
}

function uuid() {
  if (window.crypto && typeof window.crypto.randomUUID === "function") {
    return window.crypto.randomUUID();
  }

  return `task-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function normalizeTasks(payload) {
  if (Array.isArray(payload)) {
    return payload;
  }

  if (Array.isArray(payload?.tasks)) {
    return payload.tasks;
  }

  if (Array.isArray(payload?.items)) {
    return payload.items;
  }

  return [];
}

function getFilteredTasks() {
  const priority = elements.filterPriority.value;
  const dueDate = elements.filterDueDate.value;

  return state.tasks.filter((task) => {
    const matchesUser = !state.user || task.userId === state.user;
    const matchesPriority = priority === "all" || task.priority === priority;
    const matchesDueDate = !dueDate || task.dueDate === dueDate;
    return matchesUser && matchesPriority && matchesDueDate;
  });
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function formatDateTime(value) {
  if (!value) {
    return "-";
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleString();
}

function renderTasks(data) {
  const tasks = Array.isArray(data) ? data : [];

  if (!tasks.length) {
    elements.taskList.innerHTML = `
      <div class="empty-state">
        <h3>No tasks found</h3>
        <p>Use the Add Task button to create your first task or clear filters to restore results.</p>
      </div>
    `;
    return;
  }

  elements.taskList.innerHTML = tasks
    .map((task) => {
      const statusClass =
        task.status === "done" ? "status-done" : "status-pill";

      return `
        <article class="task-card">
          <div class="task-top">
            <div>
              <h3 class="task-title">${escapeHtml(task.title)}</h3>
              <p class="task-description">${escapeHtml(task.description)}</p>
            </div>
            <span class="badge ${task.priority === "low" ? "priority-low" : task.priority === "medium" ? "priority-medium" : "priority-high"}">${task.priority}</span>
          </div>

          <div class="task-meta">
            <span class="badge ${statusClass}">${task.status}</span>
            <span class="badge">${escapeHtml(task.userId || "unknown-user")}</span>
          </div>

          <div class="task-footer">
            <span class="task-date">Due: ${task.dueDate || "-"}</span>
            <span class="task-date">Created: ${formatDateTime(task.createdAt)}</span>
          </div>

          <div class="task-actions">
            <button class="btn btn-small btn-secondary" type="button" data-action="edit" data-id="${task.taskId}">Edit</button>
            <button class="btn btn-small btn-danger" type="button" data-action="delete" data-id="${task.taskId}">Delete</button>
          </div>
        </article>
      `;
    })
    .join("");
}

function openModal(task = null) {
  state.editingTaskId = task ? task.taskId : null;
  elements.modalTitle.textContent = task ? "Update Task" : "Add Task";
  elements.taskIdInput.value = task?.taskId || "";
  elements.taskTitleInput.value = task?.title || "";
  elements.taskDescriptionInput.value = task?.description || "";
  elements.taskPriorityInput.value = task?.priority || "medium";
  elements.taskDueDateInput.value = task?.dueDate || "";
  elements.taskStatusInput.value = task?.status || "pending";
  elements.taskModal.classList.remove("is-hidden");
  elements.taskModal.setAttribute("aria-hidden", "false");
}

function closeModal() {
  state.editingTaskId = null;
  elements.taskForm.reset();
  elements.taskModal.classList.add("is-hidden");
  elements.taskModal.setAttribute("aria-hidden", "true");
}

function applyFiltersAndRender() {
  renderTasks(getFilteredTasks());
}

function showAppForUser(userId, userEmail) {
  state.user = userId;
  elements.userPill.textContent = userEmail || userId;
  elements.userPill.title = "Cognito auth mode";
  toggleApp(true);
  setMessage("Signed in successfully.", "success");
}

function showLoginForm() {
  elements.loginCard.classList.remove("is-hidden");
  elements.signupCard.classList.add("is-hidden");
  elements.verifyCard.classList.add("is-hidden");
}

function showSignupForm() {
  elements.loginCard.classList.add("is-hidden");
  elements.signupCard.classList.remove("is-hidden");
  elements.verifyCard.classList.add("is-hidden");
}

function showVerifyForm() {
  elements.loginCard.classList.add("is-hidden");
  elements.signupCard.classList.add("is-hidden");
  elements.verifyCard.classList.remove("is-hidden");
}

function showAuth() {
  state.user = null;
  state.tasks = [];
  renderTasks([]);
  
  sessionStorage.removeItem(STORAGE_KEYS.jwtToken);

  // Wipe all Cognito-related keys from localStorage and sessionStorage to prevent auto-login on F5
  for (let i = localStorage.length - 1; i >= 0; i--) {
    const key = localStorage.key(i);
    if (key && key.startsWith("CognitoIdentityServiceProvider")) {
      localStorage.removeItem(key);
    }
  }

  for (let i = sessionStorage.length - 1; i >= 0; i--) {
    const key = sessionStorage.key(i);
    if (key && (key.startsWith("CognitoIdentityServiceProvider") || key === STORAGE_KEYS.jwtToken)) {
      sessionStorage.removeItem(key);
    }
  }

  if (userPool) {
    const cognitoUser = userPool.getCurrentUser();
    if (cognitoUser) {
      cognitoUser.signOut();
    }
  }
  toggleApp(false);
  showLoginForm();
  setMessage("", "info");
}

async function loginUser(email, password) {
  if (!userPool) {
    throw new Error("Cognito User Pool is not initialized. Please verify your config.");
  }

  const authenticationDetails = new AmazonCognitoIdentity.AuthenticationDetails(
    {
      Username: email,
      Password: password,
    },
  );

  const cognitoUser = new AmazonCognitoIdentity.CognitoUser({
    Username: email,
    Pool: userPool,
  });

  return new Promise((resolve, reject) => {
    cognitoUser.authenticateUser(authenticationDetails, {
      onSuccess: (result) => {
        const idToken = result.getIdToken().getJwtToken();
        sessionStorage.setItem(STORAGE_KEYS.jwtToken, idToken);
        
        let sub = email;
        let userEmail = email;
        try {
          const payload = result.getIdToken().decodePayload();
          sub = payload.sub || email;
          userEmail = payload.email || email;
        } catch (e) {
          console.error("Failed to decode token payload:", e);
        }

        resolve({ userId: sub, email: userEmail });
      },
      onFailure: (err) => reject(err),
      newPasswordRequired: () => reject(new Error("New password required.")),
    });
  });
}

async function signUpUser(name, email, password) {
  if (!userPool) {
    throw new Error("Cognito User Pool is not initialized. Please verify your config.");
  }

  return new Promise((resolve, reject) => {
    userPool.signUp(email, password, [], null, (err, result) => {
      if (err) {
        reject(err);
        return;
      }

      resolve(result);
    });
  });
}

async function confirmRegistration(username, code) {
  if (!userPool) {
    throw new Error("Cognito User Pool is not initialized. Please verify your config.");
  }

  const userData = {
    Username: username,
    Pool: userPool,
  };
  const cognitoUser = new AmazonCognitoIdentity.CognitoUser(userData);

  return new Promise((resolve, reject) => {
    cognitoUser.confirmRegistration(code, true, (err, result) => {
      if (err) {
        reject(err);
        return;
      }
      resolve(result);
    });
  });
}

async function fetchTasks() {
  const response = await fetch(`${API_BASE_URL}/tasks`, {
    method: "GET",
    headers: {
      "Authorization": getAuthHeader(),
    },
  });

  if (response.status === 401 || response.status === 403) {
    showAuth();
    throw new Error("Session expired. Please log in again.");
  }

  if (!response.ok) {
    throw new Error(`Failed to fetch tasks: ${response.status}`);
  }

  const payload = await response.json();
  state.tasks = normalizeTasks(payload);
  return state.tasks;
}

async function createTask(task) {
  const response = await fetch(`${API_BASE_URL}/tasks`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": getAuthHeader(),
    },
    body: JSON.stringify(task),
  });

  if (response.status === 401 || response.status === 403) {
    showAuth();
    throw new Error("Session expired. Please log in again.");
  }

  if (!response.ok) {
    throw new Error(`Failed to create task: ${response.status}`);
  }

  return response.json().catch(() => ({}));
}

async function updateTask(taskId, task) {
  const response = await fetch(
    `${API_BASE_URL}/tasks/${encodeURIComponent(taskId)}`,
    {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        "Authorization": getAuthHeader(),
      },
      body: JSON.stringify(task),
    },
  );

  if (response.status === 401 || response.status === 403) {
    showAuth();
    throw new Error("Session expired. Please log in again.");
  }

  if (!response.ok) {
    throw new Error(`Failed to update task: ${response.status}`);
  }

  return response.json().catch(() => ({}));
}

async function deleteTask(taskId) {
  const response = await fetch(
    `${API_BASE_URL}/tasks/${encodeURIComponent(taskId)}`,
    {
      method: "DELETE",
      headers: {
        "Authorization": getAuthHeader(),
      },
    },
  );

  if (response.status === 401 || response.status === 403) {
    showAuth();
    throw new Error("Session expired. Please log in again.");
  }

  if (!response.ok) {
    throw new Error(`Failed to delete task: ${response.status}`);
  }

  return true;
}

function getTaskPayloadFromForm() {
  const now = new Date().toISOString();
  const existingTask = state.tasks.find(
    (task) => task.taskId === state.editingTaskId,
  );

  return {
    taskId: state.editingTaskId || existingTask?.taskId || uuid(),
    userId: existingTask?.userId || state.user || "cognito-user-id",
    title: elements.taskTitleInput.value.trim(),
    description: elements.taskDescriptionInput.value.trim(),
    priority: elements.taskPriorityInput.value,
    dueDate: elements.taskDueDateInput.value,
    status: elements.taskStatusInput.value,
    createdAt: existingTask?.createdAt || now,
  };
}

async function refreshTasks() {
  try {
    setMessage("Loading tasks...", "info");
    await fetchTasks();
    setMessage("", "info");
  } catch (error) {
    setMessage(error.message || "Failed to load tasks.", "error");
  }

  applyFiltersAndRender();
}

function bindTaskListActions() {
  elements.taskList.addEventListener("click", async (event) => {
    const button = event.target.closest("button[data-action]");
    if (!button) {
      return;
    }

    const { action, id } = button.dataset;
    const task = state.tasks.find((item) => item.taskId === id);

    if (action === "edit" && task) {
      openModal(task);
      return;
    }

    if (action === "delete" && task) {
      if (!window.confirm(`Delete task "${task.title}"?`)) {
        return;
      }

      try {
        await deleteTask(task.taskId);
        state.tasks = state.tasks.filter((item) => item.taskId !== task.taskId);
        setMessage("Task deleted successfully.", "success");
        applyFiltersAndRender();
      } catch (error) {
        setMessage(error.message || "Failed to delete task.", "error");
      }
    }
  });
}

function initEvents() {
  elements.loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const email = event.currentTarget.elements.email.value.trim();
    const password = event.currentTarget.elements.password.value;

    try {
      const result = await loginUser(email, password);
      showAppForUser(result.userId, result.email);
      await refreshTasks();
    } catch (error) {
      setMessage(error.message || "Login failed.", "error");
    }
  });

  elements.signupForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const name = event.currentTarget.elements.name.value.trim();
    const email = event.currentTarget.elements.email.value.trim();
    const password = event.currentTarget.elements.password.value;

    try {
      const result = await signUpUser(name, email, password);
      // Save email for verification step
      state.registeredEmail = result.user.getUsername();

      // Show verification view inside auth-grid
      elements.verifyEmailInput.value = state.registeredEmail;
      showVerifyForm();
      elements.signupForm.reset();

      setMessage(
        "Registration successful! Please check your email (including spam folder) for the verification code.",
        "success",
      );
    } catch (error) {
      setMessage(error.message || "Sign up failed.", "error");
    }
  });

  elements.verifyForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const email = elements.verifyEmailInput.value.trim();
    const code = elements.verificationCodeInput.value.trim();
    if (!email || !code) {
      return;
    }

    try {
      setMessage("Verifying account...", "info");
      await confirmRegistration(email, code);
      setMessage(
        "Account verified successfully! You can now sign in.",
        "success",
      );

      elements.verifyForm.reset();
      showLoginForm();
    } catch (error) {
      setMessage(
        error.message || "Invalid verification code or it has expired.",
        "error",
      );
    }
  });

  elements.goToSignupLink.addEventListener("click", (event) => {
    event.preventDefault();
    showSignupForm();
    setMessage("", "info");
  });

  elements.goToLoginLink.addEventListener("click", (event) => {
    event.preventDefault();
    showLoginForm();
    setMessage("", "info");
  });

  elements.goToVerifyLink.addEventListener("click", (event) => {
    event.preventDefault();
    showVerifyForm();
    setMessage("", "info");
  });

  elements.verifyToLoginLink.addEventListener("click", (event) => {
    event.preventDefault();
    showLoginForm();
    setMessage("", "info");
  });

  elements.logoutButton.addEventListener("click", () => {
    showAuth();
  });

  elements.openModalButton.addEventListener("click", () => {
    openModal();
  });

  elements.closeModalButton.addEventListener("click", closeModal);
  elements.cancelTaskButton.addEventListener("click", closeModal);
  elements.taskModal.addEventListener("click", (event) => {
    if (event.target.matches('[data-close-modal="true"]')) {
      closeModal();
    }
  });

  elements.filterPriority.addEventListener("change", applyFiltersAndRender);
  elements.filterDueDate.addEventListener("input", applyFiltersAndRender);

  elements.clearFiltersButton.addEventListener("click", () => {
    elements.filterPriority.value = "all";
    elements.filterDueDate.value = "";
    applyFiltersAndRender();
  });

  elements.taskForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const payload = getTaskPayloadFromForm();

    try {
      if (state.editingTaskId) {
        await updateTask(state.editingTaskId, payload);
        setMessage("Task updated successfully.", "success");
      } else {
        await createTask(payload);
        setMessage("Task created successfully.", "success");
      }

      closeModal();
      await refreshTasks();
    } catch (error) {
      setMessage(error.message || "Could not save task.", "error");
    }
  });
}

function getCognitoUsername() {
  if (userPool) {
    const cognitoUser = userPool.getCurrentUser();
    if (cognitoUser) {
      return cognitoUser.getUsername();
    }
  }
  return null;
}

function initAppState() {
  if (userPool) {
    const cognitoUser = userPool.getCurrentUser();
    if (cognitoUser) {
      cognitoUser.getSession((err, session) => {
        if (err || !session.isValid()) {
          showAuth();
          return;
        }

        // Store the valid ID Token
        const idToken = session.getIdToken().getJwtToken();
        sessionStorage.setItem(STORAGE_KEYS.jwtToken, idToken);

        let sub = cognitoUser.getUsername();
        let userEmail = cognitoUser.getUsername();
        try {
          const payload = session.getIdToken().decodePayload();
          sub = payload.sub || sub;
          userEmail = payload.email || userEmail;
        } catch (e) {
          console.error("Failed to decode session token payload:", e);
        }

        showAppForUser(sub, userEmail);
        refreshTasks();
      });
      return;
    }
  }

  // Fallback to sessionStorage
  const token = sessionStorage.getItem(STORAGE_KEYS.jwtToken);
  if (token) {
    showAppForUser("Authenticated user", "Authenticated user");
    refreshTasks();
  } else {
    showAuth();
  }
}

document.addEventListener("DOMContentLoaded", () => {
  initEvents();
  bindTaskListActions();
  renderTasks([]);
  initAppState();
});

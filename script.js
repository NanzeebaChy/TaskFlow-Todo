/* TaskFlow – Smart Todo App | Vanilla JavaScript */
(() => {
  'use strict';

  const STORAGE_KEY = 'taskflow.tasks.v1';

  // ----- State -----
  let tasks = loadTasks();
  let filter = 'all';
  let query = '';
  let editingId = null;

  // ----- Elements -----
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => document.querySelectorAll(sel);
  const el = {
    list: $('#taskList'), empty: $('#emptyState'), emptyTitle: $('#emptyTitle'), emptyText: $('#emptyText'),
    listTitle: $('#listTitle'), listCount: $('#listCount'),
    search: $('#searchInput'),
    overlay: $('#overlay'), form: $('#taskForm'), modalTitle: $('#modalTitle'),
    title: $('#titleInput'), titleError: $('#titleError'), priority: $('#priorityInput'), due: $('#dueInput'), save: $('#saveBtn'),
    toasts: $('#toasts'),
    progressBar: $('#progressBar'), progressPct: $('#progressPct'), progressTrack: $('#progressTrack')
  };

  // ----- Storage -----
  function loadTasks() {
    try {
      const data = JSON.parse(localStorage.getItem(STORAGE_KEY));
      return Array.isArray(data) ? data : [];
    } catch (e) {
      return [];
    }
  }

  function saveTasks() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
    } catch (e) {
      toast('Could not save your tasks. Is storage disabled?', 'error');
    }
  }

  // ----- Helpers -----
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

  function todayStr() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function escapeHtml(str) {
    return str.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  const isOverdue = (t) => !t.completed && t.due && t.due < todayStr();
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

  function dueInfo(t) {
    if (!t.due) return { text: 'No due date', late: false };
    const days = Math.round((new Date(t.due + 'T00:00:00') - new Date(todayStr() + 'T00:00:00')) / 86400000);
    const pretty = new Date(t.due + 'T00:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
    if (t.completed) return { text: pretty, late: false };
    if (days < 0) return { text: `${pretty} · ${-days} day${days === -1 ? '' : 's'} late`, late: true };
    if (days === 0) return { text: 'Due today', late: false };
    if (days === 1) return { text: 'Due tomorrow', late: false };
    return { text: pretty, late: false };
  }

  // ----- Notifications -----
  function toast(message, type = 'success') {
    const node = document.createElement('div');
    node.className = `toast ${type}`;
    node.textContent = message;
    el.toasts.appendChild(node);
    setTimeout(() => {
      node.classList.add('out');
      setTimeout(() => node.remove(), 300);
    }, 2800);
  }

  // ----- Rendering -----
  function visibleTasks() {
    const q = query.trim().toLowerCase();
    return tasks
      .filter((t) => {
        if (filter === 'pending') return !t.completed;
        if (filter === 'completed') return t.completed;
        if (filter === 'overdue') return isOverdue(t);
        return true;
      })
      .filter((t) => t.title.toLowerCase().includes(q))
      .sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        if (a.due !== b.due) {
          if (!a.due) return 1;
          if (!b.due) return -1;
          return a.due < b.due ? -1 : 1;
        }
        return b.createdAt - a.createdAt;
      });
  }

  function renderStats() {
    const total = tasks.length;
    const done = tasks.filter((t) => t.completed).length;
    const pending = total - done;
    const overdue = tasks.filter(isOverdue).length;
    const pct = total ? Math.round((done / total) * 100) : 0;

    $('#statTotal').textContent = total;
    $('#statCompleted').textContent = done;
    $('#statPending').textContent = pending;
    $('#statOverdue').textContent = overdue;
    $('#navAll').textContent = total;
    $('#navPending').textContent = pending;
    $('#navCompleted').textContent = done;
    $('#navOverdue').textContent = overdue;

    el.progressBar.style.width = pct + '%';
    el.progressPct.textContent = pct + '%';
    el.progressTrack.setAttribute('aria-valuenow', pct);

    $('#heroSub').textContent = total === 0
      ? "You have no tasks yet. Let's plan your day."
      : pending === 0
        ? 'Amazing! Everything is done. 🎉'
        : `You have ${pending} pending task${pending === 1 ? '' : 's'}${overdue ? `, ${overdue} overdue` : ''}.`;
  }

  function taskHtml(t) {
    const over = isOverdue(t);
    const due = dueInfo(t);
    return `
      <li class="task p-${t.priority} ${t.completed ? 'done' : ''} ${over ? 'overdue' : ''}" data-id="${t.id}">
        <button class="check" data-action="toggle" aria-label="${t.completed ? 'Mark as pending' : 'Mark as completed'}">
          <svg class="ic"><use href="#i-check"/></svg>
        </button>
        <div class="task-body">
          <h3>${escapeHtml(t.title)}</h3>
          <div class="meta">
            <span class="pill ${t.priority}">${cap(t.priority)}</span>
            <span class="due ${due.late ? 'late' : ''}"><svg class="ic"><use href="#i-cal"/></svg>${due.text}</span>
            ${over ? '<span class="status-pill late">Overdue</span>' : ''}
            ${t.completed ? '<span class="status-pill">Completed</span>' : ''}
          </div>
        </div>
        <div class="actions">
          <button class="icon-btn" data-action="edit" aria-label="Edit task"><svg class="ic"><use href="#i-edit"/></svg></button>
          <button class="icon-btn danger" data-action="delete" aria-label="Delete task"><svg class="ic"><use href="#i-trash"/></svg></button>
        </div>
      </li>`;
  }

  function renderList() {
    const items = visibleTasks();
    const names = { all: 'All Tasks', pending: 'Pending Tasks', completed: 'Completed Tasks', overdue: 'Overdue Tasks' };
    el.listTitle.textContent = names[filter];
    el.listCount.textContent = `${items.length} shown`;
    el.list.innerHTML = items.map(taskHtml).join('');
    el.list.hidden = items.length === 0;
    el.empty.hidden = items.length !== 0;

    if (items.length === 0) {
      if (tasks.length === 0) {
        el.emptyTitle.textContent = 'No tasks yet';
        el.emptyText.textContent = 'Add your first task and start your day with a plan.';
      } else if (query.trim()) {
        el.emptyTitle.textContent = 'No matching tasks';
        el.emptyText.textContent = 'Try a different search word or clear the search box.';
      } else {
        el.emptyTitle.textContent = `No ${filter} tasks`;
        el.emptyText.textContent = 'Nothing to show in this view right now.';
      }
    }
  }

  function render() {
    renderStats();
    renderList();
  }

  function setFilter(f) {
    filter = f;
    $$('[data-filter]').forEach((b) => b.classList.toggle('active', b.dataset.filter === f));
    renderList();
  }

  // ----- Modal -----
  function openModal(task) {
    editingId = task ? task.id : null;
    el.modalTitle.textContent = task ? 'Edit Task' : 'Add New Task';
    el.save.textContent = task ? 'Save Changes' : 'Add Task';
    el.title.value = task ? task.title : '';
    el.priority.value = task ? task.priority : 'medium';
    el.due.value = task ? task.due : '';
    clearError();
    el.overlay.hidden = false;
    setTimeout(() => el.title.focus(), 50);
  }

  function closeModal() {
    el.overlay.hidden = true;
    editingId = null;
    el.form.reset();
    clearError();
  }

  function showError() {
    el.title.classList.add('invalid');
    el.titleError.hidden = false;
  }

  function clearError() {
    el.title.classList.remove('invalid');
    el.titleError.hidden = true;
  }

  // ----- Actions -----
  function submitForm(e) {
    e.preventDefault();
    const title = el.title.value.trim();
    if (!title) {
      showError();
      toast('Task title cannot be empty.', 'error');
      el.title.focus();
      return;
    }

    if (editingId) {
      const t = tasks.find((x) => x.id === editingId);
      if (t) {
        t.title = title;
        t.priority = el.priority.value;
        t.due = el.due.value;
        toast('Task updated successfully.');
      }
    } else {
      tasks.unshift({
        id: uid(), title, priority: el.priority.value, due: el.due.value,
        completed: false, createdAt: Date.now()
      });
      toast('Task added successfully.');
    }
    saveTasks();
    closeModal();
    render();
  }

  function toggleTask(id) {
    const t = tasks.find((x) => x.id === id);
    if (!t) return;
    t.completed = !t.completed;
    saveTasks();
    render();
    toast(t.completed ? 'Task marked as completed.' : 'Task marked as pending.');
  }

  function deleteTask(id) {
    const t = tasks.find((x) => x.id === id);
    if (!t || !confirm(`Delete "${t.title}"?`)) return;
    tasks = tasks.filter((x) => x.id !== id);
    saveTasks();
    render();
    toast('Task deleted.');
  }

  function clearCompleted() {
    const count = tasks.filter((t) => t.completed).length;
    if (count === 0) {
      toast('There are no completed tasks to clear.', 'error');
      return;
    }
    if (!confirm(`Remove ${count} completed task${count === 1 ? '' : 's'}?`)) return;
    tasks = tasks.filter((t) => !t.completed);
    saveTasks();
    render();
    toast(`${count} completed task${count === 1 ? '' : 's'} cleared.`);
  }

  // ----- Events -----
  $('#addBtn').addEventListener('click', () => openModal());
  $('#emptyAddBtn').addEventListener('click', () => openModal());
  $('#clearBtn').addEventListener('click', clearCompleted);
  $('#closeModal').addEventListener('click', closeModal);
  $('#cancelBtn').addEventListener('click', closeModal);
  el.form.addEventListener('submit', submitForm);
  el.title.addEventListener('input', clearError);

  el.overlay.addEventListener('click', (e) => { if (e.target === el.overlay) closeModal(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !el.overlay.hidden) closeModal(); });

  el.search.addEventListener('input', (e) => { query = e.target.value; renderList(); });

  $$('[data-filter]').forEach((b) => b.addEventListener('click', () => setFilter(b.dataset.filter)));

  el.list.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const id = btn.closest('.task').dataset.id;
    const action = btn.dataset.action;
    if (action === 'toggle') toggleTask(id);
    if (action === 'edit') openModal(tasks.find((t) => t.id === id));
    if (action === 'delete') deleteTask(id);
  });

  // ----- Init -----
  const hour = new Date().getHours();
  const greet = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  $('#greeting').textContent = `${greet}! Welcome to TaskFlow`;
  $('#todayDate').textContent = new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
  render();
})();

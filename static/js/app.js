// SPA Application Core Logic
document.addEventListener('DOMContentLoaded', () => {
    // API endpoints base
    const API_BASE = '/api';

    // Application state
    let state = {
        plans: [],
        currentPlan: null,
        tasks: [],
        vocabularies: [],
        dueVocabularies: [],
        selectedVocabIds: [], // Track selected vocabulary words
        vocabSelectionMode: false, // Track selection mode state
        reminders: [],
        activeTab: 'dashboard',
        quiz: {
            deck: [],
            currentIndex: 0,
            answers: []
        },
        activeTask: null // Holds task being viewed/edited
    };

    // Cache DOM Views
    const views = {
        dashboard: document.getElementById('dashboard-view'),
        planner: document.getElementById('planner-view'),
        vocab: document.getElementById('vocab-view'),
        settings: document.getElementById('settings-view')
    };

    const subviews = {
        deck: document.getElementById('vocab-deck-subview'),
        quiz: document.getElementById('vocab-quiz-subview'),
        add: document.getElementById('vocab-add-subview')
    };

    // ==========================================
    // 1. SYSTEM INITIALIZATION & THEME TOGGLE
    // ==========================================
    const initSystem = () => {
        initTheme();
        initNavigation();
        updateDateTime();
        
        // Initial load of plans, which boots up dashboard/planner
        loadPlans().then(() => {
            loadDashboardData();
            checkGlobalReminderBadge();
            startAlarmInterval();
        });

        // Setup extra modal events
        setupPlanModalEvents();
        setupTaskEditEvents();
    };

    // Expose init for auth.js to call after successful login
    window.__appInit = initSystem;

    // Password strength meter (for register form)
    const pwInput = document.getElementById('reg-password');
    if (pwInput) {
        pwInput.addEventListener('input', () => {
            const val = pwInput.value;
            const fill = document.getElementById('pw-strength-fill');
            const text = document.getElementById('pw-strength-text');
            if (!fill || !text) return;
            let score = 0;
            if (val.length >= 8) score++;
            if (/[A-Z]/.test(val)) score++;
            if (/[a-z]/.test(val)) score++;
            if (/\d/.test(val)) score++;
            if (/[^A-Za-z0-9]/.test(val)) score++;
            const levels = [
                { pct: '0%',   color: '#475569', label: '' },
                { pct: '25%',  color: '#ef4444', label: 'Rất yếu' },
                { pct: '50%',  color: '#f97316', label: 'Yếu' },
                { pct: '75%',  color: '#eab308', label: 'Trung bình' },
                { pct: '90%',  color: '#22c55e', label: 'Mạnh' },
                { pct: '100%', color: '#06b6d4', label: 'Rất mạnh 💪' },
            ];
            const level = levels[score] || levels[0];
            fill.style.width      = level.pct;
            fill.style.background = level.color;
            text.textContent      = level.label;
            text.style.color      = level.color;
        });
    }

    const initTheme = () => {
        const themeToggle = document.getElementById('theme-toggle');
        const savedTheme = localStorage.getItem('theme') || 'dark';
        
        if (savedTheme === 'light') {
            document.body.classList.remove('dark-theme');
            document.body.classList.add('light-theme');
            themeToggle.querySelector('i').className = 'fa-solid fa-sun';
            themeToggle.querySelector('.tooltiptext').innerText = 'Chuyển sang chế độ Tối';
        } else {
            document.body.classList.remove('light-theme');
            document.body.classList.add('dark-theme');
            themeToggle.querySelector('i').className = 'fa-solid fa-moon';
            themeToggle.querySelector('.tooltiptext').innerText = 'Chuyển sang chế độ Sáng';
        }

        themeToggle.addEventListener('click', () => {
            const isLight = document.body.classList.toggle('light-theme');
            document.body.classList.toggle('dark-theme', !isLight);
            localStorage.setItem('theme', isLight ? 'light' : 'dark');
            
            const icon = themeToggle.querySelector('i');
            const tooltip = themeToggle.querySelector('.tooltiptext');
            if (isLight) {
                icon.className = 'fa-solid fa-sun';
                tooltip.innerText = 'Chuyển sang chế độ Tối';
                showCustomToast('Đã chuyển sang chế độ Sáng ☀️');
            } else {
                icon.className = 'fa-solid fa-moon';
                tooltip.innerText = 'Chuyển sang chế độ Sáng';
                showCustomToast('Đã chuyển sang chế độ Tối 🌙');
            }
        });
    };

    const initNavigation = () => {
        // Main tabs switching
        document.querySelectorAll('.nav-item').forEach(item => {
            item.addEventListener('click', (e) => {
                e.preventDefault();
                const tabName = item.getAttribute('data-tab');
                switchTab(tabName);
            });
        });

        // Vocabulary subtabs switching
        document.querySelectorAll('.vocab-tab-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const subtabName = btn.getAttribute('data-subtab');
                switchSubtab(subtabName);
            });
        });

        // Welcome banner button
        document.getElementById('start-today-btn').addEventListener('click', () => {
            switchTab('planner');
        });

        // Quick SRS button
        document.getElementById('start-srs-quick-btn').addEventListener('click', () => {
            switchTab('vocab');
            switchSubtab('vocab-quiz');
            document.getElementById('vocab-quiz-tab-trigger').click();
            setTimeout(() => {
                const startBtn = document.getElementById('start-quiz-btn');
                if (startBtn && !startBtn.classList.contains('hidden')) {
                    startBtn.click();
                }
            }, 100);
        });

        // Handle URL hash on reload
        const hash = window.location.hash.replace('#', '');
        if (hash && views[hash]) {
            switchTab(hash);
        } else {
            switchTab('dashboard');
        }
    };

    const switchTab = (tabName) => {
        state.activeTab = tabName;
        window.location.hash = tabName;

        // Nav UI
        document.querySelectorAll('.nav-item').forEach(item => {
            if (item.getAttribute('data-tab') === tabName) {
                item.classList.add('active');
            } else {
                item.classList.remove('active');
            }
        });

        // Views UI
        Object.keys(views).forEach(key => {
            if (key === tabName) {
                views[key].classList.add('active');
            } else {
                views[key].classList.remove('active');
            }
        });

        // Header Title
        const titles = {
            dashboard: 'Bảng điều khiển',
            planner: 'Kế hoạch học tập',
            vocab: 'Trung tâm từ vựng thông minh',
            settings: 'Cài đặt & Nhắc nhở'
        };
        document.getElementById('page-title').innerText = titles[tabName] || 'Study English';

        // Load data specific to tabs
        if (tabName === 'dashboard') {
            loadDashboardData();
        } else if (tabName === 'planner') {
            loadPlannerData();
        } else if (tabName === 'vocab') {
            loadVocabTopics();
            loadVocabData();
        } else if (tabName === 'settings') {
            loadReminderSettings();
        }
    };

    const switchSubtab = (subtabName) => {
        document.querySelectorAll('.vocab-tab-btn').forEach(btn => {
            if (btn.getAttribute('data-subtab') === subtabName) {
                btn.classList.add('active');
            } else {
                btn.classList.remove('active');
            }
        });

        const subviewKeys = {
            'vocab-deck': 'deck',
            'vocab-quiz': 'quiz',
            'vocab-add': 'add'
        };

        Object.keys(subviews).forEach(key => {
            if (key === subviewKeys[subtabName]) {
                subviews[key].classList.add('active');
            } else {
                subviews[key].classList.remove('active');
            }
        });

        if (subtabName === 'vocab-deck') {
            loadVocabTopics();
            loadVocabData();
        } else if (subtabName === 'vocab-quiz') {
            setupQuizScreen();
        }
    };

    // ==========================================
    // 2. MULTIPLE PLANS (COURSES) MANAGEMENT
    // ==========================================
    const loadPlans = async () => {
        try {
            const res = await window.Auth.fetchAuth(`${API_BASE}/plans/`);
            state.plans = await res.json();
            
            if (state.plans.length > 0) {
                // If currentPlan is not set or not in list anymore, default to first plan
                if (!state.currentPlan || !state.plans.some(p => p.id === state.currentPlan.id)) {
                    state.currentPlan = state.plans[0];
                }
            } else {
                state.currentPlan = null;
            }
            
            renderPlanDropdown();
        } catch (err) {
            console.error('Error loading plans:', err);
        }
    };

    const renderPlanDropdown = () => {
        const selector = document.getElementById('plan-selector');
        if (!selector) return;

        if (state.plans.length === 0) {
            selector.innerHTML = `<option value="">-- Chưa có lộ trình học --</option>`;
            return;
        }

        selector.innerHTML = state.plans.map(p => `
            <option value="${p.id}" ${state.currentPlan && p.id === state.currentPlan.id ? 'selected' : ''}>
                ${p.title}
            </option>
        `).join('');

        // Dropdown switch event
        selector.onchange = async (e) => {
            const planId = e.target.value;
            const selected = state.plans.find(p => p.id === planId);
            if (selected) {
                state.currentPlan = selected;
                // Reload tasks of selected plan
                const planRes = await window.Auth.fetchAuth(`${API_BASE}/plans/${selected.id}`);
                const fullPlan = await planRes.json();
                state.tasks = fullPlan.tasks;
                
                showCustomToast(`Đã chuyển sang lộ trình: ${selected.title}`);
                if (state.activeTab === 'planner') {
                    loadPlannerData();
                } else {
                    loadDashboardData();
                }
            }
        };
    };

    const setupPlanModalEvents = () => {
        const modal = document.getElementById('plan-details-modal');
        const createBtn = document.getElementById('btn-create-plan');
        const editBtn = document.getElementById('btn-edit-plan');
        const closeBtn1 = document.getElementById('btn-close-plan-modal');
        const closeBtn2 = document.getElementById('btn-close-plan-modal-close');
        const saveBtn = document.getElementById('btn-save-plan-action');
        const deleteBtn = document.getElementById('btn-delete-plan-action');
        
        let planModalMode = 'create'; // 'create' or 'edit'

        // Open to Create Plan
        createBtn.addEventListener('click', () => {
            planModalMode = 'create';
            document.getElementById('modal-plan-header-title').innerText = 'Tạo lộ trình học tập mới';
            document.getElementById('plan-edit-form').reset();
            
            // Default start date to today
            document.getElementById('plan-form-start-date').value = new Date().toISOString().substring(0, 10);
            deleteBtn.classList.add('hidden'); // Cannot delete a new plan
            
            modal.classList.add('active');
        });

        // Open to Edit current Plan
        editBtn.addEventListener('click', () => {
            if (!state.currentPlan) {
                alert('Không có lộ trình học nào để chỉnh sửa.');
                return;
            }
            planModalMode = 'edit';
            document.getElementById('modal-plan-header-title').innerText = 'Chỉnh sửa lộ trình học tập';
            
            // Prefill values
            document.getElementById('plan-form-title').value = state.currentPlan.title;
            document.getElementById('plan-form-target').value = state.currentPlan.target || '';
            document.getElementById('plan-form-start-date').value = state.currentPlan.start_date || '';
            document.getElementById('plan-form-status').value = state.currentPlan.status || 'active';
            document.getElementById('plan-form-desc').value = state.currentPlan.description || '';
            
            deleteBtn.classList.remove('hidden'); // Can delete
            
            modal.classList.add('active');
        });

        // Close handlers
        const closeModal = () => modal.classList.remove('active');
        closeBtn1.addEventListener('click', closeModal);
        closeBtn2.addEventListener('click', closeModal);

        // Save plan handler
        saveBtn.addEventListener('click', async (e) => {
            e.preventDefault();
            const form = document.getElementById('plan-edit-form');
            if (!form.reportValidity()) return;

            const payload = {
                title: document.getElementById('plan-form-title').value.trim(),
                target: document.getElementById('plan-form-target').value.trim() || null,
                start_date: document.getElementById('plan-form-start-date').value || null,
                status: document.getElementById('plan-form-status').value,
                description: document.getElementById('plan-form-desc').value.trim() || null
            };

            try {
                let res;
                if (planModalMode === 'create') {
                    res = await window.Auth.fetchAuth(`${API_BASE}/plans/`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(payload)
                    });
                } else {
                    res = await window.Auth.fetchAuth(`${API_BASE}/plans/${state.currentPlan.id}`, {
                        method: 'PUT',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(payload)
                    });
                }

                if (res.ok) {
                    const savedPlan = await res.json();
                    state.currentPlan = savedPlan;
                    showCustomToast(planModalMode === 'create' ? 'Đã tạo lộ trình mới thành công! 🎉' : 'Đã cập nhật lộ trình thành công!');
                    closeModal();
                    
                    // Reload plans and draw
                    await loadPlans();
                    if (state.activeTab === 'planner') {
                        loadPlannerData();
                    } else {
                        loadDashboardData();
                    }
                }
            } catch (err) {
                console.error('Error saving plan:', err);
            }
        });

        // Delete plan handler
        deleteBtn.addEventListener('click', async () => {
            if (!state.currentPlan) return;
            if (confirm(`Bạn có chắc chắn muốn xóa vĩnh viễn lộ trình "${state.currentPlan.title}"? Tất cả các ngày học/tác vụ đi kèm sẽ bị xóa!`)) {
                try {
                    const res = await window.Auth.fetchAuth(`${API_BASE}/plans/${state.currentPlan.id}`, {
                        method: 'DELETE'
                    });
                    if (res.ok) {
                        showCustomToast('Đã xóa lộ trình thành công.');
                        closeModal();
                        state.currentPlan = null;
                        await loadPlans();
                        if (state.activeTab === 'planner') {
                            loadPlannerData();
                        } else {
                            loadDashboardData();
                        }
                    }
                } catch (err) {
                    console.error('Error deleting plan:', err);
                }
            }
        });
    }

    // 8. UPLOAD VOCAB LOGIC
    const uploadVocabForm = document.getElementById('upload-vocab-form');
    if (uploadVocabForm) {
        uploadVocabForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const fileInput = document.getElementById('vocab-file-upload');
            if (!fileInput.files.length) return;
            
            const file = fileInput.files[0];
            const formData = new FormData();
            formData.append('file', file);
            
            const uploadBtn = document.getElementById('btn-upload-vocab');
            const originalText = uploadBtn.innerHTML;
            uploadBtn.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> Đang xử lý...';
            uploadBtn.disabled = true;
            
            try {
                const res = await window.Auth.fetchAuth(`${API_BASE}/vocab/upload`, {
                    method: 'POST',
                    body: formData
                });
                
                if (res.ok) {
                    const data = await res.json();
                    showCustomToast(`Đã thêm thành công ${data.added_count} từ vựng! 🎉`);
                    uploadVocabForm.reset();
                    loadVocabData();
                    switchSubtab('vocab-deck');
                } else {
                    const error = await res.json();
                    showCustomToast(`Lỗi: ${error.detail || 'Không thể tải lên file'}`, 'error');
                }
            } catch (err) {
                console.error('Error uploading file:', err);
                showCustomToast('Đã có lỗi xảy ra khi tải file. Vui lòng thử lại sau.', 'error');
            } finally {
                uploadBtn.innerHTML = originalText;
                uploadBtn.disabled = false;
            }
        });
    }

    // ==========================================
    // 3. DASHBOARD LOGIC
    // ==========================================
    const loadDashboardData = async () => {
        try {
            if (!state.currentPlan && state.plans.length > 0) {
                state.currentPlan = state.plans[0];
            }

            if (state.currentPlan) {
                const planRes = await window.Auth.fetchAuth(`${API_BASE}/plans/${state.currentPlan.id}`);
                const fullPlan = await planRes.json();
                state.tasks = fullPlan.tasks;
                
                renderDashboardTasks();
            } else {
                document.getElementById('today-tasks-list').innerHTML = `
                    <li class="text-center py-3 text-secondary">Bạn chưa tạo lộ trình học nào. Hãy bấm sang tab Lập kế hoạch để tạo mới!</li>
                `;
                document.getElementById('stat-tasks-completed').innerText = '0/0';
                document.getElementById('stat-tasks-progress').style.width = '0%';
                document.getElementById('today-tasks-count').innerText = '0 nhiệm vụ';
            }

            // Get Vocab stats
            const vocabRes = await window.Auth.fetchAuth(`${API_BASE}/vocab/`);
            state.vocabularies = await vocabRes.json();
            
            const learningCount = state.vocabularies.filter(v => v.status === 'learning').length;
            const masteredCount = state.vocabularies.filter(v => v.status === 'mastered').length;
            
            document.getElementById('stat-vocab-learning').innerText = learningCount;
            document.getElementById('stat-vocab-mastered').innerText = masteredCount;

            // Get due SRS count
            const dueRes = await window.Auth.fetchAuth(`${API_BASE}/vocab/due`);
            state.dueVocabularies = await dueRes.json();
            document.getElementById('due-vocab-count').innerText = state.dueVocabularies.length;
            
            // Render dynamic timeline in dashboard
            renderDynamicDashboardTimeline();
        } catch (err) {
            console.error('Error loading dashboard:', err);
        }
    };

    const renderDashboardTasks = () => {
        const listContainer = document.getElementById('today-tasks-list');
        
        // Find the next 3 pending/in_progress tasks
        const activeTasks = state.tasks.filter(t => t.status !== 'completed').slice(0, 3);
        const displayTasks = activeTasks.length > 0 ? activeTasks : state.tasks.slice(-3); // fallback to last completed
        
        const completedCount = state.tasks.filter(t => t.status === 'completed').length;
        const totalCount = state.tasks.length;
        const progressPercent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;
        
        document.getElementById('stat-tasks-completed').innerText = `${completedCount}/${totalCount}`;
        document.getElementById('stat-tasks-progress').style.width = `${progressPercent}%`;
        
        document.getElementById('today-tasks-count').innerText = `${state.tasks.filter(t => t.status !== 'completed').length} nhiệm vụ chưa làm`;

        if (state.tasks.length === 0) {
            listContainer.innerHTML = `<li class="text-center py-3 text-secondary">Chưa có ngày học nào được thêm. Hãy bấm sang tab Kế hoạch để thêm mới!</li>`;
            return;
        }

        listContainer.innerHTML = displayTasks.map(task => {
            const isCompleted = task.status === 'completed';
            const categoryBadge = getTaskCategory(task.title);
            
            return `
                <li class="task-todo-item ${isCompleted ? 'completed' : ''}" data-id="${task.id}">
                    <div class="task-todo-left">
                        <div class="task-checkbox">
                            <i class="fa-solid fa-check"></i>
                        </div>
                        <div class="task-todo-details">
                            <span class="task-todo-title">${task.title}</span>
                            <span class="task-todo-time"><i class="fa-regular fa-clock"></i> Lịch tối: ${task.time_slot || '21:00-24:00'}</span>
                        </div>
                    </div>
                    <div>
                        <span class="badge ${categoryBadge.class}">${categoryBadge.label}</span>
                    </div>
                </li>
            `;
        }).join('');

        // Attach clicks
        listContainer.querySelectorAll('.task-todo-item').forEach(item => {
            item.addEventListener('click', (e) => {
                const taskId = item.getAttribute('data-id');
                if (!taskId) return;
                const task = state.tasks.find(t => String(t.id).toLowerCase() === String(taskId).toLowerCase());
                
                if (e.target.closest('.task-checkbox')) {
                    e.stopPropagation();
                    toggleTaskStatus(taskId);
                } else if (task) {
                    openTaskModal(task);
                }
            });
        });
    };

    // ==========================================
    // 4. STUDY PLANNER RENDERING
    // ==========================================
    const loadPlannerData = async () => {
        const container = document.getElementById('weeks-accordion');
        
        if (!state.currentPlan) {
            container.innerHTML = `
                <div class="text-center py-5 text-secondary">
                    <i class="fa-solid fa-folder-open fa-2x mb-2"></i>
                    <p>Bạn chưa tạo lộ trình học tập nào. Hãy bấm "Thêm lộ trình" để bắt đầu!</p>
                </div>
            `;
            // Reset text
            const planTitleEl = document.getElementById('plan-title');
            if (planTitleEl) planTitleEl.innerText = 'Chưa có lộ trình';
            document.getElementById('plan-description').innerText = 'Vui lòng thêm lộ trình học tập.';
            document.getElementById('plan-target').innerText = 'None';
            document.getElementById('plan-start-date').innerText = 'None';
            document.getElementById('overall-progress-text').innerText = '0%';
            document.getElementById('overall-progress-ring').style.strokeDashoffset = '263.89';
            return;
        }

        try {
            // Fetch tasks for the current plan
            const planRes = await window.Auth.fetchAuth(`${API_BASE}/plans/${state.currentPlan.id}`);
            const fullPlan = await planRes.json();
            state.tasks = fullPlan.tasks;

            // Render plan header details
            const planTitleEl = document.getElementById('plan-title');
            if (planTitleEl) planTitleEl.innerText = fullPlan.title;
            document.getElementById('plan-description').innerText = fullPlan.description || 'Không có mô tả.';
            document.getElementById('plan-target').innerText = fullPlan.target || 'Chưa thiết lập';
            
            const startDate = fullPlan.start_date ? new Date(fullPlan.start_date) : new Date();
            document.getElementById('plan-start-date').innerText = startDate.toLocaleDateString('vi-VN');

            // Render overall progress
            const completedCount = state.tasks.filter(t => t.status === 'completed').length;
            const totalCount = state.tasks.length;
            const progressPercent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;
            
            document.getElementById('overall-progress-text').innerText = `${progressPercent}%`;
            
            const ringCircle = document.getElementById('overall-progress-ring');
            const circumference = 2 * Math.PI * 42;
            ringCircle.style.strokeDashoffset = circumference - (progressPercent / 100) * circumference;

            // Group tasks by week (or default to Week 1 if empty)
            const tasksByWeek = {};
            state.tasks.forEach(task => {
                const weekNum = task.week_number || 1;
                if (!tasksByWeek[weekNum]) tasksByWeek[weekNum] = [];
                tasksByWeek[weekNum].push(task);
            });

            // Ensure we show at least Week 1 to let the user add tasks
            if (Object.keys(tasksByWeek).length === 0) {
                tasksByWeek[1] = [];
            }

            container.innerHTML = '';
            
            Object.keys(tasksByWeek).sort((a, b) => a - b).forEach(weekNum => {
                const weekTasks = tasksByWeek[weekNum].sort((a, b) => {
                    if (a.day_number !== b.day_number) {
                        return a.day_number - b.day_number;
                    }
                    if (a.is_additional !== b.is_additional) {
                        return a.is_additional ? 1 : -1;
                    }
                    return (a.order_index || 0) - (b.order_index || 0);
                });
                const weekCompleted = weekTasks.filter(t => t.status === 'completed').length;
                const weekTotal = weekTasks.length;
                const weekPercent = weekTotal > 0 ? Math.round((weekCompleted / weekTotal) * 100) : 0;
                
                // Get date range for the week
                const dates = weekTasks
                    .map(t => t.scheduled_date)
                    .filter(Boolean)
                    .sort();
                let dateRangeStr = '';
                if (dates.length > 0) {
                    const minDate = formatFullDate(dates[0]);
                    const maxDate = formatFullDate(dates[dates.length - 1]);
                    dateRangeStr = ` (${minDate} &rarr; ${maxDate})`;
                }

                const weekCard = document.createElement('div');
                // Open first week by default
                weekCard.className = `glass-card week-card ${weekNum == 1 ? 'open' : ''}`;
                weekCard.innerHTML = `
                    <div class="week-header" data-week="${weekNum}">
                        <div class="week-title-area">
                            <span class="week-chevron"><i class="fa-solid fa-chevron-down"></i></span>
                            <h3>Tuần ${weekNum == 5 ? 'Cuối (Thực chiến)' : weekNum}<span class="week-dates-sub">${dateRangeStr}</span></h3>
                        </div>
                        <span class="week-progress-text">${weekCompleted}/${weekTotal} hoàn thành (${weekPercent}%)</span>
                    </div>
                    <div class="week-content">
                        <div class="days-grid" id="days-grid-week-${weekNum}">
                            ${weekTasks.map(task => {
                                const isCompleted = task.status === 'completed';
                                const cat = getTaskCategory(task.title);
                                return `
                                    <div class="day-card ${isCompleted ? 'completed' : ''} ${task.is_additional ? 'additional' : ''}" data-id="${task.id}">
                                        <div class="day-card-top">
                                            <div class="day-number-area">
                                                <span class="day-number">Ngày ${task.day_number}${task.is_additional ? ' (bổ sung)' : ''}</span>
                                                ${task.scheduled_date ? `<div class="day-date">${formatFullDate(task.scheduled_date)}</div>` : ''}
                                            </div>
                                            <span class="day-status-indicator">
                                                <i class="${isCompleted ? 'fa-solid fa-circle-check text-success' : 'fa-regular fa-circle text-muted'}"></i>
                                            </span>
                                        </div>
                                        <div class="day-title">${task.title}</div>
                                        <div class="day-card-bottom">
                                            <span class="badge ${cat.class}">${cat.label}</span>
                                            <span class="day-time">${task.time_slot || '21:00'}</span>
                                        </div>
                                    </div>
                                `;
                            }).join('')}
                        </div>
                    </div>
                `;

                // Toggle accordion
                weekCard.querySelector('.week-header').addEventListener('click', () => {
                    weekCard.classList.toggle('open');
                });

                // Attach click on day cards
                weekCard.querySelectorAll('.day-card').forEach(dayCard => {
                    dayCard.addEventListener('click', () => {
                        const taskId = dayCard.getAttribute('data-id');
                        if (!taskId) return; // Bỏ qua nếu là thẻ placeholder thêm ngày học
                        const task = state.tasks.find(t => String(t.id).toLowerCase() === String(taskId).toLowerCase());
                        if (task) {
                            openTaskModal(task);
                        } else {
                            console.error('Không tìm thấy bài học cho ID:', taskId);
                        }
                    });
                });

                // Render "Thêm ngày học" dotted card placeholder
                const daysGrid = weekCard.querySelector(`#days-grid-week-${weekNum}`);
                const addDayCard = document.createElement('div');
                addDayCard.className = 'day-card add-day-card-placeholder';
                addDayCard.innerHTML = `
                    <div class="text-center py-4 text-secondary">
                        <i class="fa-solid fa-circle-plus fa-2x mb-2" style="color: var(--accent-purple);"></i>
                        <div>Thêm ngày học</div>
                    </div>
                `;
                addDayCard.onclick = (e) => {
                    e.stopPropagation();
                    openTaskModalForCreation(parseInt(weekNum));
                };
                daysGrid.appendChild(addDayCard);

                container.appendChild(weekCard);
            });

            // Append a final "Thêm tuần mới" button to let plans grow beyond 5 weeks
            const nextWeekNum = Object.keys(tasksByWeek).length + 1;
            const addWeekBtn = document.createElement('button');
            addWeekBtn.className = 'btn btn-secondary w-100 mt-2 py-3';
            addWeekBtn.innerHTML = `<i class="fa-solid fa-folder-plus"></i> Thêm tuần học mới (Tuần ${nextWeekNum})`;
            addWeekBtn.onclick = () => {
                openTaskModalForCreation(nextWeekNum);
            };
            container.appendChild(addWeekBtn);

        } catch (err) {
            console.error('Error loading planner:', err);
            container.innerHTML = `<div class="text-center py-5 text-danger">Lỗi tải lộ trình học. Vui lòng thử lại.</div>`;
        }
    };

    // ==========================================
    // 5. TASK DETAILS & TASK EDIT MODAL LOGIC
    // ==========================================
    const openTaskModal = (task) => {
        state.activeTask = task;
        
        // Show View Mode, Hide Edit Mode
        document.getElementById('modal-task-view-mode').classList.remove('hidden');
        document.getElementById('modal-task-edit-mode').classList.add('hidden');

        // Toggle footer buttons
        document.getElementById('btn-modal-complete-task').classList.remove('hidden');
        document.getElementById('btn-modal-edit-task').classList.remove('hidden');
        document.getElementById('btn-modal-save-task').classList.add('hidden');
        document.getElementById('btn-modal-edit-cancel').classList.add('hidden');
        document.getElementById('btn-modal-delete-task').classList.add('hidden');

        const modal = document.getElementById('task-details-modal');
        const modalTitle = document.getElementById('modal-task-title');
        const modalStatus = document.getElementById('modal-task-status-badge');
        const modalDesc = document.getElementById('modal-task-description');
        const subtasksView = document.getElementById('modal-task-subtasks-view');
        const completeBtn = document.getElementById('btn-modal-complete-task');

        if (task.scheduled_date) {
            modalTitle.innerText = `${task.title} (${formatFullDate(task.scheduled_date)})`;
        } else {
            modalTitle.innerText = task.title;
        }
        
        const isCompleted = task.status === 'completed';
        if (isCompleted) {
            modalStatus.innerText = 'ĐÃ HOÀN THÀNH';
            modalStatus.className = 'badge green';
            completeBtn.innerHTML = '<i class="fa-solid fa-rotate-left"></i> Đặt lại chưa hoàn thành';
            completeBtn.className = 'btn btn-secondary';
        } else {
            modalStatus.innerText = 'CHƯA HOÀN THÀNH';
            modalStatus.className = 'badge orange';
            completeBtn.innerHTML = '<i class="fa-solid fa-check"></i> Đánh dấu hoàn thành';
            completeBtn.className = 'btn btn-success btn-glow';
        }

        // Render subtasks timeline or fallback to markdown
        let subTasks = null;
        if (task.description && (task.description.startsWith('[') || task.description.startsWith('{'))) {
            try {
                subTasks = JSON.parse(task.description);
            } catch (e) {
                subTasks = null;
            }
        }

        if (Array.isArray(subTasks)) {
            modalDesc.classList.add('hidden');
            subtasksView.classList.remove('hidden');
            
            let startTimeStr = '21:00';
            if (task.time_slot) {
                const parts = task.time_slot.split('-');
                if (parts.length > 0 && parts[0].includes(':')) {
                    startTimeStr = parts[0].trim();
                }
            }
            let currentMinutes = parseTimeToMinutes(startTimeStr);
            const now = new Date();
            const currentSystemMinutes = now.getHours() * 60 + now.getMinutes();

            subtasksView.innerHTML = subTasks.map((sub, index) => {
                const duration = parseInt(sub.duration) || 0;
                const startFormatted = formatMinutesToTime(currentMinutes);
                const endFormatted = formatMinutesToTime(currentMinutes + duration);
                const isActive = (currentSystemMinutes >= currentMinutes && currentSystemMinutes < currentMinutes + duration);
                currentMinutes += duration;

                return `
                    <div class="subtask-view-item ${isActive ? 'active' : ''}">
                        <div class="subtask-view-time d-flex align-items-center justify-content-between">
                            <span>${startFormatted} - ${endFormatted} (${duration} phút)</span>
                        </div>
                        <div class="subtask-view-title">${sub.title || `Nhiệm vụ ${index + 1}`}</div>
                        <div class="subtask-view-content">${formatMarkdownToHTML(sub.content || '')}</div>
                    </div>
                `;
            }).join('');
        } else {
            modalDesc.classList.remove('hidden');
            subtasksView.classList.add('hidden');
            modalDesc.innerHTML = formatMarkdownToHTML(task.description || '*Chưa có chi tiết bài học hôm nay.*');
        }
        
        // Complete btn event
        completeBtn.onclick = async () => {
            await toggleTaskStatus(task.id);
            modal.classList.remove('active');
        };

        modal.classList.add('active');
    };

    // Open Task Modal to create a new task in a specific week
    const openTaskModalForCreation = (weekNumber) => {
        state.activeTask = null; // null indicates creation mode

        const modal = document.getElementById('task-details-modal');
        
        // Hide View Mode, Show Edit Mode
        document.getElementById('modal-task-view-mode').classList.add('hidden');
        document.getElementById('modal-task-edit-mode').classList.remove('hidden');

        // Buttons
        document.getElementById('btn-modal-complete-task').classList.add('hidden');
        document.getElementById('btn-modal-edit-task').classList.add('hidden');
        document.getElementById('btn-modal-save-task').classList.remove('hidden');
        document.getElementById('btn-modal-edit-cancel').classList.remove('hidden');
        document.getElementById('btn-modal-delete-task').classList.add('hidden'); // Cannot delete unsaved task

        // Reset inputs
        document.getElementById('modal-task-title').innerText = 'Thêm ngày học mới';
        document.getElementById('edit-task-title').value = `Tuần ${weekNumber} - Ngày mới`;
        document.getElementById('edit-task-time').value = '21:00 - 24:00';
        document.getElementById('edit-task-is-additional').checked = false;
        
        const additionalContainer = document.getElementById('edit-task-is-additional-container');
        if (additionalContainer) {
            additionalContainer.classList.remove('hidden');
        }
        
        // Calculate default day number (count of tasks + 1)
        const nextDayNum = state.tasks.length + 1;
        document.getElementById('edit-task-day-num').value = nextDayNum;
        
        // Reset subtasks editor for creation mode
        const subtasksList = document.getElementById('edit-task-subtasks-list');
        if (subtasksList) {
            subtasksList.innerHTML = '';
            addSubtaskEditRow('Nhiệm vụ 1', 60, '- Học ngữ pháp ...\n- Làm bài tập ...');
        }
        
        // Store target week in temporary attr
        modal.setAttribute('data-target-week', weekNumber);

        modal.classList.add('active');
    };

    const setupTaskEditEvents = () => {
        const modal = document.getElementById('task-details-modal');
        const editBtn = document.getElementById('btn-modal-edit-task');
        const cancelBtn = document.getElementById('btn-modal-edit-cancel');
        const saveBtn = document.getElementById('btn-modal-save-task');
        const deleteBtn = document.getElementById('btn-modal-delete-task');
        const addSubtaskBtn = document.getElementById('btn-modal-add-subtask');
        
        // Add subtask button binding
        if (addSubtaskBtn) {
            addSubtaskBtn.onclick = () => {
                addSubtaskEditRow('', 30, '');
            };
        }

        // Enter edit mode
        editBtn.addEventListener('click', () => {
            if (!state.activeTask) return;

            document.getElementById('modal-task-view-mode').classList.add('hidden');
            document.getElementById('modal-task-edit-mode').classList.remove('hidden');

            // Toggle buttons
            document.getElementById('btn-modal-complete-task').classList.add('hidden');
            editBtn.classList.add('hidden');
            saveBtn.classList.remove('hidden');
            cancelBtn.classList.remove('hidden');
            deleteBtn.classList.remove('hidden'); // allow deleting existing task

            // Fill inputs
            document.getElementById('edit-task-title').value = state.activeTask.title;
            document.getElementById('edit-task-time').value = state.activeTask.time_slot || '21:00 - 24:00';
            document.getElementById('edit-task-day-num').value = state.activeTask.day_number || 1;
            document.getElementById('edit-task-is-additional').checked = state.activeTask.is_additional || false;
            
            const additionalContainer = document.getElementById('edit-task-is-additional-container');
            if (additionalContainer) {
                if (state.activeTask.is_additional) {
                    additionalContainer.classList.remove('hidden');
                } else {
                    additionalContainer.classList.add('hidden');
                }
            }
            
            // Fill subtasks list
            const subtasksList = document.getElementById('edit-task-subtasks-list');
            subtasksList.innerHTML = '';
            
            let subTasks = null;
            if (state.activeTask.description && (state.activeTask.description.startsWith('[') || state.activeTask.description.startsWith('{'))) {
                try {
                    subTasks = JSON.parse(state.activeTask.description);
                } catch(e) {
                    subTasks = null;
                }
            }

            if (!Array.isArray(subTasks)) {
                // If it is plain text, convert to a single default subtask row
                subTasks = [{
                    title: 'Nhiệm vụ chính',
                    duration: 180,
                    content: state.activeTask.description || ''
                }];
            }

            subTasks.forEach(sub => {
                addSubtaskEditRow(sub.title, sub.duration, sub.content);
            });
        });

        // Cancel editing
        cancelBtn.addEventListener('click', () => {
            if (state.activeTask) {
                // Return to view mode
                openTaskModal(state.activeTask);
            } else {
                // Close modal if it was creation
                modal.classList.remove('active');
            }
        });

        // Save task action
        saveBtn.addEventListener('click', async () => {
            const titleVal = document.getElementById('edit-task-title').value.trim();
            const timeVal = document.getElementById('edit-task-time').value.trim();
            const dayVal = parseInt(document.getElementById('edit-task-day-num').value);

            if (!titleVal) {
                alert('Vui lòng nhập tiêu đề ngày học.');
                return;
            }

            // Collect sub-tasks
            const subtaskRows = document.querySelectorAll('.subtask-edit-row');
            const subTasks = [];
            subtaskRows.forEach(row => {
                const subTitle = row.querySelector('.subtask-title').value.trim();
                const subDuration = parseInt(row.querySelector('.subtask-duration').value) || 0;
                const subContent = row.querySelector('.subtask-content').value.trim();

                if (subTitle && subDuration) {
                    subTasks.push({ 
                        title: subTitle, 
                        duration: subDuration, 
                        content: subContent
                    });
                }
            });
            const descVal = JSON.stringify(subTasks);

            const startDateStr = (state.currentPlan && state.currentPlan.start_date) || new Date().toISOString().split('T')[0];
            const calculatedDate = new Date(new Date(startDateStr).getTime() + (dayVal - 1) * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

            const isAdditionalTaskVal = document.getElementById('edit-task-is-additional').checked;

            const payload = {
                title: titleVal,
                time_slot: timeVal || null,
                day_number: dayVal || 1,
                description: descVal || null,
                status: state.activeTask ? state.activeTask.status : 'pending',
                scheduled_date: calculatedDate,
                is_additional: isAdditionalTaskVal
            };

            try {
                let res;
                if (state.activeTask) {
                    // Update task
                    res = await window.Auth.fetchAuth(`${API_BASE}/plans/tasks/${state.activeTask.id}`, {
                        method: 'PUT',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(payload)
                    });
                } else {
                    // Create task
                    const weekNumber = parseInt(modal.getAttribute('data-target-week')) || 1;
                    const createPayload = {
                        ...payload,
                        week_number: weekNumber
                    };
                    res = await window.Auth.fetchAuth(`${API_BASE}/plans/${state.currentPlan.id}/tasks`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(createPayload)
                    });
                }

                if (res.ok) {
                    showCustomToast(state.activeTask ? 'Đã lưu thay đổi tác vụ.' : 'Đã thêm ngày học mới thành công!');
                    modal.classList.remove('active');
                    loadPlannerData();
                }
            } catch (err) {
                console.error('Error saving task:', err);
            }
        });

        // Delete task action
        deleteBtn.addEventListener('click', async () => {
            if (!state.activeTask) return;
            if (confirm(`Bạn có chắc chắn muốn xóa vĩnh viễn ngày học "${state.activeTask.title}"?`)) {
                try {
                    const res = await window.Auth.fetchAuth(`${API_BASE}/plans/tasks/${state.activeTask.id}`, {
                        method: 'DELETE'
                    });
                    if (res.ok) {
                        showCustomToast('Đã xóa ngày học.');
                        modal.classList.remove('active');
                        loadPlannerData();
                    }
                } catch (err) {
                    console.error('Error deleting task:', err);
                }
            }
        });
    };

    // ==========================================
    // 6. VOCABULARY SMART NOTEBOOK LOGIC
    // ==========================================
    const escapeHTML = (str) => {
        if (!str) return '';
        return str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");
    };

    const loadVocabTopics = async () => {
        try {
            const res = await window.Auth.fetchAuth(`${API_BASE}/vocab/topics`);
            if (res.ok) {
                const topics = await res.json();
                
                // 1. Populate the filter dropdown
                const filterSelect = document.getElementById('vocab-filter-topic');
                if (filterSelect) {
                    const currentFilterValue = filterSelect.value;
                    filterSelect.innerHTML = `<option value="">Tất cả chủ đề</option>` + 
                        topics.map(t => `<option value="${escapeHTML(t)}">${escapeHTML(t)}</option>`).join('');
                    filterSelect.value = currentFilterValue;
                }

                // 2. Populate the add-vocab form dropdown
                const formSelect = document.getElementById('vocab-topic');
                if (formSelect) {
                    const currentFormValue = formSelect.value;
                    formSelect.innerHTML = `<option value="">Chọn chủ đề</option>` +
                        topics.map(t => `<option value="${escapeHTML(t)}">${escapeHTML(t)}</option>`).join('') +
                        `<option value="__new__">+ Thêm chủ đề mới...</option>`;
                    
                    if (topics.includes(currentFormValue) || currentFormValue === '__new__') {
                        formSelect.value = currentFormValue;
                    } else {
                        formSelect.value = '';
                    }
                }
            }
        } catch (err) {
            console.error('Error loading topics:', err);
        }
    };

    const loadVocabData = async () => {
        const grid = document.getElementById('vocab-cards-grid');
        grid.innerHTML = `
            <div class="loading-state py-5 text-center w-100">
                <i class="fa-solid fa-circle-notch fa-spin fa-2x"></i>
                <p class="mt-2">Đang tải thẻ từ vựng...</p>
            </div>
        `;

        try {
            const search = document.getElementById('vocab-search-input').value;
            const status = document.getElementById('vocab-filter-status').value;
            const dateVal = document.getElementById('vocab-filter-date').value;
            const topic = document.getElementById('vocab-filter-topic').value;
            
            let url = `${API_BASE}/vocab/`;
            const params = [];
            if (search) params.push(`search=${encodeURIComponent(search)}`);
            if (status) params.push(`status=${encodeURIComponent(status)}`);
            if (dateVal) params.push(`created_date=${encodeURIComponent(dateVal)}`);
            if (topic) params.push(`topic=${encodeURIComponent(topic)}`);
            if (params.length > 0) url += `?${params.join('&')}`;

            const res = await window.Auth.fetchAuth(url);
            state.vocabularies = await res.json();

            if (state.vocabSelectionMode) {
                grid.classList.add('selection-mode');
            } else {
                grid.classList.remove('selection-mode');
            }

            if (state.vocabularies.length === 0) {
                grid.innerHTML = `<div class="text-center py-5 w-100 text-secondary">Không tìm thấy từ vựng nào. Hãy thêm từ vựng mới hoặc xóa bộ lọc.</div>`;
                updateBulkActionsBar();
                return;
            }

            grid.innerHTML = state.vocabularies.map(vocab => {
                const statusText = vocab.status === 'mastered' ? 'Đã thuộc' : 'Đang học';
                const isChecked = state.selectedVocabIds.includes(vocab.id);
                
                // Build word family pills
                let wfPills = '';
                if (vocab.word_family && Array.isArray(vocab.word_family)) {
                    wfPills = vocab.word_family.map(wf => `
                        <span class="wf-pill" title="${wf.meaning}">${wf.word} (${wf.pos || 'n'})</span>
                    `).join('');
                }

                // Front card image
                const imgTag = vocab.illustration_url ? 
                    `<div style="width: 100%; height: 80px; border-radius: var(--radius-sm); background-image: url('${vocab.illustration_url}'); background-size: cover; background-position: center; margin-top: 10px;"></div>` : '';

                return `
                    <div class="vocab-card" data-id="${vocab.id}">
                        <div class="vocab-card-inner">
                            <!-- FRONT OF CARD -->
                            <div class="vocab-card-front">
                                <div class="vocab-meta-top" onclick="event.stopPropagation();">
                                    <div class="d-flex align-items-center gap-2">
                                        <input type="checkbox" class="vocab-select-checkbox" data-id="${vocab.id}" ${isChecked ? 'checked' : ''} style="width: 16px; height: 16px; cursor: pointer;">
                                        <span class="badge purple">${vocab.part_of_speech || 'n'}</span>
                                        ${vocab.topic ? `<span class="badge cyan-badge" title="Chủ đề: ${escapeHTML(vocab.topic)}">${escapeHTML(vocab.topic)}</span>` : ''}
                                    </div>
                                    <span class="badge ${vocab.status === 'mastered' ? 'green' : 'orange'}">${statusText}</span>
                                </div>
                                <div class="text-center" style="flex: 1; display: flex; flex-direction: column; justify-content: center; align-items: center;">
                                    <h2 class="vocab-word-title" style="margin-top: 0;">${vocab.word}</h2>
                                    <button class="btn-voice speak-word-btn" data-word="${vocab.word}" onclick="event.stopPropagation();"><i class="fa-solid fa-volume-high"></i></button>
                                    ${imgTag}
                                </div>
                                <div class="vocab-card-front-bottom">
                                    <span class="srs-status-text">Ngày lưu: ${new Date(vocab.created_at).toLocaleDateString('vi-VN')}</span>
                                    <span class="btn-flip-hint"><i class="fa-solid fa-rotate"></i> Xem nghĩa</span>
                                </div>
                            </div>
                            <!-- BACK OF CARD -->
                            <div class="vocab-card-back">
                                <div>
                                    <h3 class="vocab-meaning-title">${vocab.meaning}</h3>
                                    ${vocab.context_sentence ? `
                                        <div class="vocab-wf-title">Ngữ cảnh:</div>
                                        <p class="vocab-context-text">"${vocab.context_sentence}"</p>
                                        <p class="vocab-context-translation">${vocab.context_meaning || ''}</p>
                                    ` : ''}
                                    
                                    ${wfPills ? `
                                        <div class="vocab-wf-title">Word Family:</div>
                                        <div class="vocab-wf-pills">${wfPills}</div>
                                    ` : ''}
                                </div>
                                <div class="vocab-card-front-bottom" onclick="event.stopPropagation();">
                                    <button class="btn btn-danger btn-sm delete-vocab-btn" data-id="${vocab.id}"><i class="fa-regular fa-trash-can"></i> Xóa</button>
                                    <button class="btn ${vocab.status === 'mastered' ? 'btn-warning text-dark' : 'btn-success'} btn-sm toggle-status-btn" data-id="${vocab.id}" data-status="${vocab.status}">
                                        <i class="${vocab.status === 'mastered' ? 'fa-solid fa-rotate-left' : 'fa-solid fa-check'}"></i> 
                                        ${vocab.status === 'mastered' ? 'Học lại' : 'Đã thuộc'}
                                    </button>
                                    <span class="btn-flip-hint" style="cursor: pointer;" onclick="const card=this.closest('.vocab-card'); if(card) card.classList.toggle('flipped');"><i class="fa-solid fa-rotate"></i> Xem từ</span>
                                </div>
                            </div>
                        </div>
                    </div>
                `;
            }).join('');

            // Card flipping
            grid.querySelectorAll('.vocab-card').forEach(card => {
                card.addEventListener('click', () => {
                    card.classList.toggle('flipped');
                });
            });

            // TTS speak buttons
            grid.querySelectorAll('.speak-word-btn').forEach(btn => {
                btn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    speakEnglishWord(btn.getAttribute('data-word'));
                });
            });

            // Delete buttons
            grid.querySelectorAll('.delete-vocab-btn').forEach(btn => {
                btn.addEventListener('click', async (e) => {
                    e.stopPropagation();
                    const vocabId = btn.getAttribute('data-id');
                    if (confirm('Bạn có chắc chắn muốn xóa từ vựng này khỏi sổ tay không?')) {
                        await deleteVocab(vocabId);
                    }
                });
            });

            // Checkbox changes
            grid.querySelectorAll('.vocab-select-checkbox').forEach(cb => {
                cb.addEventListener('change', () => {
                    const id = cb.getAttribute('data-id');
                    if (cb.checked) {
                        if (!state.selectedVocabIds.includes(id)) {
                            state.selectedVocabIds.push(id);
                        }
                    } else {
                        state.selectedVocabIds = state.selectedVocabIds.filter(x => x !== id);
                    }
                    updateBulkActionsBar();
                });
            });

            // Toggle status buttons on card back
            grid.querySelectorAll('.toggle-status-btn').forEach(btn => {
                btn.addEventListener('click', async (e) => {
                    e.stopPropagation();
                    const id = btn.getAttribute('data-id');
                    const currentStatus = btn.getAttribute('data-status');
                    const targetStatus = currentStatus === 'mastered' ? 'learning' : 'mastered';
                    
                    try {
                        const res = await window.Auth.fetchAuth(`${API_BASE}/vocab/bulk-status`, {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ ids: [id], status: targetStatus })
                        });
                        if (res.ok) {
                            showCustomToast(targetStatus === 'mastered' ? 'Đã đánh dấu từ vựng đã học! 🎉' : 'Đã đánh dấu từ vựng cần học lại.');
                            loadVocabData();
                        }
                    } catch (err) {
                        console.error('Error toggling status:', err);
                    }
                });
            });

            updateBulkActionsBar();

        } catch (err) {
            console.error('Error loading vocab deck:', err);
            grid.innerHTML = `<div class="text-center py-5 text-danger">Lỗi tải danh sách từ vựng.</div>`;
        }
    };

    const deleteVocab = async (vocabId) => {
        try {
            const res = await window.Auth.fetchAuth(`${API_BASE}/vocab/${vocabId}`, {
                method: 'DELETE'
            });
            if (res.ok) {
                showCustomToast('Đã xóa từ vựng khỏi sổ tay.');
                loadVocabData();
            }
        } catch (err) {
            console.error('Error deleting vocab:', err);
        }
    };

    const speakEnglishWord = (word) => {
        if ('speechSynthesis' in window) {
            const utterance = new SpeechSynthesisUtterance(word);
            utterance.lang = 'en-US';
            utterance.rate = 0.85;
            window.speechSynthesis.speak(utterance);
        } else {
            console.warn('Text-to-speech not supported.');
        }
    };

    // Filter event listeners
    document.getElementById('vocab-search-input').addEventListener('input', debounce(loadVocabData, 400));
    document.getElementById('vocab-filter-status').addEventListener('change', loadVocabData);
    document.getElementById('vocab-filter-date').addEventListener('change', loadVocabData);
    document.getElementById('vocab-filter-topic').addEventListener('change', loadVocabData);

    const updateBulkActionsBar = () => {
        const bulkBar = document.getElementById('vocab-bulk-bar');
        const selectedCountEl = document.getElementById('vocab-selected-count');
        const selectAllCheckbox = document.getElementById('vocab-select-all');
        
        if (!bulkBar || !selectedCountEl || !selectAllCheckbox) return;

        const count = state.selectedVocabIds.length;
        selectedCountEl.innerText = `Đã chọn ${count} từ`;

        if (state.vocabSelectionMode) {
            bulkBar.classList.remove('hidden');
        } else {
            bulkBar.classList.add('hidden');
        }

        // Check if all visible items are selected
        const visibleCheckboxes = document.querySelectorAll('.vocab-select-checkbox');
        if (visibleCheckboxes.length > 0) {
            const allChecked = Array.from(visibleCheckboxes).every(cb => cb.checked);
            selectAllCheckbox.checked = allChecked;
        } else {
            selectAllCheckbox.checked = false;
        }
    };

    // Selection mode buttons listeners
    document.getElementById('btn-toggle-select-mode').addEventListener('click', () => {
        state.vocabSelectionMode = true;
        loadVocabData();
    });

    document.getElementById('btn-cancel-select').addEventListener('click', () => {
        state.vocabSelectionMode = false;
        state.selectedVocabIds = [];
        const selectAll = document.getElementById('vocab-select-all');
        if (selectAll) selectAll.checked = false;
        loadVocabData();
    });

    // Bulk action event handlers
    document.getElementById('vocab-select-all').addEventListener('change', (e) => {
        const checked = e.target.checked;
        const visibleCheckboxes = document.querySelectorAll('.vocab-select-checkbox');
        
        visibleCheckboxes.forEach(cb => {
            cb.checked = checked;
            const id = cb.getAttribute('data-id');
            if (checked) {
                if (!state.selectedVocabIds.includes(id)) {
                    state.selectedVocabIds.push(id);
                }
            } else {
                state.selectedVocabIds = state.selectedVocabIds.filter(x => x !== id);
            }
        });
        updateBulkActionsBar();
    });

    document.getElementById('btn-learn-selected').addEventListener('click', () => {
        if (state.selectedVocabIds.length === 0) {
            alert('Vui lòng chọn ít nhất 1 từ để học.');
            return;
        }
        
        // Find matching vocabulary objects
        const selectedVocabs = state.vocabularies.filter(v => state.selectedVocabIds.includes(v.id));
        if (selectedVocabs.length === 0) return;

        state.quiz.deck = selectedVocabs;
        state.quiz.currentIndex = 0;
        state.quiz.answers = [];

        // Clear selection and exit selection mode
        state.vocabSelectionMode = false;
        state.selectedVocabIds = [];
        updateBulkActionsBar();
        // Uncheck all checkboxes visually
        document.querySelectorAll('.vocab-select-checkbox').forEach(cb => cb.checked = false);
        const selectAll = document.getElementById('vocab-select-all');
        if (selectAll) selectAll.checked = false;

        // Switch to quiz tab
        switchSubtab('vocab-quiz');
        
        // Hide start screen and show game screen
        document.getElementById('quiz-start-screen').classList.add('hidden');
        document.getElementById('quiz-game-screen').classList.remove('hidden');
        document.getElementById('quiz-end-screen').classList.add('hidden');
        
        loadQuizCard();
    });

    document.getElementById('btn-mark-selected-mastered').addEventListener('click', async () => {
        if (state.selectedVocabIds.length === 0) return;
        
        try {
            const res = await window.Auth.fetchAuth(`${API_BASE}/vocab/bulk-status`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ ids: state.selectedVocabIds, status: 'mastered' })
            });
            if (res.ok) {
                showCustomToast('Đã đánh dấu các từ đã chọn là đã học! 🎉');
                state.vocabSelectionMode = false;
                state.selectedVocabIds = [];
                updateBulkActionsBar();
                loadVocabData();
            }
        } catch (err) {
            console.error('Error marking selected mastered:', err);
        }
    });

    document.getElementById('btn-mark-selected-learning').addEventListener('click', async () => {
        if (state.selectedVocabIds.length === 0) return;
        
        try {
            const res = await window.Auth.fetchAuth(`${API_BASE}/vocab/bulk-status`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ ids: state.selectedVocabIds, status: 'learning' })
            });
            if (res.ok) {
                showCustomToast('Đã đánh dấu các từ đã chọn là cần học lại.');
                state.vocabSelectionMode = false;
                state.selectedVocabIds = [];
                updateBulkActionsBar();
                loadVocabData();
            }
        } catch (err) {
            console.error('Error marking selected learning:', err);
        }
    });

    // ==========================================
    // 7. ADD VOCABULARY FORM LOGIC
    // ==========================================
    document.getElementById('btn-add-wf-row').addEventListener('click', () => {
        const container = document.getElementById('word-family-items');
        const row = document.createElement('div');
        row.className = 'word-family-row';
        row.innerHTML = `
            <input type="text" placeholder="Từ" class="form-control wf-word">
            <select class="form-control wf-pos">
                <option value="n">n</option>
                <option value="v">v</option>
                <option value="adj">adj</option>
                <option value="adv">adv</option>
            </select>
            <input type="text" placeholder="Nghĩa" class="form-control wf-meaning">
            <button type="button" class="btn-remove-wf" onclick="this.parentElement.remove()"><i class="fa-solid fa-trash"></i></button>
        `;
        container.appendChild(row);
    });

    document.getElementById('btn-fetch-unsplash').addEventListener('click', () => {
        const wordInput = document.getElementById('vocab-word').value.trim();
        const illustrationInput = document.getElementById('vocab-illustration');
        
        if (!wordInput) {
            alert('Vui lòng nhập từ tiếng Anh trước khi tìm ảnh minh họa.');
            return;
        }

        // Generate dynamic search images from Unsplash
        const randomSearchUrl = `https://images.unsplash.com/photo-1513542789411-b6a5d4f31634?w=500&q=${encodeURIComponent(wordInput)}`;
        illustrationInput.value = randomSearchUrl;
        
        showCustomToast(`Đã tự động tạo hình ảnh gợi ý cho từ "${wordInput}"`);
    });

    // Toggle new topic input in add-vocab form
    const vocabTopicSelect = document.getElementById('vocab-topic');
    if (vocabTopicSelect) {
        vocabTopicSelect.addEventListener('change', function() {
            const newTopicInput = document.getElementById('vocab-new-topic');
            if (newTopicInput) {
                if (this.value === '__new__') {
                    newTopicInput.classList.remove('hidden');
                    newTopicInput.setAttribute('required', 'true');
                    newTopicInput.focus();
                } else {
                    newTopicInput.classList.add('hidden');
                    newTopicInput.removeAttribute('required');
                    newTopicInput.value = '';
                }
            }
        });
    }

    document.getElementById('add-vocab-form').addEventListener('submit', async (e) => {
        e.preventDefault();

        const word = document.getElementById('vocab-word').value.trim();
        const pos = document.getElementById('vocab-pos').value;
        const meaning = document.getElementById('vocab-meaning').value.trim();
        const context = document.getElementById('vocab-context').value.trim();
        const contextMeaning = document.getElementById('vocab-context-meaning').value.trim();
        const illustration = document.getElementById('vocab-illustration').value.trim();
        const notes = document.getElementById('vocab-notes').value.trim();

        const topicSelect = document.getElementById('vocab-topic');
        let topic = null;
        if (topicSelect) {
            if (topicSelect.value === '__new__') {
                topic = document.getElementById('vocab-new-topic').value.trim() || null;
            } else {
                topic = topicSelect.value || null;
            }
        }

        const wordFamily = [];
        document.querySelectorAll('.word-family-row').forEach(row => {
            const wfW = row.querySelector('.wf-word').value.trim();
            const wfP = row.querySelector('.wf-pos').value;
            const wfM = row.querySelector('.wf-meaning').value.trim();
            if (wfW && wfM) {
                wordFamily.push({ word: wfW, pos: wfP, meaning: wfM });
            }
        });

        const vocabPayload = {
            word: word,
            part_of_speech: pos,
            meaning: meaning,
            context_sentence: context || null,
            context_meaning: contextMeaning || null,
            illustration_url: illustration || null,
            word_family: wordFamily.length > 0 ? wordFamily : null,
            notes: notes || null,
            topic: topic
        };

        try {
            const res = await window.Auth.fetchAuth(`${API_BASE}/vocab/`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(vocabPayload)
            });

            if (res.ok) {
                showCustomToast(`Đã lưu từ vựng "${word}" thành công! 🎉`);
                document.getElementById('add-vocab-form').reset();
                document.getElementById('word-family-items').innerHTML = ''; // Clear rows
                
                const newTopicInput = document.getElementById('vocab-new-topic');
                if (newTopicInput) {
                    newTopicInput.classList.add('hidden');
                    newTopicInput.removeAttribute('required');
                    newTopicInput.value = '';
                }

                loadVocabTopics();
                switchSubtab('vocab-deck');
            } else {
                const data = await res.json();
                alert(`Lỗi: ${data.detail || 'Không thể lưu từ vựng.'}`);
            }
        } catch (err) {
            console.error('Error saving vocabulary:', err);
        }
    });

    // ==========================================
    // 8. ANKI/SRS QUIZ GAME LOGIC
    // ==========================================
    const setupQuizScreen = async () => {
        const startScreen = document.getElementById('quiz-start-screen');
        const gameScreen = document.getElementById('quiz-game-screen');
        const endScreen = document.getElementById('quiz-end-screen');
        
        startScreen.classList.remove('hidden');
        gameScreen.classList.add('hidden');
        endScreen.classList.add('hidden');

        try {
            const vocabRes = await window.Auth.fetchAuth(`${API_BASE}/vocab/`);
            const allVocab = await vocabRes.json();
            
            const dueRes = await window.Auth.fetchAuth(`${API_BASE}/vocab/due`);
            const dueVocab = await dueRes.json();

            const unlearnedCount = dueVocab.length;
            const learnedCount = allVocab.length - unlearnedCount;
            document.getElementById('quiz-due-count').innerText = `${unlearnedCount} từ`;
            document.getElementById('quiz-learning-count').innerText = `${learnedCount} từ`;

            state.dueVocabularies = dueVocab;
            state.vocabularies = allVocab;
        } catch (err) {
            console.error('Error loading quiz screen:', err);
        }
    };

    document.getElementById('start-quiz-btn').addEventListener('click', () => {
        let deck = [...state.dueVocabularies];
        
        // If nothing is due, pull standard list of learning vocabulary (up to 10)
        if (deck.length === 0) {
            deck = state.vocabularies.slice(0, 10);
        }

        if (deck.length === 0) {
            alert('Sổ tay trống! Vui lòng thêm một vài từ vựng ở mục Thêm từ mới trước.');
            switchSubtab('vocab-add');
            return;
        }

        state.quiz.deck = deck;
        state.quiz.currentIndex = 0;
        state.quiz.answers = [];

        document.getElementById('quiz-start-screen').classList.add('hidden');
        document.getElementById('quiz-game-screen').classList.remove('hidden');
        
        loadQuizCard();
    });

    const loadQuizCard = () => {
        const currentIdx = state.quiz.currentIndex;
        const total = state.quiz.deck.length;
        const vocab = state.quiz.deck[currentIdx];

        document.getElementById('quiz-current-index').innerText = currentIdx + 1;
        document.getElementById('quiz-total-count').innerText = total;
        
        const percent = Math.round(((currentIdx + 1) / total) * 100);
        document.getElementById('quiz-progress-bar-fill').style.width = `${percent}%`;

        document.getElementById('quiz-meaning-input').value = '';
        document.getElementById('quiz-input-area').classList.remove('hidden');
        document.getElementById('quiz-result-area').classList.add('hidden');

        document.getElementById('quiz-pos').innerText = vocab.part_of_speech || 'n';
        document.getElementById('quiz-srs-level').innerText = vocab.status === 'mastered' ? 'Đã thuộc' : 'Đang học';
        document.getElementById('quiz-word').innerText = vocab.word;

        // Image
        const img = document.getElementById('quiz-image');
        if (vocab.illustration_url) {
            img.src = vocab.illustration_url;
            img.classList.remove('hidden');
        } else {
            img.src = '';
            img.classList.add('hidden');
        }

        // Context sentence
        const contextText = document.getElementById('quiz-context-sentence');
        const contextMeaning = document.getElementById('quiz-context-meaning');
        
        if (vocab.context_sentence) {
            contextText.innerHTML = blankWordInSentence(vocab.context_sentence, vocab.word);
            contextMeaning.innerText = vocab.context_meaning || '';
            contextMeaning.classList.add('hidden');
            contextText.parentElement.classList.remove('hidden');
        } else {
            contextText.parentElement.classList.add('hidden');
        }

        document.getElementById('quiz-voice-btn').onclick = () => {
            speakEnglishWord(vocab.word);
        };
    };

    const blankWordInSentence = (sentence, word) => {
        const regex = new RegExp(`\\b${word}\\b`, 'gi');
        return sentence.replace(regex, `<span class="word-blank">${word}</span>`);
    };

    document.getElementById('quiz-submit-answer-btn').addEventListener('click', checkQuizAnswer);
    document.getElementById('quiz-meaning-input').addEventListener('keypress', (e) => {
        if (e.key === 'Enter') checkQuizAnswer();
    });

    function checkQuizAnswer() {
        const inputVal = document.getElementById('quiz-meaning-input').value.trim().toLowerCase();
        const vocab = state.quiz.deck[state.quiz.currentIndex];
        
        if (!inputVal) {
            alert('Vui lòng ghi nghĩa tiếng Việt.');
            return;
        }

        document.getElementById('quiz-input-area').classList.add('hidden');
        document.getElementById('quiz-result-area').classList.remove('hidden');
        document.getElementById('quiz-context-meaning').classList.remove('hidden');

        // Simple substring matching logic
        const correctMeanings = vocab.meaning.toLowerCase().split(/[;,]/).map(m => m.trim());
        const isMatched = correctMeanings.some(m => inputVal.includes(m) || m.includes(inputVal));

        const resultMsg = document.getElementById('quiz-result-message');
        if (isMatched) {
            resultMsg.innerText = 'Chính xác! 🎉';
            resultMsg.className = 'result-message success';
            playSuccessSound();
        } else {
            resultMsg.innerText = 'Chưa chính xác!';
            resultMsg.className = 'result-message error';
        }

        document.getElementById('quiz-correct-meaning').innerText = vocab.meaning;
        
        // Word family
        const wfContainer = document.getElementById('quiz-word-family-reveal');
        const wfList = document.getElementById('quiz-word-family-list');
        if (vocab.word_family && Array.isArray(vocab.word_family) && vocab.word_family.length > 0) {
            wfContainer.classList.remove('hidden');
            wfList.innerHTML = vocab.word_family.map(wf => `
                <li><strong>${wf.word}</strong> (${wf.pos}): ${wf.meaning}</li>
            `).join('');
        } else {
            wfContainer.classList.add('hidden');
        }

        // Notes
        const notesContainer = document.getElementById('quiz-notes-reveal');
        const notesText = document.getElementById('quiz-notes');
        if (vocab.notes) {
            notesContainer.classList.remove('hidden');
            notesText.innerText = vocab.notes;
        } else {
            notesContainer.classList.add('hidden');
        }
    }

    document.getElementById('srs-remembered-btn').addEventListener('click', () => submitSrsReview(true));
    document.getElementById('srs-forgot-btn').addEventListener('click', () => submitSrsReview(false));

    const submitSrsReview = async (remembered) => {
        const vocab = state.quiz.deck[state.quiz.currentIndex];

        try {
            const res = await window.Auth.fetchAuth(`${API_BASE}/vocab/${vocab.id}/review`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ remembered: remembered })
            });

            if (res.ok) {
                state.quiz.currentIndex++;
                if (state.quiz.currentIndex < state.quiz.deck.length) {
                    loadQuizCard();
                } else {
                    showQuizEndScreen();
                }
            }
        } catch (err) {
            console.error('Error submitting review:', err);
        }
    };

    const showQuizEndScreen = () => {
        document.getElementById('quiz-game-screen').classList.add('hidden');
        const endScreen = document.getElementById('quiz-end-screen');
        endScreen.classList.remove('hidden');
        document.getElementById('quiz-completion-message').innerHTML = `
            Chúc mừng bạn đã hoàn thành học tập và ôn tập <strong>${state.quiz.deck.length} từ vựng</strong>!
        `;
    };

    document.getElementById('quiz-restart-btn').addEventListener('click', setupQuizScreen);
    document.getElementById('exit-quiz-btn').addEventListener('click', () => {
        if (confirm('Bạn có muốn dừng buổi học này lại không?')) {
            setupQuizScreen();
        }
    });

    // ==========================================
    // 9. REMINDERS & ALARMS SYSTEM
    // ==========================================
    const loadReminderSettings = async () => {
        const container = document.getElementById('reminders-list-container');
        container.innerHTML = `
            <div class="loading-state text-center py-3">
                <i class="fa-solid fa-circle-notch fa-spin"></i> Đang tải cấu hình nhắc nhở...
            </div>
        `;

        try {
            const res = await window.Auth.fetchAuth(`${API_BASE}/reminders/`);
            state.reminders = await res.json();

            if (state.reminders.length === 0) {
                container.innerHTML = `<div class="text-center py-3 text-secondary">Bạn chưa cài đặt lịch nhắc nhở nào.</div>`;
                return;
            }

            container.innerHTML = state.reminders.map(rem => `
                <div class="reminder-item" data-id="${rem.id}">
                    <div class="reminder-item-left">
                        <div class="reminder-bell-icon"><i class="fa-solid fa-bell"></i></div>
                        <div class="reminder-time-text">${rem.reminder_time}</div>
                        <div class="reminder-info">
                            <span class="reminder-title">${rem.title}</span>
                            <span class="reminder-days"><i class="fa-regular fa-calendar"></i> Hàng ngày (Thứ 2 - Chủ Nhật)</span>
                        </div>
                    </div>
                    <div class="reminder-item-right">
                        <label class="switch">
                            <input type="checkbox" ${rem.is_active ? 'checked' : ''} class="toggle-reminder-btn">
                            <span class="slider"></span>
                        </label>
                        <button class="btn-delete-reminder delete-reminder-btn" title="Xóa"><i class="fa-regular fa-trash-can"></i></button>
                    </div>
                </div>
            `).join('');

            // Toggles
            container.querySelectorAll('.toggle-reminder-btn').forEach(btn => {
                btn.addEventListener('change', async (e) => {
                    const remId = btn.closest('.reminder-item').getAttribute('data-id');
                    await updateReminderStatus(remId, e.target.checked);
                });
            });

            // Deletes
            container.querySelectorAll('.delete-reminder-btn').forEach(btn => {
                btn.addEventListener('click', async () => {
                    const remId = btn.closest('.reminder-item').getAttribute('data-id');
                    if (confirm('Bạn muốn xóa nhắc nhở học tập này chứ?')) {
                        await deleteReminder(remId);
                    }
                });
            });

        } catch (err) {
            console.error('Error loading reminders:', err);
            container.innerHTML = `<div class="text-center py-3 text-danger">Lỗi tải cấu hình.</div>`;
        }
    };

    const updateReminderStatus = async (remId, isActive) => {
        try {
            const res = await window.Auth.fetchAuth(`${API_BASE}/reminders/${remId}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ is_active: isActive })
            });
            if (res.ok) {
                showCustomToast(isActive ? 'Đã bật nhắc nhở học tập.' : 'Đã tắt nhắc nhở học tập.');
                checkGlobalReminderBadge();
            }
        } catch (err) {
            console.error('Error updating reminder:', err);
        }
    };

    const deleteReminder = async (remId) => {
        try {
            const res = await window.Auth.fetchAuth(`${API_BASE}/reminders/${remId}`, {
                method: 'DELETE'
            });
            if (res.ok) {
                showCustomToast('Đã xóa nhắc nhở thành công.');
                loadReminderSettings();
                checkGlobalReminderBadge();
            }
        } catch (err) {
            console.error('Error deleting reminder:', err);
        }
    };

    document.getElementById('add-reminder-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const title = document.getElementById('rem-title').value.trim();
        const time = document.getElementById('rem-time').value;
        const isActive = document.getElementById('rem-active').value === 'true';

        try {
            const res = await window.Auth.fetchAuth(`${API_BASE}/reminders/`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    title: title,
                    reminder_time: time,
                    is_active: isActive
                })
            });

            if (res.ok) {
                showCustomToast('Đã thêm nhắc nhở mới thành công! 🔔');
                document.getElementById('add-reminder-form').reset();
                loadReminderSettings();
                checkGlobalReminderBadge();
            }
        } catch (err) {
            console.error('Error adding reminder:', err);
        }
    });

    document.getElementById('btn-request-notification').addEventListener('click', () => {
        if ('Notification' in window) {
            Notification.requestPermission().then(permission => {
                if (permission === 'granted') {
                    showCustomToast('Cấp quyền thông báo thành công! Trình duyệt sẽ gửi nhắc nhở học tập cho bạn.');
                    sendBrowserNotification('Study English', 'Quyền thông báo đẩy đã được kích hoạt thành công!');
                } else {
                    alert('Bạn đã chặn thông báo. Vui lòng bật lại trong cài đặt trang web của trình duyệt.');
                }
            });
        }
    });

    document.getElementById('btn-trigger-test-notif').addEventListener('click', () => {
        showCustomToast('Thông báo thử nghiệm sẽ xuất hiện sau 1 giây...');
        setTimeout(() => {
            sendBrowserNotification('🔔 Lịch ôn thi hàng ngày', 'Đã đến giờ ôn thi tiếng Anh! Hãy bắt đầu học ngay nhé.');
            playSuccessSound();
        }, 1000);
    });

    const startAlarmInterval = () => {
        setInterval(async () => {
            const now = new Date();
            
            // Refresh dynamic timeline highlight active state in dashboard
            refreshDashboardTimelineHighlight();
            
            const currentHours = String(now.getHours()).padStart(2, '0');
            const currentMinutes = String(now.getMinutes()).padStart(2, '0');
            const currentTimeStr = `${currentHours}:${currentMinutes}`;
            
            if (state.lastTriggeredTime === currentTimeStr) return;

            try {
                const res = await window.Auth.fetchAuth(`${API_BASE}/reminders/`);
                const activeReminders = await res.json();
                const matched = activeReminders.find(rem => rem.is_active && rem.reminder_time === currentTimeStr);
                
                if (matched) {
                    state.lastTriggeredTime = currentTimeStr;
                    sendBrowserNotification('🔔 Nhắc nhở học tập!', matched.title || 'Đã đến giờ bắt đầu học tiếng Anh.');
                    playSuccessSound();
                }
            } catch (err) {
                console.error('Alarm check error:', err);
            }
        }, 30000);
    };

    const sendBrowserNotification = (title, body) => {
        if ('Notification' in window && Notification.permission === 'granted') {
            new Notification(title, {
                body: body,
                icon: 'https://cdn-icons-png.flaticon.com/512/3609/3609180.png'
            });
        }
    };

    const checkGlobalReminderBadge = async () => {
        try {
            const res = await window.Auth.fetchAuth(`${API_BASE}/reminders/`);
            const rems = await res.json();
            const activeRem = rems.some(r => r.is_active);
            const badge = document.getElementById('reminder-indicator').querySelector('.badge');
            badge.style.display = activeRem ? 'block' : 'none';
        } catch (err) {
            console.error(err);
        }
    };

    // ==========================================
    // UTILITY HELPERS (Speech, Audio, HTML formatting, Toast)
    // ==========================================
    const playSuccessSound = () => {
        const audio = document.getElementById('reminder-sound');
        if (audio) {
            audio.currentTime = 0;
            audio.play().catch(e => console.log('Audio blocked:', e));
        }
    };

    const showCustomToast = (msg) => {
        const toast = document.createElement('div');
        toast.className = 'glass-card toast-alert';
        toast.innerHTML = `
            <div class="toast-body">
                <i class="fa-solid fa-circle-check text-success"></i>
                <span>${msg}</span>
            </div>
        `;
        document.body.appendChild(toast);
        
        setTimeout(() => {
            toast.style.opacity = '0';
            toast.style.transform = 'translateY(20px)';
            setTimeout(() => toast.remove(), 300);
        }, 3000);
    };

    const formatMarkdownToHTML = (markdown) => {
        if (!markdown) return '';
        let html = markdown
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;');

        html = html.replace(/^### (.*$)/gim, '<h3>$1</h3>');
        html = html.replace(/^## (.*$)/gim, '<h3>$1</h3>');
        html = html.replace(/^# (.*$)/gim, '<h3>$1</h3>');
        html = html.replace(/\*\*(.*)\*\*/gim, '<strong>$1</strong>');
        html = html.replace(/^\*\s+(.*$)/gim, '<li>$1</li>');
        html = html.replace(/^-\s+(.*$)/gim, '<li>$1</li>');
        html = html.replace(/(<li>.*<\/li>)/gim, '<ul>$1<\/ul>');
        html = html.replace(/<\/ul>\s*<ul>/gim, '');
        html = html.replace(/^---$/gim, '<hr>');

        html = html.split(/\n\n+/).map(p => {
            if (p.trim().startsWith('<h') || p.trim().startsWith('<ul') || p.trim().startsWith('<hr') || p.trim().startsWith('<li')) {
                return p;
            }
            return `<p>${p.replace(/\n/g, '<br>')}</p>`;
        }).join('\n');

        return html;
    };

    const toggleTaskStatus = async (taskId) => {
        const task = state.tasks.find(t => t.id === taskId);
        if (!task) return;

        const newStatus = task.status === 'completed' ? 'pending' : 'completed';
        
        try {
            const res = await window.Auth.fetchAuth(`${API_BASE}/plans/tasks/${taskId}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ status: newStatus })
            });

            if (res.ok) {
                task.status = newStatus;
                if (newStatus === 'completed') {
                    playSuccessSound();
                    showCustomToast('Tuyệt vời! Bạn đã hoàn thành một tác vụ học tập 🎉');
                }
                
                if (state.activeTab === 'dashboard') {
                    loadDashboardData();
                } else if (state.activeTab === 'planner') {
                    loadPlannerData();
                }
            }
        } catch (err) {
            console.error('Error toggling task status:', err);
        }
    };

    const getTaskCategory = (title) => {
        const lowerTitle = title.toLowerCase();
        if (lowerTitle.includes('ngữ pháp') || lowerTitle.includes('grammar')) {
            return { label: 'Ngữ Pháp', class: 'purple' };
        } else if (lowerTitle.includes('nghe') || lowerTitle.includes('listening')) {
            return { label: 'Listening', class: 'blue' };
        } else if (lowerTitle.includes('đọc') || lowerTitle.includes('reading') || lowerTitle.includes('part 6') || lowerTitle.includes('part 7')) {
            return { label: 'Reading', class: 'orange' };
        } else if (lowerTitle.includes('test') || lowerTitle.includes('thi thử')) {
            return { label: 'Full Test', class: 'red' };
        }
        return { label: 'Bài học', class: 'green' };
    };

    const parseTimeToMinutes = (timeStr) => {
        if (!timeStr) return 1260;
        const parts = timeStr.trim().split(':');
        const hours = parseInt(parts[0]) || 0;
        const minutes = parseInt(parts[1]) || 0;
        return hours * 60 + minutes;
    };

    const formatMinutesToTime = (totalMinutes) => {
        let hours = Math.floor(totalMinutes / 60) % 24;
        let minutes = Math.floor(totalMinutes % 60);
        return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
    };

    const formatFullDate = (dateStr) => {
        if (!dateStr) return '';
        const parts = dateStr.split('-');
        return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : dateStr;
    };

    const renderDynamicDashboardTimeline = () => {
        const subtitleEl = document.querySelector('.schedule-subtitle');
        const timelineEl = document.querySelector('.schedule-timeline');
        
        if (!subtitleEl || !timelineEl) return;
        
        const todayTask = state.tasks.find(t => t.status !== 'completed');
        
        if (todayTask) {
            subtitleEl.innerText = `${todayTask.title} (${todayTask.time_slot || '21:00 - 24:00'})`;
                const now = new Date();
            const currentSystemMinutes = now.getHours() * 60 + now.getMinutes();
            
            timelineEl.innerHTML = subTasks.map((sub, index) => {
                const duration = parseInt(sub.duration) || 0;
                const startFormatted = formatMinutesToTime(currentMinutes);
                const endFormatted = formatMinutesToTime(currentMinutes + duration);
                
                const isActive = (currentSystemMinutes >= currentMinutes && currentSystemMinutes < currentMinutes + duration);
                
                currentMinutes += duration;
                
                return `
                    <div class="timeline-item ${isActive ? 'active' : ''}">
                        <div class="time-tag">${startFormatted} - ${endFormatted} (${duration} phút)</div>
                        <div class="timeline-content">
                            <h4>${sub.title || `Nhiệm vụ ${index + 1}`}</h4>
                            <p>${sub.content || ''}</p>
                        </div>
                    </div>
                `;
            }).join('');
        } else {
            subtitleEl.innerText = 'Đã hoàn thành toàn bộ lộ trình! 🎉';
            timelineEl.innerHTML = `
                <div class="timeline-item active">
                    <div class="time-tag">Tự do</div>
                    <div class="timeline-content">
                        <h4>Tuyệt vời!</h4>
                        <p>Bạn đã hoàn thành tất cả các bài học trong lộ trình học tập của mình.</p>
                    </div>
                </div>
            `;
        }
    };

    const refreshDashboardTimelineHighlight = () => {
        if (state.activeTab !== 'dashboard') return;
        
        const now = new Date();
        const currentSystemMinutes = now.getHours() * 60 + now.getMinutes();
        
        const timelineEl = document.querySelector('.schedule-timeline');
        if (!timelineEl) return;
        
        const todayTask = state.tasks.find(t => t.status !== 'completed');
        if (!todayTask) return;
        
        let subTasks = null;
        if (todayTask.description && (todayTask.description.startsWith('[') || todayTask.description.startsWith('{'))) {
            try {
                subTasks = JSON.parse(todayTask.description);
            } catch (e) {
                subTasks = null;
            }
        }
        
        if (!Array.isArray(subTasks)) return;
        
        let startTimeStr = '21:00';
        if (todayTask.time_slot) {
            const parts = todayTask.time_slot.split('-');
            if (parts.length > 0 && parts[0].includes(':')) {
                startTimeStr = parts[0].trim();
            }
        }
        let currentMinutes = parseTimeToMinutes(startTimeStr);
        
        const items = timelineEl.querySelectorAll('.timeline-item');
        subTasks.forEach((sub, index) => {
            const duration = parseInt(sub.duration) || 0;
            const isActive = (currentSystemMinutes >= currentMinutes && currentSystemMinutes < currentMinutes + duration);
            currentMinutes += duration;
            
            if (items[index]) {
                if (isActive) {
                    items[index].classList.add('active');
                } else {
                    items[index].classList.remove('active');
                }
            }
        });
    };

    const addSubtaskEditRow = (title = '', duration = 60, content = '') => {
        const list = document.getElementById('edit-task-subtasks-list');
        if (!list) return;
        
        const row = document.createElement('div');
        row.className = 'subtask-edit-row mb-2 d-flex gap-2';
        row.innerHTML = `
            <input type="text" placeholder="Tên nhiệm vụ (vd: Part 5)" class="form-control subtask-title" required value="${title}" style="flex: 3;">
            <input type="number" placeholder="Phút" class="form-control subtask-duration" required min="1" value="${duration}" style="flex: 1.5;">
            <input type="text" placeholder="Nội dung chi tiết" class="form-control subtask-content" value="${content}" style="flex: 5.5;">
            <button type="button" class="btn btn-remove-subtask" title="Xóa"><i class="fa-solid fa-trash"></i></button>
        `;
        
        row.querySelector('.btn-remove-subtask').onclick = () => {
            row.remove();
        };
        list.appendChild(row);
    };

    const updateDateTime = () => {
        const dateEl = document.getElementById('current-date-time');
        const days = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
        const now = new Date();
        dateEl.innerText = `${days[now.getDay()]}, ${now.toLocaleDateString('vi-VN')}`;
    };

    function debounce(func, wait) {
        let timeout;
        return function(...args) {
            clearTimeout(timeout);
            timeout = setTimeout(() => func.apply(this, args), wait);
        };
    }

    // Add CSS toast styles
    const addToastStyles = () => {
        const style = document.createElement('style');
        style.textContent = `
            .toast-alert {
                position: fixed;
                bottom: 24px;
                right: 24px;
                z-index: 1000;
                padding: 16px 24px;
                border-color: rgba(16, 185, 129, 0.3);
                background: linear-gradient(135deg, rgba(16, 185, 129, 0.15) 0%, rgba(10, 11, 22, 0.95) 100%);
                animation: slideUp 0.3s cubic-bezier(0.4, 0, 0.2, 1) forwards;
                pointer-events: none;
            }
            .toast-body {
                display: flex;
                align-items: center;
                gap: 12px;
                font-size: 14px;
                font-weight: 600;
            }
            .text-success { color: var(--accent-green) !important; }
        `;
        document.head.appendChild(style);
    };

    // Close Plan Modal button
    const planDetailsModal = document.getElementById('plan-details-modal');
    document.getElementById('btn-close-plan-modal').onclick = () => {
        planDetailsModal.classList.remove('active');
    };
    document.getElementById('btn-close-plan-modal-close').onclick = () => {
        planDetailsModal.classList.remove('active');
    };
    planDetailsModal.addEventListener('click', (e) => {
        if (e.target === planDetailsModal) {
            planDetailsModal.classList.remove('active');
        }
    });

    // Close Task Details Modal buttons
    const taskDetailsModal = document.getElementById('task-details-modal');
    document.getElementById('btn-close-modal').onclick = () => {
        taskDetailsModal.classList.remove('active');
    };
    document.getElementById('btn-modal-close').onclick = () => {
        taskDetailsModal.classList.remove('active');
    };
    taskDetailsModal.addEventListener('click', (e) => {
        if (e.target === taskDetailsModal) {
            taskDetailsModal.classList.remove('active');
        }
    });

    // NOTE: initSystem() is now called by auth.js via window.__appInit
    // only after the user has successfully logged in.
    // Do NOT call initSystem() directly here.
    addToastStyles();
});

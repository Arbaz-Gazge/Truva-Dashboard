document.addEventListener('DOMContentLoaded', async () => {
    await loadData();

    // Add Interactivity
    initNavigation();
    initTableActions();

    // Start auto-sync checking every 3s
    setInterval(checkForUpdates, 3000);
});

async function loadData() {
    try {
        const response = await fetch('dashboard_data.json', { cache: 'no-store' });
        const data = await response.json();

        // Prevent unnecessary re-renders if nothing changed
        // Assuming dashboard_data.json includes a 'lastUpdated' field for this check
        if (window.lastSyncTime && data.lastUpdated && window.lastSyncTime === data.lastUpdated) {
            return;
        }
        window.lastSyncTime = data.lastUpdated; // Store the new lastUpdated time
        window.dashboardData = data;

        renderDashboard();
    } catch (error) {
        console.error('Error loading dashboard data:', error);
        // Only alert on initial load failure, not on subsequent checks
        if (!window.dashboardData) {
            alert('Failed to load dashboard data. Please make sure dashboard_data.json is present.');
        }
    }
}

async function checkForUpdates() {
    await loadData();
}

function renderDashboard() {
    // Determine what's currently active to maintain view
    const activeNavItem = document.querySelector('.sidebar nav ul li.active');
    const activeNavText = activeNavItem ? activeNavItem.textContent.trim() : 'Overview'; // Default to Overview if none active

    updateSummary(window.dashboardData.summary);

    // We only re-init charts if we are in those views or initializing
    if (activeNavText === 'Overview') {
        const mainContent = document.querySelector('.main-content');
        // Clear old view content if any (to reset to overview)
        const oldView = mainContent.querySelector('.view-content');
        if (oldView) oldView.remove();

        // Ensure overview sections are visible
        document.querySelector('.summary-grid').style.display = '';
        document.querySelector('.charts-grid').style.display = '';
        document.querySelector('.recent-leads').style.display = '';

        // Refresh overview charts
        initWeeklyChart(window.dashboardData.weekly);
        initSourcesChart(window.dashboardData.sources);
        initDispositionChart(window.dashboardData.dispositions);
        initAgentChart(window.dashboardData.agents);
        populateTable(window.dashboardData.recentLeads);
    } else {
        // Trigger a fake click to re-render the custom view with new data
        // This will re-run the logic inside initNavigation for the active item
        if (activeNavItem) {
            activeNavItem.click();
        }
    }
}

function initNavigation() {
    const navItems = document.querySelectorAll('.sidebar nav ul li');

    navItems.forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();

            navItems.forEach(i => i.classList.remove('active'));
            item.classList.add('active');

            const sectionName = item.textContent.trim();
            console.log(`Navigating to: ${sectionName}`);

            const mainContent = document.querySelector('.main-content');
            const sections = ['.summary-grid', '.charts-grid', '.recent-leads'];

            // Toggle Visibility
            sections.forEach(s => {
                const el = document.querySelector(s);
                if (el) el.style.display = (sectionName === 'Overview') ? '' : 'none';
            });

            // Clean up old view-specific content
            const oldView = document.querySelector('.view-content');
            if (oldView) oldView.remove();

            if (sectionName !== 'Overview') {
                const viewDiv = document.createElement('div');
                viewDiv.className = 'view-content';
                viewDiv.style.marginTop = '20px';

                if (sectionName === 'Agents') {
                    viewDiv.innerHTML = `
                        <div class="card" style="margin-bottom: 24px;">
                            <div class="card-header"><h3>Detailed Agent Analytics</h3></div>
                            <div style="height: 450px;">
                                <canvas id="agentDetailedChart"></canvas>
                            </div>
                        </div>
                        <div class="summary-grid">
                            <div class="card summary-card"><div class="card-info"><h3>Top Performer</h3><h2>${window.dashboardData.agents.labels[0]}</h2></div></div>
                            <div class="card summary-card"><div class="card-info"><h3>Total Active Agents</h3><h2>${window.dashboardData.agents.labels.length}</h2></div></div>
                        </div>`;
                } else if (sectionName === 'Campaigns') {
                    viewDiv.innerHTML = `
                        <div class="card">
                            <div class="card-header"><h3>Active Campaigns</h3></div>
                            <div class="summary-grid" style="margin-top: 20px;">
                                ${window.dashboardData.campaigns.labels.map((c, i) => `
                                    <div class="card summary-card" style="background: var(--hover-bg)">
                                        <div class="card-info">
                                            <h3>${c}</h3>
                                            <h2>${window.dashboardData.campaigns.values[i]} Leads</h2>
                                        </div>
                                    </div>
                                `).join('')}
                            </div>
                        </div>`;
                } else if (sectionName === 'Reports') {
                    viewDiv.innerHTML = `
                        <div class="card">
                            <div class="card-header"><h3>Data Export Center</h3></div>
                            <div style="padding: 20px 0; display: flex; gap: 15px;">
                                <button class="btn btn-secondary" onclick="alert('Exporting Master Feb CSV...')"><i class="fas fa-file-csv"></i> Download CSV</button>
                                <button class="btn btn-secondary" onclick="alert('Generating PDF Executive Summary...')"><i class="fas fa-file-pdf"></i> Download PDF</button>
                            </div>
                        </div>`;
                } else if (sectionName === 'Settings') {
                    viewDiv.innerHTML = `
                        <div class="card">
                            <div class="card-header"><h3>Dashboard Configuration</h3></div>
                            <div style="padding: 20px 0;">
                                <p style="color: var(--text-secondary); margin-bottom: 20px;">Data Source: Truva Dashboard Feb'26.xlsx</p>
                                <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 15px;">
                                    <input type="checkbox" checked id="auto-refresh">
                                    <label for="auto-refresh">Enable Background Data Refresh</label>
                                </div>
                                <button class="btn btn-secondary" onclick="location.reload()">Reload Data From Excel</button>
                            </div>
                        </div>`;
                }
                mainContent.appendChild(viewDiv);

                // If it's the Agents view, initialize the large chart
                if (sectionName === 'Agents') {
                    initAgentChart(window.dashboardData.agents, 'agentDetailedChart');
                }
            }
        });
    });

    // Theme Toggle
    const themeToggle = document.querySelector('.theme-toggle');
    themeToggle.addEventListener('click', () => {
        document.body.classList.toggle('light-theme');
        const icon = themeToggle.querySelector('i');
        if (document.body.classList.contains('light-theme')) {
            icon.classList.replace('fa-moon', 'fa-sun');
        } else {
            icon.classList.replace('fa-sun', 'fa-moon');
        }
    });

    // Search Bar
    const searchInput = document.querySelector('.search-bar input');
    searchInput.addEventListener('input', (e) => {
        const query = e.target.value.toLowerCase();
        const rows = document.querySelectorAll('#leads-body tr');

        rows.forEach(row => {
            const text = row.textContent.toLowerCase();
            row.style.display = text.includes(query) ? '' : 'none';
        });
    });
}

function initTableActions() {
    const viewAllBtn = document.querySelector('.btn-secondary');
    if (viewAllBtn) {
        viewAllBtn.addEventListener('click', () => {
            alert('Loading all leads from Master Feb... (This would navigate to a full report page)');
        });
    }

    // Card Options
    document.querySelectorAll('.card-options').forEach(opt => {
        opt.addEventListener('click', () => {
            alert('Opening card context menu...');
        });
    });
}

function updateSummary(summary) {
    document.getElementById('total-leads-val').textContent = summary.totalLeads.toLocaleString();
    document.getElementById('qualified-val').textContent = summary.qualifiedLeads.toLocaleString();
    document.getElementById('conversion-val').textContent = summary.conversionRate;
    document.getElementById('talktime-val').textContent = summary.avgTalkTime;
}

function initWeeklyChart(weekly) {
    const ctx = document.getElementById('weeklyTrendChart').getContext('2d');
    new Chart(ctx, {
        type: 'line',
        data: {
            labels: weekly.labels,
            datasets: [{
                label: 'Lead Volume',
                data: weekly.values,
                borderColor: '#6366f1',
                backgroundColor: 'rgba(99, 102, 241, 0.1)',
                fill: true,
                tension: 0.4,
                borderWidth: 3,
                pointRadius: 4,
                pointBackgroundColor: '#6366f1'
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false }
            },
            scales: {
                y: { grid: { color: 'rgba(255,255,255,0.05)' }, border: { display: false } },
                x: { grid: { display: false }, border: { display: false } }
            }
        }
    });
}

function initSourcesChart(sources) {
    // Top 7 sources, others combined if many
    let labels = sources.labels;
    let values = sources.values;

    if (labels.length > 7) {
        const otherSum = values.slice(7).reduce((a, b) => a + b, 0);
        labels = labels.slice(0, 7).concat(['Other']);
        values = values.slice(0, 7).concat([otherSum]);
    }

    const ctx = document.getElementById('sourcesChart').getContext('2d');
    new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: labels,
            datasets: [{
                data: values,
                backgroundColor: [
                    '#6366f1', '#10b981', '#f59e0b', '#f43f5e', '#8b5cf6', '#06b6d4', '#ec4899', '#94a3b8'
                ],
                borderWidth: 0,
                hoverOffset: 10
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { position: 'bottom', labels: { color: '#94a3b8', usePointStyle: true, padding: 20 } }
            }
        }
    });
}

function initDispositionChart(disp) {
    const ctx = document.getElementById('dispositionChart').getContext('2d');
    new Chart(ctx, {
        type: 'bar',
        data: {
            labels: disp.labels,
            datasets: [{
                label: 'Leads',
                data: disp.values,
                backgroundColor: '#6366f1',
                borderRadius: 6
            }]
        },
        options: {
            indexAxis: 'y',
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false }
            },
            scales: {
                x: { grid: { color: 'rgba(255,255,255,0.05)' } },
                y: { grid: { display: false } }
            }
        }
    });
}

function initAgentChart(agents, canvasId = 'agentChart') {
    const ctx = document.getElementById(canvasId).getContext('2d');
    new Chart(ctx, {
        type: 'bar',
        data: {
            labels: agents.labels,
            datasets: [
                {
                    label: 'Total Calls',
                    data: agents.calls,
                    backgroundColor: 'rgba(99, 102, 241, 0.2)',
                    borderColor: '#6366f1',
                    borderWidth: 1,
                    borderRadius: 4
                },
                {
                    label: 'Qualified',
                    data: agents.qualified,
                    backgroundColor: '#10b981',
                    borderRadius: 4
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { position: 'top', labels: { color: '#94a3b8' } }
            },
            scales: {
                y: { stacked: false, grid: { color: 'rgba(255,255,255,0.05)' } },
                x: { grid: { display: false } }
            }
        }
    });
}

function populateTable(leads) {
    const tableBody = document.getElementById('leads-body');
    tableBody.innerHTML = '';

    leads.forEach(lead => {
        const row = document.createElement('tr');
        const status = lead.status || 'New';
        const statusClass = status.toLowerCase().includes('qualified') ? 'qualified' :
            (status.toLowerCase().includes('attempt') ? 'pending' : 'other');

        row.innerHTML = `
            <td style="font-weight: 600;">#${lead.id}</td>
            <td>${lead.name}</td>
            <td>${lead.agent}</td>
            <td><span class="status-badge ${statusClass}">${status}</span></td>
            <td>${lead.time}</td>
            <td class="actions-cell">
                <i class="fas fa-eye action-btn" title="View Details"></i>
                <i class="fas fa-edit action-btn" title="Edit Lead"></i>
            </td>
        `;

        row.querySelectorAll('.action-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const action = e.target.classList.contains('fa-eye') ? 'Viewing' : 'Editing';
                alert(`${action} lead #${lead.id}: ${lead.name}`);
            });
        });

        tableBody.appendChild(row);
    });
}

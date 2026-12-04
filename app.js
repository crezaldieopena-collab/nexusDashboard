(() => {
    'use strict';

    const viewCopy = {
        dashboard: {
            eyebrow: 'Operations center',
            title: 'Network Dashboard',
            summary: 'Integrated network administration and monitoring for your Debian server.'
        },
        monitor: {
            eyebrow: 'System monitor',
            title: 'Resource health',
            summary: 'Keep an eye on CPU, memory, disk, and traffic at a glance.'
        },
        network: {
            eyebrow: 'Network overview',
            title: 'Traffic & connectivity',
            summary: 'Review the latest inbound and outbound activity from the server preview.'
        },
        services: {
            eyebrow: 'Service health',
            title: 'Debian server services',
            summary: 'Test how service connection states will look when the monitoring API is connected.'
        },
        alerts: {
            eyebrow: 'Alerts center',
            title: 'Signals to review',
            summary: 'Preview warning states and service events before live alerting is enabled.'
        },
        history: {
            eyebrow: 'Performance history',
            title: 'Recent activity',
            summary: 'Compare the latest preview readings and identify changes over time.'
        }
    };

    const metricConfig = {
        cpu: { min: 24, max: 66, chartMax: 100, label: 'CPU Preview', unit: '%' },
        memory: { min: 48, max: 78, chartMax: 100, label: 'Memory Preview', unit: '%' },
        disk: { min: 40, max: 58, chartMax: 100, label: 'Disk Preview', unit: '%' },
        network: { min: 28, max: 92, chartMax: 120, label: 'Network Preview', unit: ' MB/s' }
    };

    const state = {
        theme: getInitialTheme(),
        currentView: 'dashboard',
        chartMetric: 'cpu',
        metrics: { cpu: 38, memory: 64, disk: 47, network: 48 },
        chart: null,
        refreshTimer: null,
        clockTimer: null,
        toastTimer: null
    };

    const elements = {};

    document.addEventListener('DOMContentLoaded', init);

    function init() {
        cacheElements();
        applyTheme(state.theme);
        bindNavigation();
        bindMobileNavigation();
        bindToolbar();
        bindChartTabs();
        bindServiceControls();
        updateClock();
        state.clockTimer = window.setInterval(updateClock, 1000);
        renderMetrics();
        createChart();

        state.refreshTimer = window.setInterval(() => {
            updateMetrics(false);
        }, 6000);
    }

    function cacheElements() {
        elements.html = document.documentElement;
        elements.sidebar = document.getElementById('sidebar');
        elements.sidebarBackdrop = document.getElementById('sidebarBackdrop');
        elements.menuToggle = document.getElementById('menuToggle');
        elements.sidebarClose = document.getElementById('sidebarClose');
        elements.themeToggle = document.getElementById('themeToggle');
        elements.themeIcon = document.getElementById('themeIcon');
        elements.refreshButton = document.getElementById('refreshButton');
        elements.lastSync = document.getElementById('lastSync');
        elements.clock = document.getElementById('clock');
        elements.eyebrow = document.getElementById('pageEyebrow');
        elements.pageTitle = document.getElementById('pageTitle');
        elements.pageSummary = document.getElementById('pageSummary');
        elements.chartCanvas = document.getElementById('performanceChart');
        elements.chartFallback = document.getElementById('chartFallback');
        elements.toastRegion = document.getElementById('toastRegion');
    }

    function bindNavigation() {
        document.querySelectorAll('[data-view]').forEach((button) => {
            button.addEventListener('click', () => {
                const view = button.dataset.view;
                const target = document.getElementById(button.dataset.scrollTarget);
                const copy = viewCopy[view] || viewCopy.dashboard;

                document.querySelectorAll('[data-view]').forEach((item) => {
                    item.classList.toggle('is-active', item === button);
                });

                state.currentView = view;
                elements.eyebrow.textContent = copy.eyebrow;
                elements.pageTitle.textContent = copy.title;
                elements.pageSummary.textContent = copy.summary;

                if (target) {
                    target.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }

                closeMobileNavigation();
                announce(`${copy.title} selected`);
            });
        });

        document.querySelector('.brand')?.addEventListener('click', (event) => {
            event.preventDefault();
            document.querySelector('[data-view="dashboard"]')?.click();
        });
    }

    function bindMobileNavigation() {
        elements.menuToggle.addEventListener('click', () => {
            const isOpen = elements.sidebar.classList.toggle('is-open');
            elements.sidebarBackdrop.classList.toggle('is-visible', isOpen);
            elements.menuToggle.setAttribute('aria-expanded', String(isOpen));
        });

        elements.sidebarClose.addEventListener('click', closeMobileNavigation);
        elements.sidebarBackdrop.addEventListener('click', closeMobileNavigation);
        document.addEventListener('keydown', (event) => {
            if (event.key === 'Escape') {
                closeMobileNavigation();
            }
        });
    }

    function closeMobileNavigation() {
        elements.sidebar.classList.remove('is-open');
        elements.sidebarBackdrop.classList.remove('is-visible');
        elements.menuToggle.setAttribute('aria-expanded', 'false');
    }

    function bindToolbar() {
        elements.themeToggle.addEventListener('click', () => {
            state.theme = state.theme === 'dark' ? 'light' : 'dark';
            applyTheme(state.theme);
            window.localStorage.setItem('nexus-theme', state.theme);
            updateChartTheme();
            announce(`${state.theme === 'dark' ? 'Dark' : 'Light'} mode enabled`);
        });

        elements.refreshButton.addEventListener('click', () => {
            elements.refreshButton.disabled = true;
            elements.refreshButton.classList.add('is-spinning');
            updateMetrics(true);

            window.setTimeout(() => {
                elements.refreshButton.disabled = false;
                elements.refreshButton.classList.remove('is-spinning');
                announce('Preview metrics refreshed');
            }, 700);
        });
    }

    function bindChartTabs() {
        document.querySelectorAll('[data-chart-metric]').forEach((button) => {
            button.addEventListener('click', () => {
                state.chartMetric = button.dataset.chartMetric;
                document.querySelectorAll('[data-chart-metric]').forEach((item) => {
                    const isActive = item === button;
                    item.classList.toggle('is-active', isActive);
                    item.setAttribute('aria-selected', String(isActive));
                });
                updateChart();
                announce(`${metricConfig[state.chartMetric].label} selected`);
            });
        });
    }

    function bindServiceControls() {
        document.querySelectorAll('[data-service-toggle]').forEach((button) => {
            button.addEventListener('click', () => {
                const card = button.closest('[data-service]');
                const serviceName = card?.dataset.service;

                if (!card || !serviceName) {
                    return;
                }

                const isConnected = card.dataset.state === 'online';
                card.dataset.state = isConnected ? 'offline' : 'online';
                card.querySelector('[data-service-state]').textContent = isConnected ? 'Not connected' : 'Connected (preview)';
                button.textContent = isConnected ? 'Connect preview' : 'Disconnect';
                button.dataset.action = isConnected ? 'connect' : 'disconnect';
                announce(`${serviceName.toUpperCase()} ${isConnected ? 'disconnected' : 'connected in preview mode'}`);
            });
        });
    }

    function renderMetrics() {
        Object.keys(metricConfig).forEach((metric) => {
            const value = state.metrics[metric];
            const valueElement = document.getElementById(`metric-${metric}`);
            const card = document.querySelector(`[data-metric="${metric}"]`);
            const progress = card?.querySelector('[data-progress]');

            if (!valueElement || !card || !progress) {
                return;
            }

            valueElement.textContent = value;
            valueElement.parentElement.setAttribute('aria-label', `${metricConfig[metric].label}: ${value}${metricConfig[metric].unit}`);
            progress.style.width = `${Math.min((value / metricConfig[metric].chartMax) * 100, 100)}%`;
        });

        elements.lastSync.textContent = 'Updated just now';
    }

    function updateMetrics(shouldAnnounce) {
        Object.entries(metricConfig).forEach(([metric, config]) => {
            const previous = state.metrics[metric];
            const next = randomInteger(config.min, config.max);
            state.metrics[metric] = next;
            const trend = document.querySelector(`[data-metric="${metric}"] [data-trend]`);
            const difference = next - previous;

            if (trend) {
                const trendValue = Math.max(0.4, Math.abs(difference) * 0.8 + Math.random() * 1.8).toFixed(1);
                trend.textContent = `${difference >= 0 ? '+' : '-'}${trendValue}%`;
                trend.classList.toggle('is-down', difference < 0);
            }
        });

        renderMetrics();
        updateChart();

        if (shouldAnnounce) {
            announce('Preview values are updating');
        }
    }

    function createChart() {
        if (!window.Chart || !elements.chartCanvas) {
            elements.chartFallback.hidden = false;
            return;
        }

        state.chart = new window.Chart(elements.chartCanvas, {
            type: 'line',
            data: buildChartData(),
            options: {
                responsive: true,
                maintainAspectRatio: false,
                interaction: { mode: 'index', intersect: false },
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        displayColors: false,
                        padding: 10,
                        callbacks: {
                            label: (context) => `${context.dataset.label}: ${context.parsed.y}${metricConfig[state.chartMetric].unit}`
                        }
                    }
                },
                scales: buildChartScales(),
                elements: {
                    point: { radius: 0, hoverRadius: 4, hitRadius: 12 },
                    line: { borderWidth: 2, tension: 0.4 }
                }
            }
        });
    }

    function buildChartData() {
        const config = metricConfig[state.chartMetric];
        const current = state.metrics[state.chartMetric];
        const values = Array.from({ length: 12 }, (_, index) => {
            const wave = Math.sin(index * 1.35) * (config.chartMax > 100 ? 12 : 7);
            return Math.max(0, Math.min(config.chartMax, Math.round(current + wave + randomInteger(-5, 5))));
        });

        values[values.length - 1] = current;

        return {
            labels: ['-30m', '-25m', '-20m', '-15m', '-10m', '-5m', 'Now'],
            datasets: [{
                label: config.label,
                data: values.slice(-7),
                borderColor: getComputedStyle(document.documentElement).getPropertyValue('--accent').trim(),
                backgroundColor: 'rgba(91, 92, 226, 0.12)',
                fill: true
            }]
        };
    }

    function buildChartScales() {
        const muted = getComputedStyle(document.documentElement).getPropertyValue('--muted').trim();
        const line = getComputedStyle(document.documentElement).getPropertyValue('--line').trim();
        return {
            x: {
                grid: { display: false },
                ticks: { color: muted, font: { size: 10 } }
            },
            y: {
                beginAtZero: true,
                max: metricConfig[state.chartMetric].chartMax,
                border: { display: false },
                grid: { color: line },
                ticks: { color: muted, font: { size: 10 }, maxTicksLimit: 5 }
            }
        };
    }

    function updateChart() {
        if (!state.chart) {
            return;
        }

        state.chart.data = buildChartData();
        state.chart.options.scales = buildChartScales();
        state.chart.update();
    }

    function updateChartTheme() {
        if (!state.chart) {
            return;
        }

        state.chart.data = buildChartData();
        state.chart.options.scales = buildChartScales();
        state.chart.update();
    }

    function applyTheme(theme) {
        elements.html.dataset.theme = theme;
        elements.themeToggle.setAttribute('aria-pressed', String(theme === 'dark'));
        elements.themeToggle.setAttribute('aria-label', `Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`);
        elements.themeIcon.textContent = theme === 'dark' ? '☀' : '☾';
    }

    function updateClock() {
        const now = new Date();
        elements.clock.textContent = `Local time — ${now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
    }

    function announce(message) {
        const toast = document.createElement('div');
        toast.className = 'toast';
        toast.innerHTML = `<span class="toast__icon" aria-hidden="true">✓</span><span>${message}</span>`;
        elements.toastRegion.appendChild(toast);

        window.clearTimeout(state.toastTimer);
        state.toastTimer = window.setTimeout(() => {
            toast.classList.add('is-leaving');
            toast.addEventListener('animationend', () => toast.remove(), { once: true });
        }, 2600);
    }

    function getInitialTheme() {
        const savedTheme = window.localStorage.getItem('nexus-theme');
        if (savedTheme === 'light' || savedTheme === 'dark') {
            return savedTheme;
        }

        return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }

    function randomInteger(min, max) {
        return Math.floor(Math.random() * (max - min + 1)) + min;
    }
})();

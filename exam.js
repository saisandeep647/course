/**
 * useas - Proctored Online Examination Runner (exam.js)
 * Live webcam camera feed monitoring, anti-cheating, devtools disabling, tab switch tracking, & scoring engine.
 */

document.addEventListener('DOMContentLoaded', () => {
    const urlParams = new URLSearchParams(window.location.search);
    const courseId = urlParams.get('courseId');
    const lessonId = urlParams.get('lessonId');

    // DOM Elements
    const examCourseTitle = document.getElementById('examCourseTitle');
    const examTitle = document.getElementById('examTitle');
    const examTimerBadge = document.getElementById('examTimerBadge');
    const examTimer = document.getElementById('examTimer');
    const examHeaderProgressText = document.getElementById('examHeaderProgressText');
    const examTimeWarningBanner = document.getElementById('examTimeWarningBanner');
    const examTimeWarningText = document.getElementById('examTimeWarningText');
    const dismissTimeWarningBtn = document.getElementById('dismissTimeWarningBtn');
    const examProgressCard = document.getElementById('examProgressCard');
    const examProgressCounts = document.getElementById('examProgressCounts');
    const examProgressRemaining = document.getElementById('examProgressRemaining');
    const examProgressPercent = document.getElementById('examProgressPercent');
    const examProgressFill = document.getElementById('examProgressFill');
    const examQuestionNavDots = document.getElementById('examQuestionNavDots');
    const examInstructions = document.getElementById('examInstructions');
    const examMetaSummaryBadge = document.getElementById('examMetaSummaryBadge');
    const examWorkspaceGrid = document.getElementById('examWorkspaceGrid');
    const examCodingTaskBox = document.getElementById('examCodingTaskBox');
    const examCodingTaskText = document.getElementById('examCodingTaskText');
    const questionsWrap = document.getElementById('questionsWrap');
    const examCodingNotesWrap = document.getElementById('examCodingNotesWrap');
    const examCodingSubmissionInput = document.getElementById('examCodingSubmissionInput');
    const examCompilerPane = document.getElementById('examCompilerPane');
    const examCompilerLangBadge = document.getElementById('examCompilerLangBadge');
    const examCompilerIframe = document.getElementById('examCompilerIframe');
    const reloadCompilerBtn = document.getElementById('reloadCompilerBtn');
    const toggleCompilerWidthBtn = document.getElementById('toggleCompilerWidthBtn');
    const examSubmitForm = document.getElementById('examSubmitForm');
    const examWebcamVideo = document.getElementById('examWebcamVideo');
    const violationBanner = document.getElementById('violationBanner');
    const violationMsg = document.getElementById('violationMsg');

    // Results Modal Elements
    const resultsModal = document.getElementById('resultsModal');
    const resultIconWrap = document.getElementById('resultIconWrap');
    const resultIcon = document.getElementById('resultIcon');
    const resultTitle = document.getElementById('resultTitle');
    const resultSubtitle = document.getElementById('resultSubtitle');
    const resultScorePct = document.getElementById('resultScorePct');
    const resultScoreFraction = document.getElementById('resultScoreFraction');
    const closeExamResultBtn = document.getElementById('closeExamResultBtn');

    const COMPILER_BASE_URL = 'https://saisandeep647.github.io/compiler/';

    // State
    let course = null;
    let lesson = null;
    let examData = null;
    let questions = [];
    let userAnswers = {};
    let timerInterval = null;
    let totalDurationSec = 15 * 60;
    let examEndTimeMs = 0;
    let timeRemainingSec = 15 * 60;
    let violationCount = 0;
    let webcamStream = null;
    let activeCompilerUrl = '';
    let isCompilerActive = false;
    let isExamSubmitted = false;
    let warningToastShown = false;
    let criticalToastShown = false;
    let warningDismissedAtTier = '';
    let fellBackToDemo = false;
    let examEventsBound = false;

    function getExamAttemptStorageKey() {
        const student = window.UseasStore && typeof window.UseasStore.getCurrentStudent === 'function'
            ? window.UseasStore.getCurrentStudent()
            : null;
        const studentKey = student && (student.id || student.email || student.sucCode)
            ? String(student.id || student.email || student.sucCode).trim().toLowerCase()
            : 'guest';
        const cId = course ? course.id : (courseId || 'demo-course');
        const lId = lesson ? lesson.id : (lessonId || 'demo-exam-1');
        return `useas_exam_attempt_v1:${studentKey}:${cId}:${lId}`;
    }

    function loadExamAttemptState() {
        try {
            const raw = localStorage.getItem(getExamAttemptStorageKey());
            if (!raw) return null;
            const parsed = JSON.parse(raw);
            return parsed && typeof parsed === 'object' ? parsed : null;
        } catch (e) {
            return null;
        }
    }

    function saveExamAttemptState() {
        if (isExamSubmitted) return;
        try {
            const payload = {
                endTimeMs: examEndTimeMs,
                durationSec: totalDurationSec,
                answers: userAnswers,
                codingNotes: examCodingSubmissionInput ? examCodingSubmissionInput.value : ''
            };
            localStorage.setItem(getExamAttemptStorageKey(), JSON.stringify(payload));
        } catch (e) {}
    }

    function clearExamAttemptState() {
        try {
            localStorage.removeItem(getExamAttemptStorageKey());
        } catch (e) {}
    }

    function showExamToast(message, type = 'warning') {
        const container = document.getElementById('toastContainer');
        if (!container) return;
        const toast = document.createElement('div');
        toast.className = `toast toast-${type}`;
        const iconClass = type === 'danger' || type === 'error'
            ? 'fa-triangle-exclamation'
            : (type === 'success' ? 'fa-circle-check' : 'fa-hourglass-half');
        toast.innerHTML = `
            <div class="toast-icon-wrapper">
                <i class="fa-solid ${iconClass}"></i>
            </div>
            <span>${escapeHtml(message)}</span>
        `;
        container.appendChild(toast);
        setTimeout(() => {
            toast.classList.add('toast-hiding');
            setTimeout(() => toast.remove(), 300);
        }, 4200);
    }

    function escapeHtml(str) {
        return String(str == null ? '' : str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function formatCompilerLabel(lang) {
        const map = {
            python: 'Python',
            html: 'HTML / CSS / JS',
            javascript: 'JavaScript',
            java: 'Java',
            mysql: 'MySQL',
            c: 'C',
            cpp: 'C++',
            php: 'PHP',
            csharp: 'C#',
            assembly: 'Assembly',
            lua: 'Lua',
            plsql: 'PL/SQL',
            nodejs: 'Node.js',
            mongodb: 'MongoDB',
            groovy: 'Groovy',
            react: 'React',
            postgresql: 'PostgreSQL',
            ruby: 'Ruby'
        };
        const key = String(lang || '').toLowerCase().trim();
        return map[key] || (key ? key.toUpperCase() : 'Live Compiler');
    }

    if (window.UseasStore && typeof window.UseasStore.ready === 'function') {
        Promise.race([
            window.UseasStore.ready(),
            new Promise(resolve => setTimeout(resolve, 5000))
        ]).then(() => initExam());
    } else {
        initExam();
    }

    window.addEventListener('courses-updated', () => {
        if (!fellBackToDemo || !courseId || isExamSubmitted || Object.keys(userAnswers).length > 0) return;
        const foundCourse = window.UseasStore ? window.UseasStore.getCourseById(courseId) : null;
        const foundLesson = foundCourse && lessonId
            ? (foundCourse.lessons || []).find(l => l.id === lessonId)
            : null;
        if (foundCourse && foundLesson && foundLesson.examData) {
            fellBackToDemo = false;
            initExam();
        }
    });

    function initExam() {
        let targetCourseId = courseId;
        let targetLessonId = lessonId;

        // If no URL parameters provided (e.g. opened directly in browser), find first course with an exam step
        if (!targetCourseId || !targetLessonId) {
            const allCourses = window.UseasStore.getCourses();
            for (const c of allCourses) {
                const examLes = (c.lessons || []).find(l => l.type === 'test' && l.examData);
                if (examLes) {
                    targetCourseId = c.id;
                    targetLessonId = examLes.id;
                    break;
                }
            }
        }

        if (targetCourseId) {
            course = window.UseasStore.getCourseById(targetCourseId);
            if (course && targetLessonId) {
                lesson = (course.lessons || []).find(l => l.id === targetLessonId);
            }
        }

        // Fallback demo exam if no course/lesson parameters exist
        if (!course || !lesson || !lesson.examData) {
            fellBackToDemo = Boolean(targetCourseId);
            course = course || { id: 'demo-course', title: 'Web Architecture & Engineering' };
            lesson = {
                id: 'demo-exam-1',
                title: 'Proctored Competency Examination',
                examData: {
                    durationMins: 15,
                    passPercentage: 60,
                    examMode: 'mcq',
                    instructions: 'Mandatory Guidelines: Web camera and microphone MUST be active. Switching tabs or opening external developer tools is strictly monitored.',
                    questions: [
                        {
                            id: 'demo-q1',
                            question: 'What is the main role of HTML in modern web development?',
                            options: [
                                'Defining document structure and semantic content',
                                'Styling layout colors and fonts',
                                'Executing database transactions',
                                'Managing network socket connections'
                            ],
                            correctAnswer: 0
                        },
                        {
                            id: 'demo-q2',
                            question: 'Which HTTP request method is typically used to create new data on a server?',
                            options: ['GET', 'POST', 'DELETE', 'HEAD'],
                            correctAnswer: 1
                        },
                        {
                            id: 'demo-q3',
                            question: 'Which keyword is used to declare a block-scoped variable in modern JavaScript?',
                            options: ['var', 'let', 'global', 'static'],
                            correctAnswer: 1
                        }
                    ]
                }
            };
        } else {
            fellBackToDemo = false;
        }

        examData = lesson.examData;
        questions = Array.isArray(examData.questions) ? examData.questions : [];

        // Set Headers
        if (examCourseTitle) examCourseTitle.textContent = course.title;
        if (examTitle) examTitle.textContent = lesson.title;
        if (examInstructions) {
            examInstructions.textContent = examData.instructions || 'No cheating allowed. Camera & microphone MUST be on. Tab switching is strictly monitored.';
        }

        // Configure Compiler Workspace if enabled
        const lang = String(examData.compilerLanguage || '').trim();
        const mode = examData.examMode || (examData.useCompiler ? 'combined' : 'mcq');
        isCompilerActive = Boolean(
            examData.useCompiler ||
            mode === 'compiler' ||
            (mode === 'combined' && (lang || examData.compilerUrl))
        );

        if (examMetaSummaryBadge) {
            const parts = [];
            if (questions.length > 0) parts.push(`${questions.length} MCQ${questions.length > 1 ? 's' : ''}`);
            if (isCompilerActive) parts.push(`${formatCompilerLabel(lang)} Compiler`);
            parts.push(`Pass: ${examData.passPercentage || 60}%`);
            examMetaSummaryBadge.textContent = parts.join(' • ');
            examMetaSummaryBadge.style.display = 'inline-flex';
        }

        if (isCompilerActive && examCompilerPane && examCompilerIframe) {
            const targetUrl = String(examData.compilerUrl || '').trim() ||
                `${COMPILER_BASE_URL}${lang ? `#${encodeURIComponent(lang)}` : ''}`;
            activeCompilerUrl = targetUrl;
            examCompilerIframe.src = targetUrl;
            examCompilerPane.style.display = 'flex';
            if (examWorkspaceGrid) examWorkspaceGrid.classList.add('with-compiler');
            if (examCompilerLangBadge) {
                examCompilerLangBadge.innerHTML = `<i class="fa-solid fa-terminal"></i> ${escapeHtml(formatCompilerLabel(lang))} Compiler`;
            }
            if (examCodingNotesWrap) examCodingNotesWrap.style.display = 'block';
        } else {
            if (examCompilerPane) examCompilerPane.style.display = 'none';
            if (examWorkspaceGrid) examWorkspaceGrid.classList.remove('with-compiler');
            if (examCodingNotesWrap) examCodingNotesWrap.style.display = 'none';
        }

        // Coding Prompt Banner
        const codingPrompt = String(examData.codingPrompt || '').trim();
        if (examCodingTaskBox && examCodingTaskText) {
            if (codingPrompt) {
                examCodingTaskText.textContent = codingPrompt;
                examCodingTaskBox.style.display = 'block';
            } else {
                examCodingTaskBox.style.display = 'none';
            }
        }

        // Restore persisted attempt state (timer + answers + coding notes across refreshes)
        const durationMins = parseInt(examData.durationMins, 10) || 15;
        totalDurationSec = Math.max(60, durationMins * 60);
        const savedAttempt = loadExamAttemptState();
        if (savedAttempt && typeof savedAttempt.endTimeMs === 'number' && savedAttempt.endTimeMs > 0) {
            examEndTimeMs = savedAttempt.endTimeMs;
            if (savedAttempt.answers && typeof savedAttempt.answers === 'object') {
                userAnswers = savedAttempt.answers;
            }
            if (examCodingSubmissionInput && typeof savedAttempt.codingNotes === 'string') {
                examCodingSubmissionInput.value = savedAttempt.codingNotes;
            }
        } else {
            examEndTimeMs = Date.now() + totalDurationSec * 1000;
            saveExamAttemptState();
        }
        timeRemainingSec = Math.max(0, Math.ceil((examEndTimeMs - Date.now()) / 1000));

        if (!examEventsBound) {
            // Compiler Toolbar Actions
            if (reloadCompilerBtn && examCompilerIframe) {
                reloadCompilerBtn.addEventListener('click', () => {
                    if (!activeCompilerUrl) return;
                    examCompilerIframe.src = 'about:blank';
                    setTimeout(() => {
                        examCompilerIframe.src = activeCompilerUrl;
                    }, 60);
                });
            }

            if (toggleCompilerWidthBtn && examWorkspaceGrid) {
                toggleCompilerWidthBtn.addEventListener('click', () => {
                    const expanded = examWorkspaceGrid.classList.toggle('compiler-expanded');
                    toggleCompilerWidthBtn.innerHTML = expanded
                        ? '<i class="fa-solid fa-table-columns"></i> Side-by-Side'
                        : '<i class="fa-solid fa-up-right-and-down-left-from-center"></i> Expand';
                });
            }

            if (dismissTimeWarningBtn && examTimeWarningBanner) {
                dismissTimeWarningBtn.addEventListener('click', () => {
                    warningDismissedAtTier = examTimeWarningBanner.classList.contains('critical') ? 'critical' : 'warning';
                    examTimeWarningBanner.style.display = 'none';
                });
            }

            if (examCodingSubmissionInput) {
                examCodingSubmissionInput.addEventListener('input', () => {
                    saveExamAttemptState();
                    updateExamProgressUI();
                });
            }

            // Setup Anti-Cheating Protection
            setupSecurityProtections();

            // Initialize Live Webcam Stream
            initWebcamStream();

            // Form Submit
            if (examSubmitForm) {
                examSubmitForm.addEventListener('submit', (e) => {
                    e.preventDefault();
                    submitExam();
                });
            }

            examEventsBound = true;
        }

        // Render Questions & Progress Tracker
        renderQuestions();
        updateExamProgressUI();

        // Start Persistent Countdown Timer
        startTimer();
    }

    // Security & Anti-Cheating Protections
    function setupSecurityProtections() {
        // 1. Disable Right-Click Context Menu
        document.addEventListener('contextmenu', (e) => {
            e.preventDefault();
            showViolation('Right-clicking is disabled during examination.');
        });

        // 2. Disable Developer Tools & Inspect Shortcuts
        document.addEventListener('keydown', (e) => {
            if (
                e.key === 'F12' ||
                (e.ctrlKey && e.shiftKey && (e.key === 'I' || e.key === 'i' || e.key === 'J' || e.key === 'j' || e.key === 'C' || e.key === 'c')) ||
                (e.ctrlKey && (e.key === 'U' || e.key === 'u' || e.key === 'S' || e.key === 's')) ||
                (e.metaKey && e.altKey && (e.key === 'I' || e.key === 'i' || e.key === 'J' || e.key === 'j'))
            ) {
                e.preventDefault();
                showViolation('Developer options & inspection tools are disabled!');
            }
        });

        // 3. Detect Tab Switching / Page Visibility Loss
        document.addEventListener('visibilitychange', () => {
            if (document.hidden) {
                violationCount++;
                showViolation(`⚠️ Warning: Leaving exam tab detected! (Violation ${violationCount}/3)`);
            }
        });

        // Ignore focus shift when clicking inside the embedded compiler iframe
        window.addEventListener('blur', () => {
            setTimeout(() => {
                const activeEl = document.activeElement;
                if (activeEl && activeEl.tagName === 'IFRAME') {
                    return;
                }
                if (document.hidden || !document.hasFocus()) {
                    violationCount++;
                    showViolation(`⚠️ Warning: Focus left exam window! (Violation ${violationCount}/3)`);
                }
            }, 80);
        });
    }

    function showViolation(msg) {
        if (!violationBanner || !violationMsg) return;
        violationMsg.textContent = msg;
        violationBanner.style.display = 'flex';
        setTimeout(() => {
            violationBanner.style.display = 'none';
        }, 4000);
    }

    // Live Webcam Initialization
    function initWebcamStream() {
        if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
            navigator.mediaDevices.getUserMedia({ video: true, audio: true })
                .then(stream => {
                    webcamStream = stream;
                    if (examWebcamVideo) {
                        examWebcamVideo.srcObject = stream;
                    }
                })
                .catch(err => {
                    console.warn('Webcam stream permission notice:', err);
                    showViolation('⚠️ Camera access denied or not found. Please enable your webcam.');
                });
        }
    }

    function stopWebcamStream() {
        if (webcamStream) {
            webcamStream.getTracks().forEach(track => track.stop());
            webcamStream = null;
        }
    }

    // Persistent Timer Countdown with Expiration Warning Notifications
    function startTimer() {
        if (timerInterval) clearInterval(timerInterval);
        syncRemainingTimeAndAlerts();

        if (timeRemainingSec <= 0) {
            showViolation('⏳ Time expired! Auto-submitting your examination.');
            submitExam();
            return;
        }

        timerInterval = setInterval(() => {
            syncRemainingTimeAndAlerts();

            if (timeRemainingSec <= 0) {
                clearInterval(timerInterval);
                showViolation('⏳ Time expired! Auto-submitting your examination.');
                submitExam();
            }
        }, 1000);
    }

    function syncRemainingTimeAndAlerts() {
        timeRemainingSec = Math.max(0, Math.ceil((examEndTimeMs - Date.now()) / 1000));
        updateTimerDisplay();
        updateTimeWarningState();
    }

    function updateTimerDisplay() {
        if (!examTimer) return;
        const hrs = Math.floor(timeRemainingSec / 3600);
        const mins = Math.floor((timeRemainingSec % 3600) / 60);
        const secs = timeRemainingSec % 60;
        const formattedMins = mins < 10 ? `0${mins}` : `${mins}`;
        const formattedSecs = secs < 10 ? `0${secs}` : `${secs}`;
        examTimer.textContent = hrs > 0
            ? `${hrs}:${formattedMins}:${formattedSecs}`
            : `${formattedMins}:${formattedSecs}`;
    }

    function updateTimeWarningState() {
        const warningThreshold = Math.min(120, Math.max(45, Math.floor(totalDurationSec * 0.2)));
        const criticalThreshold = Math.min(60, Math.max(20, Math.floor(totalDurationSec * 0.1)));

        if (timeRemainingSec <= criticalThreshold && timeRemainingSec > 0) {
            if (examTimerBadge) {
                examTimerBadge.classList.remove('warning');
                examTimerBadge.classList.add('critical');
            }
            if (examTimeWarningBanner && examTimeWarningText) {
                examTimeWarningBanner.classList.add('critical');
                examTimeWarningText.textContent = `Urgent: Only ${timeRemainingSec}s remaining! Your examination will auto-submit when time runs out.`;
                if (warningDismissedAtTier !== 'critical') {
                    examTimeWarningBanner.style.display = 'flex';
                }
            }
            if (!criticalToastShown) {
                criticalToastShown = true;
                showExamToast(`⏳ Final ${timeRemainingSec}s left! Submit your answers soon.`, 'danger');
            }
        } else if (timeRemainingSec <= warningThreshold && timeRemainingSec > 0) {
            if (examTimerBadge) {
                examTimerBadge.classList.add('warning');
                examTimerBadge.classList.remove('critical');
            }
            if (examTimeWarningBanner && examTimeWarningText) {
                examTimeWarningBanner.classList.remove('critical');
                const minsLeft = Math.ceil(timeRemainingSec / 60);
                examTimeWarningText.textContent = `Time Warning: Less than ${minsLeft} minute${minsLeft > 1 ? 's' : ''} remaining (${examTimer ? examTimer.textContent : ''}). Your exam will auto-submit at 00:00.`;
                if (!warningDismissedAtTier) {
                    examTimeWarningBanner.style.display = 'flex';
                }
            }
            if (!warningToastShown) {
                warningToastShown = true;
                showExamToast('⏳ Time is running low! Please review your remaining questions.', 'warning');
            }
        } else {
            if (examTimerBadge) {
                examTimerBadge.classList.remove('warning', 'critical');
            }
            if (examTimeWarningBanner && timeRemainingSec > warningThreshold) {
                examTimeWarningBanner.style.display = 'none';
                examTimeWarningBanner.classList.remove('critical');
            }
        }
    }

    // Progress Tracker: Completed vs Total Questions
    function updateExamProgressUI() {
        const total = questions.length;
        let completed = 0;

        if (total > 0) {
            questions.forEach((_, idx) => {
                if (userAnswers[idx] !== undefined && userAnswers[idx] !== null) {
                    completed++;
                }
            });
        } else if (isCompilerActive) {
            const hasCode = examCodingSubmissionInput && examCodingSubmissionInput.value.trim().length > 0;
            const totalTasks = 1;
            const doneTasks = hasCode ? 1 : 0;
            const pct = Math.round((doneTasks / totalTasks) * 100);
            if (examHeaderProgressText) examHeaderProgressText.textContent = hasCode ? '1 / 1 Code Notes Added' : 'Coding Task Open';
            if (examProgressCounts) examProgressCounts.textContent = hasCode ? '1 of 1 Practical Coding Submission Ready' : '0 of 1 Practical Coding Submission Saved';
            if (examProgressRemaining) examProgressRemaining.textContent = hasCode ? 'Ready to submit' : 'Use compiler & paste solution (optional)';
            if (examProgressPercent) examProgressPercent.textContent = `${pct}%`;
            if (examProgressFill) examProgressFill.style.width = `${pct}%`;
            if (examQuestionNavDots) examQuestionNavDots.innerHTML = '';
            return;
        }

        const remaining = Math.max(0, total - completed);
        const pct = total > 0 ? Math.round((completed / total) * 100) : 0;

        if (examHeaderProgressText) {
            examHeaderProgressText.textContent = `${completed} / ${total} Answered`;
        }
        if (examProgressCounts) {
            examProgressCounts.textContent = `${completed} of ${total} Question${total === 1 ? '' : 's'} Completed`;
        }
        if (examProgressRemaining) {
            examProgressRemaining.textContent = remaining === 0 && total > 0
                ? 'All questions answered!'
                : `${remaining} remaining`;
        }
        if (examProgressPercent) {
            examProgressPercent.textContent = `${pct}%`;
        }
        if (examProgressFill) {
            examProgressFill.style.width = `${pct}%`;
        }

        if (examQuestionNavDots) {
            if (total === 0) {
                examQuestionNavDots.innerHTML = '';
            } else {
                examQuestionNavDots.innerHTML = questions.map((_, idx) => {
                    const isAnswered = userAnswers[idx] !== undefined && userAnswers[idx] !== null;
                    return `<button type="button" class="exam-q-dot ${isAnswered ? 'answered' : ''}" data-jump-q="${idx}" title="Jump to Question ${idx + 1}">${idx + 1}</button>`;
                }).join('');

                examQuestionNavDots.querySelectorAll('.exam-q-dot').forEach(btn => {
                    btn.addEventListener('click', () => {
                        const qIdx = btn.getAttribute('data-jump-q');
                        const targetCard = questionsWrap ? questionsWrap.querySelector(`.exam-card[data-question-idx="${qIdx}"]`) : null;
                        if (targetCard) {
                            targetCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
                        }
                    });
                });
            }
        }

        if (questionsWrap) {
            questions.forEach((_, idx) => {
                const isAnswered = userAnswers[idx] !== undefined && userAnswers[idx] !== null;
                const card = questionsWrap.querySelector(`.exam-card[data-question-idx="${idx}"]`);
                if (card) {
                    card.classList.toggle('answered', isAnswered);
                    const statusPill = card.querySelector('.exam-q-status-pill');
                    if (statusPill) {
                        statusPill.classList.toggle('answered', isAnswered);
                        statusPill.innerHTML = isAnswered
                            ? '<i class="fa-solid fa-circle-check"></i> Answered'
                            : '<i class="fa-regular fa-circle"></i> Unanswered';
                    }
                }
            });
        }
    }

    // Render Quiz Questions (with optional code snippet blocks)
    function renderQuestions() {
        if (!questionsWrap) return;

        if (questions.length === 0) {
            if (isCompilerActive) {
                questionsWrap.innerHTML = `
                    <div class="exam-card" style="text-align: center;">
                        <p style="color: #cbd5e1; font-size: 0.95rem;">
                            <i class="fa-solid fa-terminal" style="color: var(--accent-cyan); margin-right: 6px;"></i>
                            Coding Compiler Exam — solve the practical task in the live compiler panel and click Submit Examination when done.
                        </p>
                    </div>
                `;
            } else {
                questionsWrap.innerHTML = `
                    <div class="exam-card" style="text-align: center;">
                        <p style="color: var(--text-dim);">No questions configured for this exam.</p>
                    </div>
                `;
            }
            if (examProgressCard && !isCompilerActive) {
                examProgressCard.style.display = 'none';
            }
            return;
        }

        questionsWrap.innerHTML = questions.map((q, qIdx) => {
            const snippet = String(q.codeSnippet || '').trim();
            const savedChoice = userAnswers[qIdx];
            const isAnswered = savedChoice !== undefined && savedChoice !== null;
            return `
            <div class="exam-card ${isAnswered ? 'answered' : ''}" data-question-idx="${qIdx}">
                <div style="display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; margin-bottom: 0.45rem;">
                    <div style="font-size: 0.8rem; color: var(--accent-cyan); font-weight: 700;">
                        QUESTION ${qIdx + 1} OF ${questions.length}
                    </div>
                    <span class="exam-q-status-pill ${isAnswered ? 'answered' : ''}">
                        ${isAnswered
                            ? '<i class="fa-solid fa-circle-check"></i> Answered'
                            : '<i class="fa-regular fa-circle"></i> Unanswered'}
                    </span>
                </div>
                <h3 style="font-size: 1.1rem; color: #fff; margin-bottom: ${snippet ? '0.85rem' : '1.25rem'}; font-weight: 600; line-height: 1.5; white-space: pre-line;">
                    ${escapeHtml(q.question)}
                </h3>
                ${snippet ? `<pre class="exam-code-block"><code>${escapeHtml(snippet)}</code></pre>` : ''}

                <div class="options-group">
                    ${(q.options || []).map((optText, optIdx) => {
                        const isSelected = savedChoice !== undefined && parseInt(savedChoice, 10) === optIdx;
                        return `
                        <label class="option-label ${isSelected ? 'selected' : ''}" data-q-idx="${qIdx}" data-opt-idx="${optIdx}">
                            <input type="radio" name="q_${qIdx}" value="${optIdx}" ${isSelected ? 'checked' : ''}>
                            <span><strong>${String.fromCharCode(65 + optIdx)}.</strong> ${escapeHtml(optText)}</span>
                        </label>
                    `;
                    }).join('')}
                </div>
            </div>
        `;
        }).join('');

        // Attach option click listeners
        questionsWrap.querySelectorAll('.option-label').forEach(label => {
            label.addEventListener('click', () => {
                const qIdx = parseInt(label.getAttribute('data-q-idx'), 10);
                const optIdx = parseInt(label.getAttribute('data-opt-idx'), 10);

                // Highlight option
                const parentCard = label.closest('.exam-card');
                if (parentCard) {
                    parentCard.querySelectorAll('.option-label').forEach(l => l.classList.remove('selected'));
                }
                label.classList.add('selected');

                const radio = label.querySelector('input[type="radio"]');
                if (radio) radio.checked = true;

                userAnswers[qIdx] = optIdx;
                saveExamAttemptState();
                updateExamProgressUI();
            });
        });
    }

    // Submit Exam & Calculate Score
    function submitExam() {
        if (isExamSubmitted) return;
        isExamSubmitted = true;
        if (timerInterval) clearInterval(timerInterval);
        clearExamAttemptState();
        if (examTimeWarningBanner) examTimeWarningBanner.style.display = 'none';

        let correctCount = 0;
        const totalQuestions = questions.length;

        questions.forEach((q, idx) => {
            const selectedOpt = userAnswers[idx];
            if (selectedOpt !== undefined && parseInt(selectedOpt, 10) === parseInt(q.correctAnswer, 10)) {
                correctCount++;
            }
        });

        const percentage = totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 100;
        const passPercentage = examData.passPercentage || 60;
        const passed = percentage >= passPercentage;
        const codingNotes = examCodingSubmissionInput ? examCodingSubmissionInput.value.trim() : '';

        const resultPayload = {
            score: correctCount,
            totalQuestions: totalQuestions,
            percentage: percentage,
            passed: passed,
            compilerLanguage: isCompilerActive ? (examData.compilerLanguage || 'compiler') : '',
            codingNotes: codingNotes
        };

        // Save result in Store
        window.UseasStore.saveExamResult(course.id, lesson.id, resultPayload);

        // Show Results Modal
        if (resultScorePct) {
            resultScorePct.textContent = totalQuestions > 0 ? `${percentage}%` : 'Submitted';
        }
        if (resultScoreFraction) {
            resultScoreFraction.textContent = totalQuestions > 0
                ? `${correctCount} of ${totalQuestions} Correct Answers`
                : 'Coding & Compiler Exam Completed';
        }

        if (resultsModal && resultIconWrap && resultIcon && resultTitle && resultSubtitle) {
            if (passed) {
                resultIconWrap.style.background = 'rgba(16, 185, 129, 0.2)';
                resultIconWrap.style.color = 'var(--accent-green)';
                resultIcon.className = 'fa-solid fa-trophy';
                resultTitle.textContent = totalQuestions > 0 ? '🎉 Examination Passed!' : '🎉 Coding Exam Submitted!';
                resultSubtitle.textContent = totalQuestions > 0
                    ? `Congratulations! You scored ${percentage}% (Passing score is ${passPercentage}%).`
                    : 'Your coding examination has been recorded and marked complete.';
            } else {
                resultIconWrap.style.background = 'rgba(239, 68, 68, 0.2)';
                resultIconWrap.style.color = 'var(--accent-red)';
                resultIcon.className = 'fa-solid fa-circle-xmark';
                resultTitle.textContent = '❌ Examination Failed';
                resultSubtitle.textContent = `You scored ${percentage}%. You need ${passPercentage}% or higher to pass. You can retake the test.`;
            }
            resultsModal.classList.add('active');
        }

        stopWebcamStream();

        if (closeExamResultBtn) {
            closeExamResultBtn.onclick = () => {
                if (window.opener) {
                    window.close();
                }
                setTimeout(() => {
                    window.location.href = 'index.html';
                }, 150);
            };
        }
    }
});
